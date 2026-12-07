# -*- coding: utf-8 -*-
"""公开作品 / IP 内容、素材上传与公开数据兼容测试。"""

import base64
import http.client
import json
import os
import sqlite3
import tempfile
import threading
import unittest
from unittest import mock

import auth
import content
import server


PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z6i8AAAAASUVORK5CYII="
)
PASSWORD = "ContentAdmin2026"


class ContentStoreTests(unittest.TestCase):
    def setUp(self):
        self.tempdir = tempfile.TemporaryDirectory()
        self.db_path = os.path.join(self.tempdir.name, "content.db")
        self.auth = auth.AuthStore(self.db_path, iterations=1000)
        self.admin = self.auth.register(
            mode="username", username="内容管理员", password=PASSWORD,
            confirm_password=PASSWORD, accepted_terms=True,
        )
        self.store = content.ContentStore(self.db_path)

    def tearDown(self):
        self.tempdir.cleanup()

    def test_seed_and_public_data_are_compatible(self):
        payload = self.store.payload()
        self.assertEqual(payload["summary"]["totalWorks"], 3)
        self.assertEqual(payload["summary"]["publishedStickers"], 24)
        public = self.store.public_data()
        self.assertEqual(public["order"], ["maodan", "mamie", "potato"])
        self.assertEqual(public["totalStickers"], 24)
        self.assertEqual(public["characters"]["maodan"]["title"], "小毛蛋 · 打工人日常")
        self.assertEqual(public["characters"]["mamie"]["avatar"], "assets/img/stickers/mamie/boba.png")
        self.assertEqual(len(public["clips"]), 8)
        self.assertEqual(public["characters"]["potato"]["defaults"]["开心"], "比心")

    def test_text_status_order_and_content_logs(self):
        updated = self.store.update_work(self.admin["id"], "maodan", {
            "name": "新小毛蛋", "subtitle": "全新日常", "tagline": "新的介绍", "description": "新的详细描述",
        })
        self.assertEqual(updated["title"], "新小毛蛋 · 全新日常")
        self.assertEqual(self.store.public_data()["characters"]["maodan"]["name"], "新小毛蛋")
        self.store.set_status(self.admin["id"], "mamie", "unpublished")
        public = self.store.public_data()
        self.assertNotIn("mamie", public["characters"])
        self.assertEqual(public["totalStickers"], 16)

        self.store.reorder_works(self.admin["id"], ["potato", "maodan", "mamie"])
        self.assertEqual(self.store.public_data()["order"], ["potato", "maodan"])
        self.store.set_status(self.admin["id"], "potato", "unpublished")
        with self.assertRaises(auth.AuthError) as caught:
            self.store.set_status(self.admin["id"], "maodan", "unpublished")
        self.assertEqual(caught.exception.code, "last_work_required")

        logs = self.auth.admin_overview()["recentLogs"]
        self.assertTrue(any(item["action"] == "content.work.status" for item in logs))
        self.assertTrue(any(item["action"] == "content.work.update" and item["targetName"] == "新小毛蛋" for item in logs))

    def test_upload_cover_and_sticker_with_orphan_cleanup(self):
        work = self.store.update_cover(self.admin["id"], "maodan", PNG, "image/png")
        first_cover = work["cover"]
        self.assertTrue(first_cover.startswith(content.ASSET_URL_PREFIX))
        first_asset = self.store.asset_path(first_cover.rsplit("/", 1)[-1])
        self.assertIsNotNone(first_asset)
        with open(first_asset[0], "rb") as handle:
            self.assertEqual(handle.read(), PNG)

        work = self.store.update_cover(self.admin["id"], "maodan", PNG, "image/png")
        self.assertIsNone(self.store.asset_path(first_cover.rsplit("/", 1)[-1]))
        second_cover = work["cover"]

        work = self.store.add_sticker(self.admin["id"], "maodan", "测试表情", ["开心", "摸鱼"], PNG, "image/png")
        self.assertEqual(work["count"], 9)
        added = next(item for item in work["stickers"] if item["label"] == "测试表情")
        self.assertEqual(added["moods"], ["开心", "摸鱼"])
        first_sticker_url = added["src"]
        work = self.store.update_sticker(
            self.admin["id"], "maodan", added["id"], "改文案", ["无语"], PNG, "image/png",
        )
        self.assertIsNone(self.store.asset_path(first_sticker_url.rsplit("/", 1)[-1]))
        changed = next(item for item in work["stickers"] if item["id"] == added["id"])
        self.assertEqual(changed["label"], "改文案")
        self.store.delete_sticker(self.admin["id"], "maodan", added["id"])
        self.assertIsNone(self.store.asset_path(changed["src"].rsplit("/", 1)[-1]))
        self.assertIsNotNone(self.store.asset_path(second_cover.rsplit("/", 1)[-1]))

    def test_cleanup_failure_does_not_undo_saved_cover(self):
        with mock.patch.object(self.store, "_cleanup_old_urls", side_effect=sqlite3.Error("cleanup failed")):
            work = self.store.update_cover(self.admin["id"], "maodan", PNG, "image/png")
        self.assertTrue(work["cover"].startswith(content.ASSET_URL_PREFIX))
        self.assertIsNotNone(self.store.asset_path(work["cover"].rsplit("/", 1)[-1]))

    def test_mood_change_recomputes_old_default_caption(self):
        self.store.update_sticker(
            self.admin["id"], "maodan", "smug", "新文案", ["开心"],
        )
        defaults = self.store.public_data()["characters"]["maodan"]["defaults"]
        self.assertNotEqual(defaults["无语"], "新文案")
        self.assertEqual(defaults["无语"], "无语")

    def test_oversized_and_fake_signature_images_are_rejected(self):
        with self.assertRaises(auth.AuthError) as caught:
            self.store.update_cover(self.admin["id"], "maodan", PNG + b"0" * content.MAX_IMAGE_BYTES, "image/png")
        self.assertEqual(caught.exception.code, "invalid_image")
        with self.assertRaises(auth.AuthError):
            self.store.update_cover(self.admin["id"], "maodan", b"definitely-not-a-png", "image/png")

    def test_last_sticker_and_invalid_order_are_rejected(self):
        work = self.store.list_works()[0]
        for sticker in work["stickers"][1:]:
            self.store.delete_sticker(self.admin["id"], work["id"], sticker["id"])
        remaining = self.store.list_works()[0]["stickers"]
        self.assertEqual(len(remaining), 1)
        with self.assertRaises(auth.AuthError) as caught:
            self.store.delete_sticker(self.admin["id"], work["id"], remaining[0]["id"])
        self.assertEqual(caught.exception.code, "last_sticker_required")
        with self.assertRaises(auth.AuthError):
            self.store.reorder_works(self.admin["id"], [{"bad": "object"}])
        with self.assertRaises(auth.AuthError):
            self.store.reorder_stickers(self.admin["id"], work["id"], [remaining[0]["id"], "missing"])


class ContentHttpTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tempdir = tempfile.TemporaryDirectory()
        cls.httpd = server.MojiServer(
            ("127.0.0.1", 0), server.Handler, video_api=False,
            auth_db_path=os.path.join(cls.tempdir.name, "content-http.db"), auth_iterations=1000,
        )
        cls.thread = threading.Thread(target=cls.httpd.serve_forever, daemon=True)
        cls.thread.start()
        cls.host = "127.0.0.1:%d" % cls.httpd.server_address[1]
        cls.admin = cls.httpd.auth.register(
            mode="username", username="接口内容管理员", password=PASSWORD,
            confirm_password=PASSWORD, accepted_terms=True,
        )
        cls.httpd.auth.set_user_role(None, cls.admin["id"], "admin")
        cls.regular = cls.httpd.auth.register(
            mode="username", username="普通内容用户", password=PASSWORD,
            confirm_password=PASSWORD, accepted_terms=True,
        )

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()
        cls.thread.join(timeout=3)
        cls.tempdir.cleanup()

    def setUp(self):
        for work in self.httpd.content.list_works():
            if work["status"] != "published":
                self.httpd.content.set_status(None, work["id"], "published")

    def cookie(self, admin=True):
        user = self.admin if admin else self.regular
        token, _ = self.httpd.auth.create_session(user["id"])
        return "moji_session=" + token

    def request(self, method, path, payload=None, cookie=None, origin=None):
        headers = {"Accept": "application/json", "Origin": origin or "http://" + self.host}
        body = None
        if payload is not None:
            body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            headers["Content-Type"] = "application/json"
        if cookie:
            headers["Cookie"] = cookie
        connection = http.client.HTTPConnection("127.0.0.1", self.httpd.server_address[1], timeout=6)
        connection.request(method, path, body=body, headers=headers)
        response = connection.getresponse()
        raw = response.read()
        headers_out = dict(response.getheaders())
        connection.close()
        try:
            data = json.loads(raw.decode("utf-8")) if raw else {}
        except ValueError:
            data = {"raw": raw, "text": raw.decode("utf-8", "replace")}
        return response.status, data, headers_out

    def test_content_requires_admin(self):
        status, config, _ = self.request("GET", "/api/content/config")
        self.assertEqual(status, 200)
        self.assertTrue(config["dynamicData"])
        status, error, _ = self.request("GET", "/api/admin/content")
        self.assertEqual(status, 401)
        self.assertEqual(error["error"]["code"], "admin_auth_required")
        status, error, _ = self.request("GET", "/api/admin/content", cookie=self.cookie(admin=False))
        self.assertEqual(status, 403)
        self.assertEqual(error["error"]["code"], "admin_forbidden")

    def test_work_edit_and_unpublish_update_public_javascript(self):
        status, data, _ = self.request("POST", "/api/admin/content/work", {
            "workId": "maodan", "name": "接口小毛蛋", "subtitle": "测试日常",
            "tagline": "接口介绍", "description": "接口详细描述",
        }, cookie=self.cookie())
        self.assertEqual(status, 200)
        status, script, _ = self.request("GET", "/assets/js/data.js")
        self.assertEqual(status, 200)
        self.assertIn("接口小毛蛋", script["text"])

        status, _, _ = self.request("POST", "/api/admin/content/work/status", {
            "workId": "mamie", "status": "unpublished",
        }, cookie=self.cookie())
        self.assertEqual(status, 200)
        status, script, _ = self.request("GET", "/assets/js/data.js")
        self.assertNotIn('"mamie"', script["text"])
        self.assertIn('"totalStickers": 16', script["text"])

    def test_cover_and_sticker_upload_and_public_asset(self):
        data_url = "data:image/png;base64," + base64.b64encode(PNG).decode("ascii")
        status, data, _ = self.request("POST", "/api/admin/content/work/cover", {
            "workId": "maodan", "image": {"dataUrl": data_url},
        }, cookie=self.cookie())
        self.assertEqual(status, 200)
        work = next(item for item in data["works"] if item["id"] == "maodan")
        status, image, headers = self.request("GET", work["cover"])
        self.assertEqual(status, 200)
        self.assertEqual(image["raw"], PNG)
        self.assertEqual(headers["Content-Type"], "image/png")
        self.assertIn("immutable", headers["Cache-Control"])

        status, data, _ = self.request("POST", "/api/admin/content/sticker", {
            "workId": "maodan", "label": "接口新表情", "moods": ["开心"],
            "image": {"dataUrl": data_url},
        }, cookie=self.cookie())
        self.assertEqual(status, 200)
        work = next(item for item in data["works"] if item["id"] == "maodan")
        self.assertEqual(work["count"], 9)
        added = next(item for item in work["stickers"] if item["label"] == "接口新表情")
        status, data, _ = self.request("POST", "/api/admin/content/sticker/update", {
            "workId": "maodan", "stickerKey": added["id"], "label": "接口改文案", "moods": ["无语"],
        }, cookie=self.cookie())
        self.assertEqual(status, 200)
        status, data, _ = self.request("POST", "/api/admin/content/sticker/delete", {
            "workId": "maodan", "stickerKey": added["id"],
        }, cookie=self.cookie())
        self.assertEqual(status, 200)
        work = next(item for item in data["works"] if item["id"] == "maodan")
        self.assertEqual(work["count"], 8)

    def test_committed_write_payload_failure_is_reported_as_saved(self):
        with mock.patch.object(self.httpd.content, "payload", side_effect=sqlite3.Error("read after commit failed")):
            status, data, _ = self.request("POST", "/api/admin/content/work", {
                "workId": "maodan", "name": "已保存测试", "subtitle": "提交成功",
                "tagline": "读取故障", "description": "主事务已经提交",
            }, cookie=self.cookie())
        self.assertEqual(status, 200)
        self.assertTrue(data["saved"])
        self.assertTrue(data["refreshRequired"])
        self.assertIsNone(data["works"])
        self.assertIn("已保存", data["warning"])
        self.assertEqual(
            self.httpd.content.public_data()["characters"]["maodan"]["name"], "已保存测试"
        )

    def test_dynamic_javascript_failure_does_not_republish_static_works(self):
        status, _, _ = self.request("POST", "/api/admin/content/work/status", {
            "workId": "mamie", "status": "unpublished",
        }, cookie=self.cookie())
        self.assertEqual(status, 200)
        with mock.patch.object(self.httpd.content, "public_data", side_effect=sqlite3.Error("database unavailable")):
            status, error, _ = self.request("GET", "/assets/js/data.js")
        self.assertEqual(status, 503)
        self.assertEqual(error["error"]["code"], "content_unavailable")
        body = json.dumps(error, ensure_ascii=False)
        self.assertNotIn("马咩猪", body)
        self.assertNotIn("小毛蛋", body)

    def test_invalid_image_order_origin_and_last_work_guard(self):
        cookie = self.cookie()
        status, error, _ = self.request("POST", "/api/admin/content/work/cover", {
            "workId": "maodan", "image": {"dataUrl": "data:text/plain;base64,SGVsbG8="},
        }, cookie=cookie)
        self.assertEqual(status, 400)
        self.assertEqual(error["error"]["code"], "invalid_image")
        status, error, _ = self.request("POST", "/api/admin/content/work/cover", {
            "workId": "maodan", "image": {"dataUrl": "data:image/png;base64,SGVsbG8="},
        }, cookie=cookie)
        self.assertEqual(status, 400)
        self.assertEqual(error["error"]["code"], "invalid_image")
        status, error, _ = self.request("POST", "/api/admin/content/work/order", {
            "order": [{"not": "a-string"}],
        }, cookie=cookie)
        self.assertEqual(status, 400)
        status, error, _ = self.request("POST", "/api/admin/content/work/status", {
            "workId": "maodan", "status": "unpublished",
        }, cookie=cookie, origin="https://evil.example")
        self.assertEqual(status, 403)
        self.assertEqual(error["error"]["code"], "cross_origin_forbidden")

        for work_id in ("mamie", "potato"):
            status, _, _ = self.request("POST", "/api/admin/content/work/status", {
                "workId": work_id, "status": "unpublished",
            }, cookie=cookie)
            self.assertEqual(status, 200)
        status, error, _ = self.request("POST", "/api/admin/content/work/status", {
            "workId": "maodan", "status": "unpublished",
        }, cookie=cookie)
        self.assertEqual(status, 409)
        self.assertEqual(error["error"]["code"], "last_work_required")


if __name__ == "__main__":
    unittest.main(verbosity=2)
