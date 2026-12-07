# -*- coding: utf-8 -*-
"""管理后台的数据、权限、并发保护和本机命令离线测试。"""

import http.client
import json
import os
import sqlite3
import subprocess
import sys
import tempfile
import threading
import unittest
import uuid

import auth
import server


PASSWORD = "AdminPass2026"


class AdminStoreTests(unittest.TestCase):
    def setUp(self):
        self.tempdir = tempfile.TemporaryDirectory()
        self.store = auth.AuthStore(os.path.join(self.tempdir.name, "admin.db"), iterations=1000)

    def tearDown(self):
        self.tempdir.cleanup()

    def user(self, username="普通用户", email=None):
        return self.store.register(
            mode="email" if email else "username",
            username=None if email else username,
            email=email,
            password=PASSWORD,
            confirm_password=PASSWORD,
            accepted_terms=True,
        )

    def test_existing_database_is_migrated_without_losing_user(self):
        path = os.path.join(self.tempdir.name, "old.db")
        with sqlite3.connect(path) as connection:
            connection.execute("""
                CREATE TABLE users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    username TEXT, username_key TEXT UNIQUE, email TEXT, email_key TEXT UNIQUE,
                    password_salt TEXT NOT NULL, password_hash TEXT NOT NULL,
                    created_at INTEGER NOT NULL, last_login_at INTEGER
                )
            """)
            connection.execute(
                "INSERT INTO users VALUES (1, '旧账号', '旧账号', NULL, NULL, 'salt', 'hash', 1, 1)"
            )
            connection.execute("""
                CREATE TABLE sessions (
                    token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL,
                    created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
                )
            """)
        migrated = auth.AuthStore(path, iterations=1000)
        user = migrated.user_by_identifier("旧账号")
        self.assertFalse(user["isAdmin"])
        self.assertEqual(user["status"], "active")
        with migrated._connect() as connection:
            columns = {row["name"] for row in connection.execute("PRAGMA table_info(users)")}
        self.assertIn("role", columns)
        self.assertIn("status", columns)

    def test_overview_filters_roles_status_and_session_revoke(self):
        admin = self.user("管理员")
        target = self.user(email="person@example.com")
        self.store.set_admin_by_identifier("管理员", True)
        token, _ = self.store.create_session(target["id"], remember=True)
        self.assertIsNotNone(self.store.user_for_session(token))

        disabled = self.store.set_user_status(admin["id"], target["id"], "disabled")
        self.assertEqual(disabled["status"], "disabled")
        self.assertEqual(disabled["sessionCount"], 0)
        self.assertIsNone(self.store.user_for_session(token))
        with self.assertRaises(auth.AuthError) as caught:
            self.store.login(target["email"], PASSWORD)
        self.assertEqual(caught.exception.code, "account_disabled")

        result = self.store.list_users(query="person@", status="disabled", role="user")
        self.assertEqual(result["total"], 1)
        self.assertEqual(result["items"][0]["id"], target["id"])
        self.assertEqual(self.store.list_users(role="admin")["total"], 1)
        overview = self.store.admin_overview()
        self.assertEqual(overview["counts"]["totalUsers"], 2)
        self.assertEqual(overview["counts"]["disabledUsers"], 1)
        self.assertEqual(overview["counts"]["emailRegistrations"], 1)
        self.assertEqual(len(overview["trend"]), 7)
        self.assertEqual(overview["trend"][-1]["count"], 2)

        self.store.set_user_status(admin["id"], target["id"], "active")
        self.store.set_user_role(admin["id"], target["id"], "admin")
        promoted = self.store.user_by_identifier(target["email"])
        self.assertTrue(promoted["isAdmin"])
        logs = self.store.admin_overview()["recentLogs"]
        self.assertEqual([item["action"] for item in logs[:3]], ["role.update", "status.update", "status.update"])
        self.assertEqual(logs[3]["adminName"], "本机命令")

    def test_login_then_disable_cannot_create_revivable_session(self):
        admin = self.user("会话管理员")
        target = self.user("登录竞态用户")
        self.store.set_admin_by_identifier(admin["username"], True)
        # 精确模拟审查中的交错：密码与 active 检查已完成，禁用随后完成，
        # 最后登录请求才尝试创建会话。原子检查必须拒绝这次插入。
        self.assertEqual(self.store.login(target["username"], PASSWORD)["id"], target["id"])
        self.store.set_user_status(admin["id"], target["id"], "disabled")
        with self.assertRaises(auth.AuthError) as caught:
            self.store.create_session(target["id"])
        self.assertEqual(caught.exception.code, "account_disabled")
        self.store.set_user_status(admin["id"], target["id"], "active")
        with self.store._connect() as connection:
            count = connection.execute("SELECT COUNT(*) FROM sessions WHERE user_id = ?", (target["id"],)).fetchone()[0]
        self.assertEqual(count, 0)

    def test_old_session_stays_invalid_after_reenable(self):
        admin = self.user("恢复管理员")
        target = self.user("旧会话用户")
        self.store.set_admin_by_identifier(admin["username"], True)
        token, _ = self.store.create_session(target["id"])
        self.store.set_user_status(admin["id"], target["id"], "disabled")
        self.store.set_user_status(admin["id"], target["id"], "active")
        self.assertIsNone(self.store.user_for_session(token))

    def test_self_and_last_admin_guards(self):
        admin = self.user("唯一管理员")
        self.store.set_admin_by_identifier("唯一管理员", True)
        for operation in (
            lambda: self.store.set_user_role(admin["id"], admin["id"], "user"),
            lambda: self.store.set_user_status(admin["id"], admin["id"], "disabled"),
            lambda: self.store.set_admin_by_identifier("唯一管理员", False),
        ):
            with self.assertRaises(auth.AuthError) as caught:
                operation()
            self.assertIn(caught.exception.code, ("self_operation_forbidden", "last_admin_required"))
        self.assertEqual(len(self.store.list_admins()), 1)

    def test_concurrent_demotion_cannot_remove_last_admin(self):
        first = self.user("管理员甲")
        second = self.user("管理员乙")
        self.store.set_admin_by_identifier(first["username"], True)
        self.store.set_admin_by_identifier(second["username"], True)
        barrier = threading.Barrier(2)
        results = []

        def demote(user_id):
            barrier.wait(timeout=2)
            try:
                self.store.set_user_role(None, user_id, "user")
                results.append("ok")
            except auth.AuthError as exc:
                results.append(exc.code)

        threads = [threading.Thread(target=demote, args=(user["id"],)) for user in (first, second)]
        for thread in threads: thread.start()
        for thread in threads: thread.join(timeout=3)
        self.assertEqual(sorted(results), ["last_admin_required", "ok"])
        self.assertEqual(len(self.store.list_admins()), 1)


class AdminHttpTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tempdir = tempfile.TemporaryDirectory()
        cls.httpd = server.MojiServer(
            ("127.0.0.1", 0), server.Handler, video_api=False,
            auth_db_path=os.path.join(cls.tempdir.name, "http-admin.db"), auth_iterations=1000,
        )
        cls.thread = threading.Thread(target=cls.httpd.serve_forever, daemon=True)
        cls.thread.start()
        cls.host = "127.0.0.1:%d" % cls.httpd.server_address[1]

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()
        cls.thread.join(timeout=3)
        cls.tempdir.cleanup()

    def setUp(self):
        with self.httpd.auth_rate_lock:
            self.httpd.auth_rate.clear()

    def request(self, method, path, payload=None, cookie=None, origin=None):
        headers = {"Accept": "application/json", "Origin": origin or "http://" + self.host}
        body = None
        if payload is not None:
            body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            headers["Content-Type"] = "application/json"
        if cookie:
            headers["Cookie"] = cookie
        connection = http.client.HTTPConnection("127.0.0.1", self.httpd.server_address[1], timeout=5)
        connection.request(method, path, body=body, headers=headers)
        response = connection.getresponse()
        raw = response.read()
        connection.close()
        try:
            data = json.loads(raw.decode("utf-8")) if raw else {}
        except ValueError:
            data = {"raw": raw.decode("utf-8", "replace")}
        return response.status, data

    def make_user(self, admin=False, email=False):
        suffix = uuid.uuid4().hex[:10]
        identifier = ("admin_%s@example.com" % suffix) if email else ("admin_%s" % suffix)
        user = self.httpd.auth.register(
            mode="email" if email else "username",
            username=None if email else identifier,
            email=identifier if email else None,
            password=PASSWORD, confirm_password=PASSWORD, accepted_terms=True,
        )
        if admin:
            self.httpd.auth.set_user_role(None, user["id"], "admin")
        token, _ = self.httpd.auth.create_session(user["id"])
        return user, "moji_session=" + token

    def test_admin_endpoints_reject_anonymous_and_regular_users(self):
        regular, cookie = self.make_user()
        status, data = self.request("GET", "/api/admin/overview")
        self.assertEqual(status, 401)
        self.assertEqual(data["error"]["code"], "admin_auth_required")
        status, data = self.request("GET", "/api/admin/overview", cookie=cookie)
        self.assertEqual(status, 403)
        self.assertEqual(data["error"]["code"], "admin_forbidden")
        status, data = self.request("POST", "/api/admin/users/role", {
            "userId": regular["id"], "role": "admin",
        }, cookie=cookie)
        self.assertEqual(status, 403)
        status, config = self.request("GET", "/api/admin/config")
        self.assertEqual(status, 200)
        self.assertIn("overview", config["features"])

    def test_admin_overview_list_and_filters(self):
        admin, admin_cookie = self.make_user(admin=True)
        target, _ = self.make_user(email=True)
        status, overview = self.request("GET", "/api/admin/overview", cookie=admin_cookie)
        self.assertEqual(status, 200)
        self.assertGreaterEqual(overview["counts"]["totalUsers"], 2)
        self.assertEqual(len(overview["trend"]), 7)

        from urllib.parse import quote
        path = "/api/admin/users?query=%s&status=active&role=user&page=1&pageSize=10" % quote(target["email"])
        status, result = self.request("GET", path, cookie=admin_cookie)
        self.assertEqual(status, 200)
        self.assertEqual(result["total"], 1)
        self.assertEqual(result["items"][0]["id"], target["id"])
        status, error = self.request("GET", "/api/admin/users?pageSize=bad", cookie=admin_cookie)
        self.assertEqual(status, 400)
        self.assertEqual(error["error"]["code"], "invalid_pagination")
        status, error = self.request("GET", "/api/admin/users?page=999999999999999999999", cookie=admin_cookie)
        self.assertEqual(status, 400)
        self.assertEqual(error["error"]["code"], "invalid_pagination")

    def test_admin_status_role_sessions_and_logs(self):
        admin, admin_cookie = self.make_user(admin=True)
        target, target_cookie = self.make_user()
        status, changed = self.request("POST", "/api/admin/users/status", {
            "userId": target["id"], "status": "disabled",
        }, cookie=admin_cookie)
        self.assertEqual(status, 200)
        self.assertEqual(changed["user"]["sessionCount"], 0)
        status, me = self.request("GET", "/api/auth/me", cookie=target_cookie)
        self.assertFalse(me["authenticated"])

        status, _ = self.request("POST", "/api/admin/users/status", {
            "userId": target["id"], "status": "active",
        }, cookie=admin_cookie)
        self.assertEqual(status, 200)
        status, promoted = self.request("POST", "/api/admin/users/role", {
            "userId": target["id"], "role": "admin",
        }, cookie=admin_cookie)
        self.assertEqual(status, 200)
        self.assertTrue(promoted["user"]["isAdmin"])
        # 禁用已撤销旧会话；重新启用后需要重新登录，不会复活旧 Cookie。
        new_token, _ = self.httpd.auth.create_session(target["id"])
        target_cookie = "moji_session=" + new_token
        status, _ = self.request("GET", "/api/admin/overview", cookie=target_cookie)
        self.assertEqual(status, 200)

        status, error = self.request("POST", "/api/admin/users/status", {
            "userId": admin["id"], "status": "disabled",
        }, cookie=admin_cookie)
        self.assertEqual(status, 409)
        self.assertEqual(error["error"]["code"], "self_operation_forbidden")
        status, error = self.request("POST", "/api/admin/users/role", {
            "userId": admin["id"], "role": "user",
        }, cookie=admin_cookie)
        self.assertEqual(status, 409)

        status, overview = self.request("GET", "/api/admin/overview", cookie=admin_cookie)
        self.assertEqual(status, 200)
        self.assertGreaterEqual(len(overview["recentLogs"]), 3)
        self.assertTrue(any(item["action"] == "role.update" for item in overview["recentLogs"]))

    def test_cross_origin_and_invalid_requests(self):
        _, admin_cookie = self.make_user(admin=True)
        status, error = self.request("POST", "/api/admin/users/status", {
            "userId": 1, "status": "disabled",
        }, cookie=admin_cookie, origin="https://evil.example")
        self.assertEqual(status, 403)
        self.assertEqual(error["error"]["code"], "cross_origin_forbidden")
        for user_id in (None, True, 0, "bad", 2.9, 2 ** 80, float("inf"), "999999999999999999999"):
            status, error = self.request("POST", "/api/admin/users/status", {
                "userId": user_id, "status": "disabled",
            }, cookie=admin_cookie)
            self.assertEqual(status, 400)


