#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""1moji 本地账号、密码哈希与 SQLite 会话存储。"""

import datetime
import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import time


USERNAME_RE = re.compile(r"^[\u4e00-\u9fffA-Za-z0-9_-]{2,20}$")
EMAIL_RE = re.compile(r"^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$")
SESSION_SHORT_SECONDS = 24 * 60 * 60
SESSION_LONG_SECONDS = 30 * 24 * 60 * 60


class AuthError(ValueError):
    """可安全返回给浏览器的账号错误。"""

    def __init__(self, status, code, message, field=None):
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
        self.field = field


class AuthStore:
    """每次操作使用独立连接，适配 ThreadingHTTPServer。"""

    def __init__(self, path, iterations=260000):
        self.path = os.path.abspath(path)
        self.iterations = int(iterations)
        parent = os.path.dirname(self.path)
        if parent:
            os.makedirs(parent, exist_ok=True)
        self._initialize()

    def _connect(self):
        connection = sqlite3.connect(self.path, timeout=8)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        return connection

    def _initialize(self):
        with self._connect() as connection:
            connection.execute("PRAGMA journal_mode = WAL")
            connection.executescript(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    username TEXT,
                    username_key TEXT UNIQUE,
                    email TEXT,
                    email_key TEXT UNIQUE,
                    password_salt TEXT NOT NULL,
                    password_hash TEXT NOT NULL,
                    role TEXT NOT NULL DEFAULT 'user',
                    status TEXT NOT NULL DEFAULT 'active',
                    created_at INTEGER NOT NULL,
                    last_login_at INTEGER
                );

                CREATE TABLE IF NOT EXISTS sessions (
                    token_hash TEXT PRIMARY KEY,
                    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    created_at INTEGER NOT NULL,
                    expires_at INTEGER NOT NULL
                );

                CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions(user_id);
                CREATE INDEX IF NOT EXISTS sessions_expires_at_idx ON sessions(expires_at);
                """
            )
            # 对已有本地账号库做纯增量迁移，不修改密码和既有账号数据。
            columns = {row["name"] for row in connection.execute("PRAGMA table_info(users)")}
            if "role" not in columns:
                connection.execute("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'")
            if "status" not in columns:
                connection.execute("ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'active'")
            connection.executescript(
                """
                CREATE INDEX IF NOT EXISTS users_created_at_idx ON users(created_at);
                CREATE INDEX IF NOT EXISTS users_role_status_idx ON users(role, status);

                CREATE TABLE IF NOT EXISTS admin_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    admin_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
                    target_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
                    action TEXT NOT NULL,
                    detail_json TEXT NOT NULL DEFAULT '{}',
                    created_at INTEGER NOT NULL
                );
                CREATE INDEX IF NOT EXISTS admin_logs_created_at_idx ON admin_logs(created_at);
                """
            )

    @staticmethod
    def _clean_text(value):
        return value.strip() if isinstance(value, str) else ""

    @staticmethod
    def _validate_password(password):
        if not isinstance(password, str) or not 8 <= len(password) <= 64:
            raise AuthError(400, "invalid_password", "密码需要为 8–64 个字符", "password")
        if not re.search(r"[A-Za-z]", password) or not re.search(r"[0-9]", password):
            raise AuthError(400, "weak_password", "密码需要同时包含字母和数字", "password")

    def _hash_password(self, password, salt=None):
        salt = salt if salt is not None else secrets.token_bytes(16)
        digest = hashlib.pbkdf2_hmac(
            "sha256",
            password.encode("utf-8"),
            salt,
            self.iterations,
            dklen=32,
        )
        return salt.hex(), digest.hex()

    @staticmethod
    def _public_user(row):
        if row is None:
            return None
        email = row["email"]
        display_name = row["username"] or (email.split("@", 1)[0][:20] if email else "表情玩家")
        return {
            "id": row["id"],
            "username": row["username"],
            "email": email,
            "displayName": display_name,
            "emailVerified": False if email else None,
            "isAdmin": row["role"] == "admin",
            "status": row["status"],
        }

    def register(self, mode, username=None, email=None, password=None, confirm_password=None, accepted_terms=False):
        mode = mode if mode in ("username", "email") else ""
        if not mode:
            raise AuthError(400, "invalid_mode", "请选择用户名注册或邮箱注册")
        self._validate_password(password)
        if confirm_password is not None and (
            not isinstance(confirm_password, str) or password != confirm_password
        ):
            raise AuthError(400, "password_mismatch", "两次输入的密码不一致", "confirmPassword")
        if accepted_terms is not True:
            raise AuthError(400, "terms_required", "请先阅读并同意服务协议和隐私说明", "acceptedTerms")

        clean_username = None
        clean_email = None
        if mode == "username":
            clean_username = self._clean_text(username)
            if not USERNAME_RE.fullmatch(clean_username):
                raise AuthError(
                    400,
                    "invalid_username",
                    "用户名需为 2–20 位中文、字母、数字、下划线或短横线",
                    "username",
                )
        else:
            clean_email = self._clean_text(email)
            if len(clean_email) > 254 or not EMAIL_RE.fullmatch(clean_email):
                raise AuthError(400, "invalid_email", "请输入有效的邮箱地址", "email")

        salt, password_hash = self._hash_password(password)
        now = int(time.time())
        try:
            with self._connect() as connection:
                cursor = connection.execute(
                    """
                    INSERT INTO users (
                        username, username_key, email, email_key,
                        password_salt, password_hash, created_at, last_login_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        clean_username,
                        clean_username.casefold() if clean_username else None,
                        clean_email,
                        clean_email.casefold() if clean_email else None,
                        salt,
                        password_hash,
                        now,
                        now,
                    ),
                )
                row = connection.execute(
                    "SELECT * FROM users WHERE id = ?", (cursor.lastrowid,)
                ).fetchone()
        except sqlite3.IntegrityError:
            if mode == "username":
                raise AuthError(409, "username_taken", "这个用户名已经被使用，换一个试试", "username")
            raise AuthError(409, "email_taken", "这个邮箱已经注册，可以直接登录", "email")
        return self._public_user(row)

    def login(self, identifier, password):
        identifier = self._clean_text(identifier)
        if not identifier or len(identifier) > 254 or not isinstance(password, str):
            raise AuthError(401, "invalid_credentials", "用户名 / 邮箱或密码不正确")

        with self._connect() as connection:
            if "@" in identifier:
                row = connection.execute(
                    "SELECT * FROM users WHERE email_key = ?", (identifier.casefold(),)
                ).fetchone()
            else:
                row = connection.execute(
                    "SELECT * FROM users WHERE username_key = ?", (identifier.casefold(),)
                ).fetchone()

            # 即使用户不存在也执行一次哈希，避免用响应速度猜测账号。
            if row is None:
                hashlib.pbkdf2_hmac(
                    "sha256",
                    password.encode("utf-8"),
                    b"1moji-missing-user",
                    self.iterations,
                    dklen=32,
                )
            else:
                expected = row["password_hash"]
                _, actual = self._hash_password(password, bytes.fromhex(row["password_salt"]))
                if not hmac.compare_digest(expected, actual):
                    row = None

            if row is None:
                raise AuthError(401, "invalid_credentials", "用户名 / 邮箱或密码不正确")
            if row["status"] != "active":
                raise AuthError(403, "account_disabled", "这个账号已被禁用，请联系管理员")

            connection.execute(
                "UPDATE users SET last_login_at = ? WHERE id = ?", (int(time.time()), row["id"])
            )
        return self._public_user(row)

    @staticmethod
    def _token_hash(token):
        return hashlib.sha256(token.encode("ascii")).hexdigest()

    def create_session(self, user_id, remember=False):
        token = secrets.token_urlsafe(32)
        now = int(time.time())
        lifetime = SESSION_LONG_SECONDS if remember else SESSION_SHORT_SECONDS
        expires_at = now + lifetime
        with self._connect() as connection:
            # 状态检查与插入必须在同一写事务：禁用要么先完成并阻止创建，
            # 要么等待本次插入后删除它，不能留下重新启用后可复活的会话。
            connection.execute("BEGIN IMMEDIATE")
            user = connection.execute("SELECT status FROM users WHERE id = ?", (user_id,)).fetchone()
            if user is None:
                raise AuthError(404, "user_not_found", "用户不存在")
            if user["status"] != "active":
                raise AuthError(403, "account_disabled", "这个账号已被禁用，请联系管理员")
            connection.execute("DELETE FROM sessions WHERE expires_at <= ?", (now,))
            connection.execute(
                "INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
                (self._token_hash(token), user_id, now, expires_at),
            )
        return token, expires_at

    def user_for_session(self, token):
        if not token or not isinstance(token, str) or len(token) > 256:
            return None
        try:
            token_hash = self._token_hash(token)
        except (UnicodeEncodeError, ValueError):
            return None
        now = int(time.time())
        with self._connect() as connection:
            row = connection.execute(
                """
                SELECT users.*, sessions.expires_at AS session_expires_at
                FROM sessions JOIN users ON users.id = sessions.user_id
                WHERE sessions.token_hash = ?
                """,
                (token_hash,),
            ).fetchone()
            if row is None:
                return None
            if row["session_expires_at"] <= now or row["status"] != "active":
                connection.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash,))
                return None
        return self._public_user(row)

    def revoke_session(self, token):
        if not token or not isinstance(token, str) or len(token) > 256:
            return
        try:
            token_hash = self._token_hash(token)
        except (UnicodeEncodeError, ValueError):
            return
        with self._connect() as connection:
            connection.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash,))

    # ---- 管理后台 ----

    @staticmethod
    def _admin_user(row):
        if row is None:
            return None
        user = AuthStore._public_user(row)
        user.update({
            "createdAt": row["created_at"],
            "lastLoginAt": row["last_login_at"],
            "registrationMethod": "email" if row["email"] else "username",
            "sessionCount": row["session_count"] if "session_count" in row.keys() else 0,
        })
        return user

    @staticmethod
    def _user_select(now):
        return """
            SELECT users.*,
                (SELECT COUNT(*) FROM sessions
                 WHERE sessions.user_id = users.id AND sessions.expires_at > %d) AS session_count
            FROM users
        """ % int(now)

    def _user_by_id(self, connection, user_id):
        return connection.execute(
            self._user_select(time.time()) + " WHERE users.id = ?", (user_id,)
        ).fetchone()

    def user_by_identifier(self, identifier):
        identifier = self._clean_text(identifier)
        if not identifier:
            raise AuthError(400, "invalid_identifier", "请输入用户名或邮箱")
        with self._connect() as connection:
            column = "email_key" if "@" in identifier else "username_key"
            row = connection.execute(
                self._user_select(time.time()) + " WHERE users.%s = ?" % column,
                (identifier.casefold(),),
            ).fetchone()
        if row is None:
            raise AuthError(404, "user_not_found", "没有找到这个账号，请先注册或检查输入")
        return self._admin_user(row)

    @staticmethod
    def _assert_admin_remains(connection, target, new_role, new_status):
        if target["role"] == "admin" and target["status"] == "active":
            remains_admin = new_role == "admin" and new_status == "active"
            if not remains_admin:
                count = connection.execute(
                    "SELECT COUNT(*) FROM users WHERE role = 'admin' AND status = 'active' AND id != ?",
                    (target["id"],),
                ).fetchone()[0]
                if count == 0:
                    raise AuthError(409, "last_admin_required", "至少需要保留一名有效管理员")

    @staticmethod
    def _insert_admin_log(connection, admin_id, target_id, action, old_value, new_value):
        connection.execute(
            """
            INSERT INTO admin_logs (admin_user_id, target_user_id, action, detail_json, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                admin_id,
                target_id,
                action,
                json.dumps({"from": old_value, "to": new_value}, ensure_ascii=False),
                int(time.time()),
            ),
        )

    def set_user_role(self, admin_id, target_id, role):
        if role not in ("user", "admin"):
            raise AuthError(400, "invalid_role", "不支持的角色")
        if admin_id is not None and int(admin_id) == int(target_id):
            raise AuthError(409, "self_operation_forbidden", "不能取消自己的管理员权限，请让其他管理员操作")
        with self._connect() as connection:
            connection.execute("BEGIN IMMEDIATE")
            target = connection.execute("SELECT * FROM users WHERE id = ?", (target_id,)).fetchone()
            if target is None:
                raise AuthError(404, "user_not_found", "用户不存在")
            self._assert_admin_remains(connection, target, role, target["status"])
            if target["role"] != role:
                connection.execute("UPDATE users SET role = ? WHERE id = ?", (role, target_id))
                self._insert_admin_log(connection, admin_id, target_id, "role.update", target["role"], role)
            row = self._user_by_id(connection, target_id)
        return self._admin_user(row)

    def set_user_status(self, admin_id, target_id, status):
        if status not in ("active", "disabled"):
            raise AuthError(400, "invalid_status", "不支持的账号状态")
        if admin_id is not None and int(admin_id) == int(target_id):
            raise AuthError(409, "self_operation_forbidden", "不能禁用当前正在使用的管理员账号")
        with self._connect() as connection:
            connection.execute("BEGIN IMMEDIATE")
            target = connection.execute("SELECT * FROM users WHERE id = ?", (target_id,)).fetchone()
            if target is None:
                raise AuthError(404, "user_not_found", "用户不存在")
            self._assert_admin_remains(connection, target, target["role"], status)
            if target["status"] != status:
                connection.execute("UPDATE users SET status = ? WHERE id = ?", (status, target_id))
                if status == "disabled":
                    connection.execute("DELETE FROM sessions WHERE user_id = ?", (target_id,))
                self._insert_admin_log(connection, admin_id, target_id, "status.update", target["status"], status)
            row = self._user_by_id(connection, target_id)
        return self._admin_user(row)

    def set_admin_by_identifier(self, identifier, is_admin=True):
        user = self.user_by_identifier(identifier)
        return self.set_user_role(None, user["id"], "admin" if is_admin else "user")

    def list_admins(self):
        with self._connect() as connection:
            rows = connection.execute(
                self._user_select(time.time()) + " WHERE role = 'admin' ORDER BY created_at, id"
            ).fetchall()
        return [self._admin_user(row) for row in rows]

    def list_users(self, query="", status="", role="", page=1, page_size=20):
        if status not in ("", "active", "disabled"):
            raise AuthError(400, "invalid_status", "不支持的状态筛选")
        if role not in ("", "user", "admin"):
            raise AuthError(400, "invalid_role", "不支持的角色筛选")
        try:
            page = int(page)
            page_size = int(page_size)
        except (TypeError, ValueError, OverflowError):
            raise AuthError(400, "invalid_pagination", "分页参数不正确")
        if not 1 <= page <= 1000000 or not 1 <= page_size <= 50:
            raise AuthError(400, "invalid_pagination", "分页参数不正确")

        where = []
        params = []
        query = self._clean_text(query)[:100]
        if query:
            escaped = query.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
            where.append("(username LIKE ? ESCAPE '\\' OR email LIKE ? ESCAPE '\\')")
            params.extend(["%" + escaped + "%", "%" + escaped + "%"])
        if status:
            where.append("status = ?")
            params.append(status)
        if role:
            where.append("role = ?")
            params.append(role)
        clause = (" WHERE " + " AND ".join(where)) if where else ""
        now = int(time.time())
        with self._connect() as connection:
            total = connection.execute("SELECT COUNT(*) FROM users" + clause, params).fetchone()[0]
            rows = connection.execute(
                self._user_select(now) + clause + " ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?",
                params + [page_size, (page - 1) * page_size],
            ).fetchall()
        return {
            "items": [self._admin_user(row) for row in rows],
            "total": total,
            "page": page,
            "pageSize": page_size,
            "totalPages": max(1, (total + page_size - 1) // page_size),
        }

    @staticmethod
    def _log_display_name(prefix, row, suffix):
        username = row[prefix + "_username"]
        email = row[prefix + "_email"]
        return username or (email.split("@", 1)[0][:20] if email else suffix)

    def _recent_logs(self, connection, limit=8):
        rows = connection.execute(
            """
            SELECT logs.*,
                admins.username AS admin_username, admins.email AS admin_email,
                targets.username AS target_username, targets.email AS target_email
            FROM admin_logs AS logs
            LEFT JOIN users AS admins ON admins.id = logs.admin_user_id
            LEFT JOIN users AS targets ON targets.id = logs.target_user_id
            ORDER BY logs.created_at DESC, logs.id DESC LIMIT ?
            """,
            (limit,),
        ).fetchall()
        items = []
        for row in rows:
            try:
                detail = json.loads(row["detail_json"] or "{}")
            except ValueError:
                detail = {}
            admin_name = (
                "本机命令" if row["admin_user_id"] is None
                else self._log_display_name("admin", row, "已删除管理员")
            )
            is_content = row["action"].startswith("content.")
            target_name = (
                detail.get("workName") or "公开作品" if is_content
                else self._log_display_name("target", row, "已删除用户")
            )
            items.append({
                "id": row["id"],
                "action": row["action"],
                "detail": detail,
                "createdAt": row["created_at"],
                "adminName": admin_name,
                "targetName": target_name,
                "targetUserId": row["target_user_id"],
            })
        return items

    def admin_overview(self):
        now = int(time.time())
        today = datetime.date.today()
        first_day = today - datetime.timedelta(days=6)
        start_timestamp = int(datetime.datetime.combine(first_day, datetime.time.min).timestamp())
        with self._connect() as connection:
            def scalar(sql, params=()):
                return connection.execute(sql, params).fetchone()[0]

            counts = {
                "totalUsers": scalar("SELECT COUNT(*) FROM users"),
                "activeUsers": scalar("SELECT COUNT(*) FROM users WHERE status = 'active'"),
                "disabledUsers": scalar("SELECT COUNT(*) FROM users WHERE status = 'disabled'"),
                "administrators": scalar("SELECT COUNT(*) FROM users WHERE role = 'admin' AND status = 'active'"),
                "usernameRegistrations": scalar("SELECT COUNT(*) FROM users WHERE email IS NULL"),
                "emailRegistrations": scalar("SELECT COUNT(*) FROM users WHERE email IS NOT NULL"),
                "activeSessions": scalar(
                    """
                    SELECT COUNT(*) FROM sessions JOIN users ON users.id = sessions.user_id
                    WHERE sessions.expires_at > ? AND users.status = 'active'
                    """,
                    (now,),
                ),
                "newUsers7Days": scalar("SELECT COUNT(*) FROM users WHERE created_at >= ?", (start_timestamp,)),
            }
            trend_rows = connection.execute(
                """
                SELECT date(created_at, 'unixepoch', 'localtime') AS day, COUNT(*) AS count
                FROM users WHERE created_at >= ? GROUP BY day
                """,
                (start_timestamp,),
            ).fetchall()
            trend_counts = {row["day"]: row["count"] for row in trend_rows}
            trend = []
            for offset in range(7):
                day = first_day + datetime.timedelta(days=offset)
                key = day.isoformat()
                trend.append({"date": key, "label": "%d/%d" % (day.month, day.day), "count": trend_counts.get(key, 0)})
            recent_rows = connection.execute(
                self._user_select(now) + " ORDER BY created_at DESC, id DESC LIMIT 5"
            ).fetchall()
            return {
                "counts": counts,
                "trend": trend,
                "recentUsers": [self._admin_user(row) for row in recent_rows],
                "recentLogs": self._recent_logs(connection),
                "generatedAt": now,
            }
