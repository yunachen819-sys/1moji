# -*- coding: utf-8 -*-
"""账号、会话和 HTTP 接口离线测试；不请求任何外部服务。"""

import http.client
import json
import os
import sqlite3
import tempfile
import threading
import unittest
import uuid
from concurrent.futures import ThreadPoolExecutor

import auth
import server


PASSWORD = "mojiPass2026"


class AuthStoreTests(unittest.TestCase):
    def setUp(self):
        self.tempdir = tempfile.TemporaryDirectory()
        self.store = auth.AuthStore(os.path.join(self.tempdir.name, "test.db"), iterations=1000)

    def tearDown(self):
        self.tempdir.cleanup()

    def register_username(self, username="小毛蛋"):
        return self.store.register(
            mode="username",
            username=username,
            password=PASSWORD,
            confirm_password=PASSWORD,
            accepted_terms=True,
        )

    def register_email(self, email="hello@example.com"):
        return self.store.register(
            mode="email",
            email=email,
            password=PASSWORD,
            confirm_password=PASSWORD,
            accepted_terms=True,
        )

    def test_username_registration_login_and_password_hash(self):
        user = self.register_username()
        self.assertEqual(user["username"], "小毛蛋")
        self.assertEqual(user["displayName"], "小毛蛋")
        self.assertIsNone(user["email"])
        self.assertEqual(self.store.login("小毛蛋", PASSWORD)["id"], user["id"])
        with self.store._connect() as connection:
            row = connection.execute("SELECT password_salt, password_hash FROM users").fetchone()
        self.assertNotIn(PASSWORD, tuple(row))
        self.assertEqual(len(row["password_salt"]), 32)
        self.assertEqual(len(row["password_hash"]), 64)

    def test_email_registration_and_case_insensitive_login(self):
        user = self.register_email("Hello@Example.com")
        self.assertIsNone(user["username"])
        self.assertEqual(user["email"], "Hello@Example.com")
        self.assertEqual(user["displayName"], "Hello")
        self.assertFalse(user["emailVerified"])
        self.assertEqual(self.store.login("hello@example.COM", PASSWORD)["id"], user["id"])

    def test_duplicate_identifiers_are_rejected_case_insensitively(self):
        self.register_username("MojiUser")
        with self.assertRaises(auth.AuthError) as caught:
            self.register_username("mojiuser")
        self.assertEqual(caught.exception.code, "username_taken")
        self.assertEqual(caught.exception.status, 409)

        self.register_email("Same@Example.com")
        with self.assertRaises(auth.AuthError) as caught:
            self.register_email("same@example.COM")
        self.assertEqual(caught.exception.code, "email_taken")

    def test_validation_and_generic_wrong_password_error(self):
        self.register_username("测试用户")
        cases = [
            ({"mode": "username", "username": "a", "password": PASSWORD, "accepted_terms": True}, "invalid_username"),
            ({"mode": "email", "email": "bad-email", "password": PASSWORD, "accepted_terms": True}, "invalid_email"),
            ({"mode": "username", "username": "合法用户", "password": "short1", "accepted_terms": True}, "invalid_password"),
            ({"mode": "username", "username": "合法用户", "password": "onlyletters", "accepted_terms": True}, "weak_password"),
            ({"mode": "username", "username": "合法用户", "password": PASSWORD, "accepted_terms": False}, "terms_required"),
            ({"mode": "username", "username": "合法用户", "password": PASSWORD, "confirm_password": PASSWORD + "x", "accepted_terms": True}, "password_mismatch"),
        ]
        for kwargs, code in cases:
            with self.subTest(code=code), self.assertRaises(auth.AuthError) as caught:
                self.store.register(**kwargs)
            self.assertEqual(caught.exception.code, code)

        for identifier in ("测试用户", "missing@example.com"):
            with self.subTest(identifier=identifier), self.assertRaises(auth.AuthError) as caught:
                self.store.login(identifier, "wrongPass123")
            self.assertEqual(caught.exception.status, 401)
            self.assertEqual(caught.exception.code, "invalid_credentials")
            self.assertNotIn("不存在", caught.exception.message)

    def test_unicode_password_confirmation(self):
        password = "密码abc123"
        user = self.store.register(
            mode="username",
            username="中文密码",
            password=password,
            confirm_password=password,
            accepted_terms=True,
        )
        self.assertEqual(self.store.login("中文密码", password)["id"], user["id"])

    def test_session_round_trip_expiry_and_revoke(self):
        user = self.register_username()
        token, expires_at = self.store.create_session(user["id"], remember=True)
        self.assertGreater(expires_at, 0)
        self.assertEqual(self.store.user_for_session(token)["id"], user["id"])
        self.assertIsNone(self.store.user_for_session("not-a-real-token"))

        with self.store._connect() as connection:
            connection.execute("UPDATE sessions SET expires_at = 1")
        self.assertIsNone(self.store.user_for_session(token))

        second_token, _ = self.store.create_session(user["id"])
        self.store.revoke_session(second_token)
        self.assertIsNone(self.store.user_for_session(second_token))


class AuthHttpTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tempdir = tempfile.TemporaryDirectory()
        cls.httpd = server.MojiServer(
            ("127.0.0.1", 0),
            server.Handler,
            video_api=False,
            auth_db_path=os.path.join(cls.tempdir.name, "http.db"),
            auth_iterations=1000,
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
        # 每个接口用例独立计算限流，避免执行顺序影响结果。
        with self.httpd.auth_rate_lock:
            self.httpd.auth_rate.clear()

    def request(self, method, path, payload=None, cookie=None, origin=None, content_type=True, forwarded_proto=None):
        body = None
        headers = {"Accept": "application/json"}
        if payload is not None:
            body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            if content_type:
                headers["Content-Type"] = "application/json"
        headers["Origin"] = origin if origin is not None else "http://" + self.host
        if cookie:
            headers["Cookie"] = cookie
        if forwarded_proto:
            headers["X-Forwarded-Proto"] = forwarded_proto
        connection = http.client.HTTPConnection("127.0.0.1", self.httpd.server_address[1], timeout=5)
        connection.request(method, path, body=body, headers=headers)
        response = connection.getresponse()
        raw = response.read()
        response_headers = dict(response.getheaders())
        connection.close()
        try:
            data = json.loads(raw.decode("utf-8")) if raw else {}
        except ValueError:
            data = {"raw": raw.decode("utf-8", "replace")}
        return response.status, data, response_headers

    @staticmethod
    def session_cookie(headers):
        return headers.get("Set-Cookie", "").split(";", 1)[0]

    def register_payload(self, mode="username"):
        suffix = uuid.uuid4().hex[:10]
        payload = {
            "mode": mode,
            "password": PASSWORD,
            "confirmPassword": PASSWORD,
            "acceptedTerms": True,
        }
        if mode == "username":
            payload["username"] = "user_" + suffix
        else:
            payload["email"] = "user_" + suffix + "@example.com"
        return payload

    def test_config_and_anonymous_me(self):
        status, config, _ = self.request("GET", "/api/auth/config")
        self.assertEqual(status, 200)
        self.assertEqual(config["registrationMethods"], ["username", "email"])
        self.assertTrue(config["guestMode"])
        self.assertFalse(config["emailVerification"])

        status, me, _ = self.request("GET", "/api/auth/me")
        self.assertEqual(status, 200)
        self.assertFalse(me["authenticated"])
        self.assertIsNone(me["user"])

    def test_username_http_registration_session_login_and_logout(self):
        payload = self.register_payload("username")
        status, data, headers = self.request("POST", "/api/auth/register", payload)
        self.assertEqual(status, 201)
        self.assertTrue(data["ok"])
        cookie = self.session_cookie(headers)
        self.assertTrue(cookie.startswith("moji_session="))
        set_cookie = headers["Set-Cookie"]
        self.assertIn("HttpOnly", set_cookie)
        self.assertIn("SameSite=Lax", set_cookie)
        self.assertNotIn("Max-Age", set_cookie)

        status, me, _ = self.request("GET", "/api/auth/me", cookie=cookie)
        self.assertEqual(status, 200)
        self.assertTrue(me["authenticated"])
        self.assertEqual(me["user"]["username"], payload["username"])

        status, _, headers = self.request("POST", "/api/auth/logout", cookie=cookie)
        self.assertEqual(status, 200)
        self.assertIn("Max-Age=0", headers["Set-Cookie"])
        status, me, _ = self.request("GET", "/api/auth/me", cookie=cookie)
        self.assertFalse(me["authenticated"])

        status, login, headers = self.request("POST", "/api/auth/login", {
            "identifier": payload["username"].upper(),
            "password": PASSWORD,
            "remember": True,
        })
        self.assertEqual(status, 200)
        self.assertEqual(login["user"]["id"], data["user"]["id"])
        self.assertIn("Max-Age=2592000", headers["Set-Cookie"])

    def test_email_http_registration_and_login(self):
        payload = self.register_payload("email")
        status, registered, _ = self.request("POST", "/api/auth/register", payload)
        self.assertEqual(status, 201)
        self.assertEqual(registered["user"]["displayName"], payload["email"].split("@", 1)[0])
        status, login, _ = self.request("POST", "/api/auth/login", {
            "identifier": payload["email"].upper(),
            "password": PASSWORD,
        })
        self.assertEqual(status, 200)
        self.assertEqual(login["user"]["email"], payload["email"])

    def test_http_validation_origin_and_content_type(self):
        payload = self.register_payload("username")
        payload["acceptedTerms"] = False
        status, data, _ = self.request("POST", "/api/auth/register", payload)
        self.assertEqual(status, 400)
        self.assertEqual(data["error"]["field"], "acceptedTerms")

        status, data, _ = self.request(
            "POST", "/api/auth/login",
            {"identifier": "someone", "password": PASSWORD},
            origin="https://evil.example",
        )
        self.assertEqual(status, 403)
        self.assertEqual(data["error"]["code"], "cross_origin_forbidden")

        status, data, _ = self.request(
            "POST", "/api/auth/login",
            {"identifier": "someone", "password": PASSWORD},
            content_type=False,
        )
        self.assertEqual(status, 415)
        self.assertEqual(data["error"]["code"], "json_required")

    def test_login_rate_limit(self):
        payload = self.register_payload("username")
        status, _, _ = self.request("POST", "/api/auth/register", payload)
        self.assertEqual(status, 201)
        for _ in range(10):
            status, _, _ = self.request("POST", "/api/auth/login", {
                "identifier": payload["username"], "password": "wrongPass123",
            })
            self.assertEqual(status, 401)
        status, data, _ = self.request("POST", "/api/auth/login", {
            "identifier": payload["username"], "password": PASSWORD,
        })
        self.assertEqual(status, 429)
        self.assertEqual(data["error"]["code"], "too_many_attempts")

    def test_other_account_success_does_not_reset_target_limit(self):
        target = self.register_payload("username")
        own = self.register_payload("username")
        for payload in (target, own):
            status, _, _ = self.request("POST", "/api/auth/register", payload)
            self.assertEqual(status, 201)

        for _ in range(9):
            status, _, _ = self.request("POST", "/api/auth/login", {
                "identifier": target["username"], "password": "wrongPass123",
            })
            self.assertEqual(status, 401)
        status, _, _ = self.request("POST", "/api/auth/login", {
            "identifier": own["username"], "password": PASSWORD,
        })
        self.assertEqual(status, 200)

        # 自有账号登录成功后，目标账号的第 10 次失败仍应被计数，第 11 次被拦截。
        status, _, _ = self.request("POST", "/api/auth/login", {
            "identifier": target["username"], "password": "wrongPass123",
        })
        self.assertEqual(status, 401)
        status, _, _ = self.request("POST", "/api/auth/login", {
            "identifier": target["username"], "password": "wrongPass123",
        })
        self.assertEqual(status, 429)

    def test_same_account_success_resets_only_that_account(self):
        payload = self.register_payload("username")
        status, _, _ = self.request("POST", "/api/auth/register", payload)
        self.assertEqual(status, 201)
        for _ in range(9):
            status, _, _ = self.request("POST", "/api/auth/login", {
                "identifier": payload["username"], "password": "wrongPass123",
            })
            self.assertEqual(status, 401)
        status, _, _ = self.request("POST", "/api/auth/login", {
            "identifier": payload["username"], "password": PASSWORD,
        })
        self.assertEqual(status, 200)
        for _ in range(9):
            status, _, _ = self.request("POST", "/api/auth/login", {
                "identifier": payload["username"], "password": "wrongPass123",
            })
            self.assertEqual(status, 401)
        status, _, _ = self.request("POST", "/api/auth/login", {
            "identifier": payload["username"], "password": PASSWORD,
        })
        self.assertEqual(status, 200)

    def test_concurrent_login_failures_cannot_bypass_limit(self):
        payload = self.register_payload("username")
        status, _, _ = self.request("POST", "/api/auth/register", payload)
        self.assertEqual(status, 201)

        def failed_login(_):
            status, _, _ = self.request("POST", "/api/auth/login", {
                "identifier": payload["username"], "password": "wrongPass123",
            })
            return status

        with ThreadPoolExecutor(max_workers=16) as executor:
            statuses = list(executor.map(failed_login, range(16)))
        self.assertEqual(statuses.count(401), 10)
        self.assertEqual(statuses.count(429), 6)

    def test_https_proxy_cookie_is_secure(self):
        payload = self.register_payload("username")
        status, _, headers = self.request(
            "POST", "/api/auth/register", payload, forwarded_proto="https",
        )
        self.assertEqual(status, 201)
        self.assertIn("Secure", headers["Set-Cookie"])
        self.assertIn("HttpOnly", headers["Set-Cookie"])

    def test_tls_server_cookie_is_secure(self):
        self.httpd.tls_enabled = True
        try:
            payload = self.register_payload("username")
            status, _, headers = self.request("POST", "/api/auth/register", payload)
        finally:
            self.httpd.tls_enabled = False
        self.assertEqual(status, 201)
        self.assertIn("Secure", headers["Set-Cookie"])
        self.assertIn("HttpOnly", headers["Set-Cookie"])

    def test_existing_database_files_are_not_public(self):
        folder = os.path.join(server.ROOT, "data")
        os.makedirs(folder, exist_ok=True)
        stem = "test-auth-%s.db" % uuid.uuid4().hex
        paths = [os.path.join(folder, stem), os.path.join(folder, stem + "-wal"), os.path.join(folder, stem + "-shm")]
        try:
            for file_path in paths:
                with open(file_path, "wb") as handle:
                    handle.write(b"private-test-data")
                url_path = "/data/" + os.path.basename(file_path)
                for method in ("GET", "HEAD"):
                    with self.subTest(path=url_path, method=method):
                        status, data, _ = self.request(method, url_path)
                        self.assertEqual(status, 404)
                        self.assertNotIn("private-test-data", data.get("raw", ""))
        finally:
            for file_path in paths:
                if os.path.exists(file_path):
                    os.remove(file_path)


if __name__ == "__main__":
    unittest.main(verbosity=2)