class AdminCliTests(unittest.TestCase):
    def test_set_list_and_last_admin_remove_guard(self):
        with tempfile.TemporaryDirectory() as tempdir:
            db_path = os.path.join(tempdir, "cli.db")
            store = auth.AuthStore(db_path, iterations=1000)
            store.register(
                mode="username", username="命令管理员", password=PASSWORD,
                confirm_password=PASSWORD, accepted_terms=True,
            )
            environment = dict(os.environ, PYTHONPATH=server.ROOT, PYTHONDONTWRITEBYTECODE="1")
            command = [sys.executable, "-B", os.path.join(server.ROOT, "admin.py"), "--db", db_path]
            granted = subprocess.run(command + ["set-admin", "命令管理员"], env=environment, capture_output=True, text=True)
            self.assertEqual(granted.returncode, 0, granted.stderr)
            self.assertIn("已设置管理员", granted.stdout)
            listed = subprocess.run(command + ["list-admins"], env=environment, capture_output=True, text=True)
            self.assertIn("命令管理员", listed.stdout)
            removed = subprocess.run(command + ["remove-admin", "命令管理员"], env=environment, capture_output=True, text=True)
            self.assertEqual(removed.returncode, 1)
            self.assertIn("至少需要保留一名有效管理员", removed.stderr)

    def test_set_admin_for_disabled_account_warns_about_login(self):
        with tempfile.TemporaryDirectory() as tempdir:
            db_path = os.path.join(tempdir, "cli-disabled.db")
            store = auth.AuthStore(db_path, iterations=1000)
            user = store.register(
                mode="username", username="禁用管理员", password=PASSWORD,
                confirm_password=PASSWORD, accepted_terms=True,
            )
            store.set_user_status(None, user["id"], "disabled")
            environment = dict(os.environ, PYTHONPATH=server.ROOT, PYTHONDONTWRITEBYTECODE="1")
            result = subprocess.run([
                sys.executable, "-B", os.path.join(server.ROOT, "admin.py"),
                "--db", db_path, "set-admin", "禁用管理员",
            ], env=environment, capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertIn("目前处于禁用状态", result.stdout)
            self.assertNotIn("现在可以用这个账号登录", result.stdout)


if __name__ == "__main__":
    unittest.main(verbosity=2)
