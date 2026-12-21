# -*- coding: utf-8 -*-
"""登录用户作品数据库和本地对象存储 HTTP 集成测试。"""

import http.cookies
import json
import tempfile
import threading
import unittest
import urllib.error
import urllib.parse
import urllib.request

import auth
import server


class CreationApiTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.httpd = server.MojiServer(
            ("127.0.0.1", 0), server.Handler, video_api=False,
            auth_db_path=self.temp.name + "/moji.db", auth_iterations=1000,
        )
        self.thread = threading.Thread(target=self.httpd.serve_forever, daemon=True)
        self.thread.start()
        self.base = "http://127.0.0.1:%d" % self.httpd.server_address[1]
        self.cookies = {}
        for index in (1, 2):
            self.httpd.auth.register("username", "用户%d" % index, None, "abc12345", accepted_terms=True)
            token, _ = self.httpd.auth.create_session(index)
            jar = http.cookies.SimpleCookie()
            jar["moji_session"] = token
            self.cookies[index] = jar.output(header="").strip()

    def tearDown(self):
        self.httpd.shutdown()
        self.httpd.server_close()
        self.thread.join(timeout=3)
        self.temp.cleanup()

    def request(self, method, path, body=None, user=None, content_type="application/json"):
        if isinstance(body, (dict, list)):
            body = json.dumps(body, ensure_ascii=False).encode("utf-8")
        headers = {"Origin": self.base}
        if body is not None:
            headers["Content-Type"] = content_type
        if user:
            headers["Cookie"] = self.cookies[user]
        request = urllib.request.Request(self.base + path, data=body, headers=headers, method=method)
        try:
            with urllib.request.urlopen(request, timeout=3) as response:
                payload = response.read()
                if response.headers.get_content_type() == "application/json":
                    return response.status, json.loads(payload)
                return response.status, payload
        except urllib.error.HTTPError as error:
            return error.code, json.loads(error.read())

    def test_auth_save_object_and_group_delete(self):
        status, result = self.request("GET", "/api/creations")
        self.assertEqual(status, 401)
        status, result = self.request("POST", "/api/creation-objects", b"\x89PNG\r\n\x1a\nimage", 1, "image/png")
        self.assertEqual(status, 201)
        obj = result["object"]
        self.assertTrue(obj["url"].startswith("/api/creation-objects/"))
        record = {
            "id": "voice-ip-test", "kind": "ip", "characterName": "用户自己的 IP",
            "ipImage": obj["url"], "createdAt": 100,
        }
        status, result = self.request("POST", "/api/creations/save", {"record": record}, 1)
        self.assertEqual(status, 200)
        status, result = self.request("POST", "/api/creations/save", {"record": {
            "id": "pack-test", "kind": "pack", "ipId": "voice-ip-test", "items": [],
        }}, 1)
        self.assertEqual(status, 200)
        status, result = self.request("GET", "/api/creations", user=1)
        self.assertEqual(len(result["records"]), 2)
        self.assertEqual(result["stats"]["objects"], 1)
        status, payload = self.request("GET", obj["url"], user=1)
        self.assertEqual(status, 200)
        self.assertEqual(payload, b"\x89PNG\r\n\x1a\nimage")
        # 另一个账号既不能列出，也不能读取或删除。
        self.assertEqual(self.request("GET", "/api/creations", user=2)[1]["records"], [])
        self.assertEqual(self.request("GET", obj["url"], user=2)[0], 404)
        self.assertEqual(self.request("POST", "/api/creations/delete", {"id": "voice-ip-test"}, 2)[1]["removed"], False)
        self.assertEqual(self.request("POST", "/api/creations/delete", {"id": "voice-ip-test"}, 1)[1]["removed"], True)
        self.assertEqual(self.request("GET", "/api/creations", user=1)[1]["records"], [])

    def test_admin_can_list_user_creations_and_read_objects(self):
        self.httpd.auth.set_admin_by_identifier("用户1", True)
        status, result = self.request("POST", "/api/creation-objects", b"\x89PNG\r\n\x1a\nadmin-image", 1, "image/png")
        self.assertEqual(status, 201)
        obj = result["object"]
        status, _ = self.request("POST", "/api/creations/save", {"record": {
            "id": "admin-view-ip", "kind": "ip", "characterName": "后台可见作品",
            "title": "后台可见作品", "ipImage": obj["url"], "createdAt": 123,
        }}, 1)
        self.assertEqual(status, 200)
        status, data = self.request("GET", "/api/admin/creations?query=" + urllib.parse.quote("后台可见"), user=1)
        self.assertEqual(status, 200)
        self.assertEqual(len(data["records"]), 1)
        self.assertEqual(data["records"][0]["record"]["ipImage"], obj["url"])
        self.assertEqual(data["records"][0]["owner"]["username"], "用户1")
        self.assertEqual(data["stats"]["authors"], 1)
        status, payload = self.request("GET", obj["url"].replace("/api/creation-objects/", "/api/admin/creation-objects/"), user=1)
        self.assertEqual(status, 200)
        self.assertEqual(payload[:8], b"\x89PNG\r\n\x1a\n")
        self.assertEqual(self.request("GET", "/api/admin/creations", user=2)[0], 403)

    def test_admin_can_publish_user_creation_to_public_works(self):
        self.httpd.auth.set_admin_by_identifier("用户1", True)
        status, result = self.request("POST", "/api/creation-objects", b"\x89PNG\r\n\x1a\npublic-import", 1, "image/png")
        self.assertEqual(status, 201)
        obj = result["object"]
        status, _ = self.request("POST", "/api/creations/save", {"record": {
            "id": "import-me", "kind": "ip", "characterName": "导入角色",
            "title": "导入角色", "ipImage": obj["url"], "createdAt": 12,
        }}, 1)
        self.assertEqual(status, 200)
        status, data = self.request("POST", "/api/admin/creations/publish", {
            "ownerUserId": 1, "id": "import-me",
        }, 1)
        self.assertEqual(status, 200)
        self.assertTrue(data["ok"])
        self.assertEqual(data["work"]["name"], "导入角色")
        self.assertEqual(data["work"]["status"], "unpublished")
        self.assertEqual(data["work"]["count"], 1)
        contents = self.request("GET", "/api/admin/content", user=1)[1]["works"]
        self.assertTrue(any(work["id"] == data["work"]["id"] for work in contents))

    def test_history_and_clear_are_per_user(self):
        for user in (1, 2):
            self.assertEqual(self.request("POST", "/api/creation-history/view", {"id": "maodan"}, user)[0], 200)
        self.assertEqual(self.request("POST", "/api/creation-history/clear", {}, 1)[0], 200)
        self.assertEqual(self.request("GET", "/api/creation-history", user=1)[1]["history"], [])
        self.assertEqual(len(self.request("GET", "/api/creation-history", user=2)[1]["history"]), 1)


if __name__ == "__main__":
    unittest.main()
