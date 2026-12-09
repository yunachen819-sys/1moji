# -*- coding: utf-8 -*-
"""CreationStore 的快速单元测试；不启动 HTTP 服务，也不写真实大视频。"""

import base64
import concurrent.futures
import os
import re
import sqlite3
import tempfile
import unittest
from unittest import mock

import creations_store
from auth import AuthError
from creations_store import CreationStore


PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z6i8AAAAASUVORK5CYII="
)
JPEG = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xff\xd9"
WEBP = b"RIFF\x04\x00\x00\x00WEBP"
GIF = b"GIF89a\x01\x00\x01\x00\x00\x00\x00;"
MP4 = b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom"
WEBM = b"\x1a\x45\xdf\xa3\x01\x00\x00\x00"


class CreationStoreTests(unittest.TestCase):
    def setUp(self):
        self.tempdir = tempfile.TemporaryDirectory()
        self.db_path = os.path.join(self.tempdir.name, "test.db")
        connection = sqlite3.connect(self.db_path)
        try:
            connection.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT)")
            connection.executemany(
                "INSERT INTO users (id, name) VALUES (?, ?)", [(1, "one"), (2, "two")]
            )
            connection.execute("CREATE TABLE content (value TEXT)")
            connection.execute("INSERT INTO content (value) VALUES ('untouched')")
            connection.commit()
        finally:
            connection.close()
        self.store = CreationStore(self.db_path)

    def tearDown(self):
        self.tempdir.cleanup()

    @staticmethod
    def record(record_id="ip-1", kind="ip", **extra):
        value = {
            "id": record_id,
            "kind": kind,
            "title": "测试作品",
            "createdAt": 1_600_000_000_000,
        }
        value.update(extra)
        return value

    def assert_auth(self, status, callable_, *args, **kwargs):
        with self.assertRaises(AuthError) as caught:
            callable_(*args, **kwargs)
        self.assertEqual(caught.exception.status, status)
        self.assertTrue(caught.exception.code)
        return caught.exception

    def object_files(self):
        result = []
        for directory, _, names in os.walk(self.store.object_root):
            for name in names:
                result.append(os.path.join(directory, name))
        return result

    def test_initialization_is_additive_and_uses_wal_and_foreign_keys(self):
        # 再初始化一次也不能清空 users 或现有 content 表。
        other = CreationStore(self.db_path, os.path.join(self.tempdir.name, "custom-objects"))
        self.assertEqual(other.list_creations(1), [])
        connection = sqlite3.connect(self.db_path)
        try:
            self.assertEqual(connection.execute("PRAGMA journal_mode").fetchone()[0], "wal")
            self.assertEqual(connection.execute("SELECT value FROM content").fetchone()[0], "untouched")
            self.assertEqual(connection.execute("SELECT COUNT(*) FROM users").fetchone()[0], 2)
            foreign_keys = connection.execute("PRAGMA foreign_key_list(creations)").fetchall()
            self.assertTrue(any(row[2] == "users" and row[6] == "CASCADE" for row in foreign_keys))
        finally:
            connection.close()
        self.assertEqual(self.store.object_root, os.path.realpath(os.path.join(self.tempdir.name, "objects")))

    def test_upsert_list_and_full_replacement_preserve_created_time(self):
        original = self.record(nested={"items": ["one"], "removeMe": True})
        with mock.patch("creations_store.time.time", return_value=1_700_000_000):
            saved = self.store.upsert_creation(1, original)
        self.assertEqual(saved["createdAt"], 1_600_000_000_000)
        self.assertEqual(saved["updatedAt"], 1_700_000_000_000)
        self.assertEqual(original, self.record(nested={"items": ["one"], "removeMe": True}))
        self.assertIn("removeMe", original["nested"])

        replacement = self.record(
            title="完整覆盖", nested={"items": ["two"]}, createdAt=1, updatedAt=1,
        )
        with mock.patch("creations_store.time.time", return_value=1_700_000_010):
            changed = self.store.upsert_creation(1, replacement)
        self.assertEqual(changed["createdAt"], 1_600_000_000_000)
        self.assertEqual(changed["updatedAt"], 1_700_000_010_000)
        self.assertNotIn("removeMe", changed["nested"])
        self.assertEqual(self.store.list_creations(1), [changed])

        connection = sqlite3.connect(self.db_path)
        try:
            row = connection.execute(
                "SELECT created_at, updated_at, kind, title FROM creations WHERE owner_user_id = 1 AND id = 'ip-1'"
            ).fetchone()
            self.assertEqual(tuple(row), (1_600_000_000_000, 1_700_000_010_000, "ip", "完整覆盖"))
        finally:
            connection.close()

    def test_list_is_user_scoped_ordered_and_limited(self):
        for index, timestamp in enumerate((1_700_000_000, 1_700_000_020, 1_700_000_010)):
            with mock.patch("creations_store.time.time", return_value=timestamp):
                self.store.upsert_creation(1, self.record("ip-%d" % index))
        self.store.upsert_creation(2, self.record("other-user"))
        self.assertEqual(
            [item["id"] for item in self.store.list_creations(1)],
            ["ip-1", "ip-2", "ip-0"],
        )
        self.assertEqual(len(self.store.list_creations(1, limit=2)), 2)
        self.assertEqual(self.store.list_creations(1, limit=0), [])
        self.assertEqual([item["id"] for item in self.store.list_creations(2)], ["other-user"])
        self.assert_auth(400, self.store.list_creations, 1, -1)
        self.assert_auth(400, self.store.list_creations, 1, True)
        self.assert_auth(404, self.store.list_creations, 999)

    def test_creation_validation_and_json_limit(self):
        for bad in (None, [], "record", 1):
            self.assert_auth(400, self.store.upsert_creation, 1, bad)
        for bad_id in (None, "", "a/b", "../x", "有空格", "é", "a" * 129):
            self.assert_auth(400, self.store.upsert_creation, 1, self.record(bad_id))
        for bad_kind in (None, "", "image", "IP", 1):
            self.assert_auth(400, self.store.upsert_creation, 1, self.record(kind=bad_kind))
        self.assert_auth(400, self.store.upsert_creation, 1, self.record(title={"bad": True}))
        self.assert_auth(400, self.store.upsert_creation, 1, self.record(createdAt=-1))
        self.assert_auth(400, self.store.upsert_creation, 1, self.record(createdAt=float("nan")))
        self.assert_auth(400, self.store.upsert_creation, 1, self.record(payload=float("inf")))
        self.assert_auth(400, self.store.upsert_creation, 1, self.record(payload={1, 2}))
        circular = self.record()
        circular["self"] = circular
        self.assert_auth(400, self.store.upsert_creation, 1, circular)
        self.assert_auth(
            413, self.store.upsert_creation, 1,
            self.record(payload="x" * creations_store.MAX_RECORD_BYTES),
        )
        snake_case = self.record("A._:-123", created_at=123, updated_at=1)
        del snake_case["createdAt"]
        allowed = self.store.upsert_creation(1, snake_case)
        self.assertEqual(allowed["created_at"], 123)
        self.assertIn("updated_at", allowed)

    def test_embedded_media_is_rejected_recursively_but_assets_are_allowed(self):
        for value in (
            "data:image/png;base64,AAAA",
            "prefix DATA:IMAGE/SVG+XML;BASE64,AAAA suffix",
            "data:video/mp4;base64,AAAA",
        ):
            record = self.record(nested=[{"safe": [{"value": value}]}])
            self.assert_auth(400, self.store.upsert_creation, 1, record)
        record = self.record(assets=["assets/img/stickers/maodan/happy.png", "/assets/local.webp"])
        self.assertEqual(self.store.upsert_creation(1, record)["assets"], record["assets"])
        self.assertEqual(self.store.list_creations(1)[0]["assets"], record["assets"])

    def test_delete_group_is_transactional_and_scoped(self):
        self.store.upsert_creation(1, self.record("group", kind="ip"))
        self.store.upsert_creation(1, self.record("child", kind="pack", ipId="group"))
        self.store.upsert_creation(1, self.record("unrelated", kind="pack", ipId="other"))
        self.store.upsert_creation(1, self.record("movie", kind="video", ipId="group"))
        self.store.upsert_creation(2, self.record("group", kind="ip"))
        self.store.upsert_creation(2, self.record("child", kind="pack", ipId="group"))

        self.assertTrue(self.store.delete_creation(1, "group"))
        self.assertEqual(
            {item["id"] for item in self.store.list_creations(1)}, {"unrelated", "movie"}
        )
        self.assertEqual(
            {item["id"] for item in self.store.list_creations(2)}, {"group", "child"}
        )
        self.assertFalse(self.store.delete_creation(1, "group"))
        self.assert_auth(400, self.store.delete_creation, 1, "../group")

    def test_clear_creations_only_clears_current_user(self):
        self.store.upsert_creation(1, self.record("one"))
        self.store.upsert_creation(1, self.record("two", kind="pack"))
        self.store.upsert_creation(2, self.record("other"))
        self.store.add_history(1, "maodan")
        self.assertEqual(self.store.clear_creations(1), 2)
        self.assertEqual(self.store.clear_creations(1), 0)
        self.assertEqual(len(self.store.list_creations(2)), 1)
        self.assertEqual(len(self.store.list_history(1)), 1)

    def test_history_is_recent_unique_twelve_and_scoped(self):
        for index in range(14):
            self.store.add_history(1, "person_%d" % index)
        self.store.add_history(2, "maodan")
        history = self.store.list_history(1)
        self.assertEqual(len(history), 12)
        self.assertEqual(history[0]["id"], "person_13")
        self.assertEqual(history[-1]["id"], "person_2")
        self.assertTrue(all(isinstance(item["viewedAt"], int) for item in history))

        self.store.add_history(1, "person_5")
        self.store.add_history(1, "maodan")
        self.store.add_history(1, "maodan")
        history = self.store.list_history(1)
        self.assertEqual(len(history), 12)
        self.assertEqual(history[0]["id"], "maodan")
        self.assertEqual(history[1]["id"], "person_5")
        self.assertEqual([item["id"] for item in history].count("maodan"), 1)
        self.assertEqual(self.store.list_history(2)[0]["id"], "maodan")
        self.assertEqual(self.store.clear_history(1), 12)
        self.assertEqual(self.store.list_history(1), [])
        self.assertEqual(len(self.store.list_history(2)), 1)

        for bad_id in (None, "", "with.dot", "with:colon", "../x", "猫", "a" * 65):
            self.assert_auth(400, self.store.add_history, 1, bad_id)

    def test_all_object_types_magic_urls_paths_and_stats(self):
        samples = (
            (PNG, "image/png"),
            (JPEG, "image/jpeg"),
            (WEBP, "image/webp"),
            (GIF, "image/gif"),
            (MP4, "video/mp4"),
            (WEBM, "video/webm"),
        )
        expected_bytes = 0
        for data, content_type in samples:
            with self.subTest(content_type=content_type):
                item = self.store.put_object(1, data, content_type.upper())
                expected_bytes += len(data)
                self.assertRegex(item["id"], re.compile(r"^[0-9a-f]{32}$"))
                self.assertEqual(item["url"], "/api/creation-objects/" + item["id"])
                self.assertEqual(item["size"], len(data))
                self.assertEqual(item["contentType"], content_type)
                fetched = self.store.get_object(1, item["id"])
                self.assertTrue(os.path.isabs(fetched["path"]))
                self.assertTrue(os.path.isfile(fetched["path"]))
                self.assertEqual(fetched["size"], len(data))
                self.assertEqual(fetched["contentType"], content_type)
                self.assertEqual(os.path.commonpath((self.store.object_root, fetched["path"])), self.store.object_root)
                self.assertEqual(os.path.basename(os.path.dirname(fetched["path"])), item["id"][:2])
                self.assertEqual(os.path.basename(fetched["path"]), item["id"])
                with open(fetched["path"], "rb") as handle:
                    self.assertEqual(handle.read(), data)
                connection = sqlite3.connect(self.db_path)
                try:
                    row = connection.execute(
                        "SELECT storage_path, sha256 FROM creation_objects WHERE id = ?", (item["id"],)
                    ).fetchone()
                    self.assertEqual(row[0], item["id"][:2] + "/" + item["id"])
                    self.assertFalse(os.path.isabs(row[0]))
                    self.assertEqual(len(row[1]), 64)
                finally:
                    connection.close()
        self.assertEqual(self.store.stats(1), {"creations": 0, "objects": 6, "bytes": expected_bytes})
        self.assertEqual(self.store.stats(2), {"creations": 0, "objects": 0, "bytes": 0})

    def test_object_magic_empty_type_and_size_validation(self):
        self.assert_auth(400, self.store.put_object, 1, b"", "image/png")
        self.assert_auth(400, self.store.put_object, 1, b"not a png", "image/png")
        self.assert_auth(400, self.store.put_object, 1, PNG, "image/jpeg")
        self.assert_auth(400, self.store.put_object, 1, b"RIFF\x00\x00\x00\x00NOPE", "image/webp")
        self.assert_auth(400, self.store.put_object, 1, b"not-video-ftyp", "video/mp4")
        self.assert_auth(415, self.store.put_object, 1, PNG, "text/plain")
        self.assert_auth(415, self.store.put_object, 1, PNG, None)
        self.assert_auth(400, self.store.put_object, 1, bytearray(PNG), "image/png")
        oversized_image = PNG + b"0" * creations_store.MAX_IMAGE_BYTES
        self.assert_auth(413, self.store.put_object, 1, oversized_image, "image/png")
        # 用很小的临时阈值覆盖视频分支，避免构造 200MB 测试数据。
        with mock.patch("creations_store.MAX_VIDEO_BYTES", 32):
            self.assert_auth(413, self.store.put_object, 1, MP4 + b"0" * 32, "video/mp4")
            small_data = (MP4 + b"0" * 32)[:32]
            small = self.store.put_object(1, small_data, "video/mp4")
            self.assertEqual(small["size"], 32)
        self.assertEqual(self.store.stats(1)["objects"], 1)

    def test_object_permissions_references_and_deletion(self):
        own = self.store.put_object(1, PNG, "image/png")
        path = self.store.get_object(1, own["id"])["path"]
        self.assert_auth(404, self.store.get_object, 2, own["id"])
        self.assertFalse(self.store.delete_object(2, own["id"]))
        self.assertTrue(os.path.isfile(path))
        self.assert_auth(
            400, self.store.upsert_creation, 2,
            self.record("theft", image=own["url"]),
        )
        self.assert_auth(
            400, self.store.upsert_creation, 1,
            self.record("bad-url", image="/api/creation-objects/not-a-uuid"),
        )
        missing = "0" * 32
        self.assert_auth(
            400, self.store.upsert_creation, 1,
            self.record("missing", image="/api/creation-objects/" + missing),
        )
        saved = self.store.upsert_creation(
            1, self.record("uses-object", nested=[{"image": own["url"]}], asset="assets/ok.png")
        )
        self.assertEqual(saved["nested"][0]["image"], own["url"])
        self.assert_auth(409, self.store.delete_object, 1, own["id"])
        self.assertTrue(os.path.isfile(path))
        self.assertTrue(self.store.delete_creation(1, "uses-object"))
        self.assertTrue(self.store.delete_object(1, own["id"]))
        self.assertFalse(os.path.exists(path))
        self.assertFalse(self.store.delete_object(1, own["id"]))
        self.assert_auth(404, self.store.get_object, 1, own["id"])
        for bad_id in (None, "", "../x", "A" * 32, "g" * 32, "0" * 33):
            self.assert_auth(400, self.store.get_object, 1, bad_id)
            self.assert_auth(400, self.store.delete_object, 1, bad_id)

    def test_object_put_cleans_file_after_database_failure(self):
        with mock.patch.object(self.store, "_insert_object", side_effect=sqlite3.Error("insert failed")):
            with self.assertRaises(sqlite3.Error):
                self.store.put_object(1, PNG, "image/png")
        self.assertEqual(self.store.stats(1)["objects"], 0)
        self.assertEqual(self.object_files(), [])

    def test_object_put_cleans_temporary_file_after_file_failure(self):
        with mock.patch("creations_store.os.replace", side_effect=OSError("disk failed")):
            with self.assertRaises(OSError):
                self.store.put_object(1, PNG, "image/png")
        self.assertEqual(self.store.stats(1)["objects"], 0)
        self.assertEqual(self.object_files(), [])

    def test_object_delete_file_failure_keeps_database_row(self):
        item = self.store.put_object(1, PNG, "image/png")
        with mock.patch("creations_store.os.replace", side_effect=OSError("disk failed")):
            with self.assertRaises(OSError):
                self.store.delete_object(1, item["id"])
        self.assertEqual(self.store.stats(1)["objects"], 1)
        self.assertEqual(self.store.get_object(1, item["id"])["size"], len(PNG))

    def test_user_id_validation_and_cascade(self):
        for bad_user in (None, 0, -1, True, "1", 1.0):
            self.assert_auth(400, self.store.list_creations, bad_user)
            self.assert_auth(400, self.store.stats, bad_user)
        self.store.upsert_creation(1, self.record())
        self.store.add_history(1, "maodan")
        connection = sqlite3.connect(self.db_path)
        try:
            connection.execute("PRAGMA foreign_keys = ON")
            connection.execute("DELETE FROM users WHERE id = 1")
            connection.commit()
            self.assertEqual(connection.execute("SELECT COUNT(*) FROM creations").fetchone()[0], 0)
            self.assertEqual(connection.execute("SELECT COUNT(*) FROM creation_history").fetchone()[0], 0)
        finally:
            connection.close()
        self.assert_auth(404, self.store.list_creations, 1)

    def test_threaded_writes_use_independent_connections(self):
        def save(index):
            return self.store.upsert_creation(1, self.record("thread-%d" % index))

        with concurrent.futures.ThreadPoolExecutor(max_workers=6) as executor:
            results = list(executor.map(save, range(18)))
        self.assertEqual(len(results), 18)
        self.assertEqual(self.store.stats(1)["creations"], 18)
        self.assertEqual(len(self.store.list_creations(1)), 18)


if __name__ == "__main__":
    unittest.main()
