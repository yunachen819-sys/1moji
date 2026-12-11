# -*- coding: utf-8 -*-
"""fal 视频代理离线测试：所有上游响应均为模拟，不产生生成费用。"""

import base64
import io
import json
import threading
import unittest
import urllib.error
import urllib.parse
import urllib.request
from unittest import mock

import server


REQUEST_ID = "12345678-abcd-4ef0-9abc-1234567890ab"
TASK_ID = "fal-i2v:" + REQUEST_ID
VIDEO_URL = "https://v3b.fal.media/files/b/test/result.mp4"
IMAGE_URL = "https://v3b.fal.media/files/b/test/frame.png"
# 这里只验证 data URL 解码和 PNG 魔数，不需要真实图片解码器。
PNG_DATA_URL = "data:image/png;base64," + base64.b64encode(b"\x89PNG\r\n\x1a\noffline-test").decode("ascii")


def make_fal_server():
    srv = server.MojiServer.__new__(server.MojiServer)
    srv.tasks = {}
    srv.fal_api_key = "unit-test-secret"
    srv.fal_model = server.DEFAULTS["FAL_MODEL"]
    srv.fal_image_model = server.DEFAULTS["FAL_IMAGE_MODEL"]
    srv.timeout = 5
    srv.upload_timeout = 5
    srv.upload_cache = {}
    return srv


class FalHelperTests(unittest.TestCase):
    def test_decode_data_url_image(self):
        raw, content_type = server.decode_data_url_image(PNG_DATA_URL)
        self.assertEqual(content_type, "image/png")
        self.assertTrue(raw.startswith(b"\x89PNG"))
        with self.assertRaisesRegex(ValueError, "base64"):
            server.decode_data_url_image("data:image/png;base64,not-valid!")
        with self.assertRaisesRegex(ValueError, "格式不一致"):
            server.decode_data_url_image("data:image/jpeg;base64," + PNG_DATA_URL.split(",", 1)[1])
        with self.assertRaisesRegex(ValueError, "data URL"):
            server.decode_data_url_image("https://example.com/frame.png")

    def test_upload_uses_server_key_only_for_initiate(self):
        srv = make_fal_server()
        srv.fal_json = mock.Mock(return_value={
            "upload_url": "https://upload.example.test/signed-frame",
            "file_url": IMAGE_URL,
        })
        srv._open = mock.Mock(return_value=io.BytesIO(b""))
        result = srv.fal_upload_image(b"image-bytes", "image/png")
        self.assertEqual(result, IMAGE_URL)
        request = srv._open.call_args.args[0]
        self.assertEqual(request.method, "PUT")
        self.assertEqual(request.data, b"image-bytes")
        self.assertEqual(request.headers["Content-type"], "image/png")
        self.assertNotIn("Authorization", request.headers)
        self.assertEqual(srv._open.call_args.args[1], 5)

    def test_upload_cache_and_network_retry(self):
        srv = make_fal_server()
        srv.fal_upload_image = mock.Mock(side_effect=[
            urllib.error.URLError("The write operation timed out"),
            IMAGE_URL,
        ])
        with mock.patch.object(server.time, "sleep", return_value=None) as sleep_mock:
            first = srv.fal_upload_image_cached(b"same-frame", "image/png")
            second = srv.fal_upload_image_cached(b"same-frame", "image/png")
        self.assertEqual(first, IMAGE_URL)
        self.assertEqual(second, IMAGE_URL)
        self.assertEqual(srv.fal_upload_image.call_count, 2)
        sleep_mock.assert_called_once_with(1)

    def test_upload_auth_failure_is_not_retried(self):
        srv = make_fal_server()
        error = urllib.error.HTTPError(
            "https://rest.fal.ai/storage/upload/initiate",
            401,
            "Unauthorized",
            {},
            io.BytesIO(b"{}"),
        )
        srv.fal_upload_image = mock.Mock(side_effect=error)
        with self.assertRaises(urllib.error.HTTPError):
            srv.fal_upload_image_cached(b"frame", "image/png")
        self.assertEqual(srv.fal_upload_image.call_count, 1)

    def test_completed_status_fetches_video_result(self):
        srv = make_fal_server()
        status_url = server.FAL_QUEUE_BASE + "/minimax/h3-max-turbo/requests/" + REQUEST_ID + "/status"
        response_url = server.FAL_QUEUE_BASE + "/minimax/h3-max-turbo/requests/" + REQUEST_ID
        srv.tasks[TASK_ID] = {
            "model": srv.fal_image_model,
            "duration": 2,
            "resolution": "480P",
            "ratio": "1:1",
            "status_url": status_url,
            "response_url": response_url,
        }
        srv.fal_json = mock.Mock(side_effect=[
            {"status": "COMPLETED", "request_id": REQUEST_ID, "response_url": response_url, "metrics": {"inference_time": 5.2}},
            {"video": {"url": VIDEO_URL}, "timings": {"inference": 4.8}},
        ])
        data = srv.get_fal_task(TASK_ID)
        task = data["task"]
        self.assertEqual(task["status"], "succeeded")
        self.assertEqual(task["content"]["url"], VIDEO_URL)
        self.assertEqual(task["duration"], 2)
        self.assertEqual(task["model"], srv.fal_image_model)
        self.assertEqual(srv.tasks[TASK_ID]["url"], VIDEO_URL)
        self.assertEqual(srv.fal_json.call_args_list[0].args[1], status_url)
        self.assertEqual(srv.fal_json.call_args_list[1].args[1], response_url)

    def test_queue_and_failure_mapping(self):
        srv = make_fal_server()
        srv.tasks[TASK_ID] = {"model": srv.fal_image_model}
        srv.fal_json = mock.Mock(return_value={"status": "IN_QUEUE", "request_id": REQUEST_ID, "queue_position": 3})
        task = srv.get_fal_task(TASK_ID)["task"]
        self.assertEqual(task["status"], "queued")
        self.assertEqual(task["queuePosition"], 3)

        srv.fal_json = mock.Mock(return_value={
            "status": "COMPLETED",
            "request_id": REQUEST_ID,
            "error": "simulated model failure",
        })
        task = srv.get_fal_task(TASK_ID)["task"]
        self.assertEqual(task["status"], "failed")
        self.assertEqual(task["error"], "simulated model failure")

    def test_media_host_allowlist(self):
        self.assertTrue(server.REMOTE_URL_HOST.match("v3b.fal.media"))
        self.assertTrue(server.REMOTE_URL_HOST.match("bucket.cos.ap-guangzhou.myqcloud.com"))
        self.assertFalse(server.REMOTE_URL_HOST.match("fal.media.evil.example"))
        self.assertFalse(server.REMOTE_URL_HOST.match("127.0.0.1"))


class FluxImageTests(unittest.TestCase):
    def make_server(self):
        srv = make_fal_server()
        srv.image_provider = "fal"
        srv.image_model = server.DEFAULTS["FAL_FLUX_EDIT_MODEL"]
        srv.image_timeout = 5
        srv.flux_base_url = None
        srv.fal_upload_image = mock.Mock(return_value=IMAGE_URL)
        srv.create_fal_task = mock.Mock(return_value={
            "request_id": REQUEST_ID,
            "status_url": server.FAL_QUEUE_BASE + "/fal-ai/flux-2-pro/requests/" + REQUEST_ID + "/status",
            "response_url": server.FAL_QUEUE_BASE + "/fal-ai/flux-2-pro/requests/" + REQUEST_ID,
        })
        srv.fal_wait_result = mock.Mock(return_value=(
            {"images": [{"url": IMAGE_URL, "width": 1024, "height": 1024}], "seed": 12345},
            REQUEST_ID,
            {"metrics": {"inference_time": 4.2}},
        ))
        return srv

    def test_flux_edit_uses_image_urls_and_images_result(self):
        srv = self.make_server()
        data = srv.create_image({
            "prompt": "保留角色并换成透明背景",
            "images": [PNG_DATA_URL],
            "background": "transparent",
            "output_format": "png",
        })
        model, body = srv.create_fal_task.call_args.args
        self.assertEqual(model, "fal-ai/flux-2-pro/edit")
        self.assertEqual(body["image_urls"], [IMAGE_URL])
        self.assertNotIn("image_url", body)
        self.assertEqual(body["image_size"], "auto")
        self.assertEqual(body["safety_tolerance"], "2")
        self.assertTrue(body["enable_safety_checker"])
        self.assertEqual(body["output_format"], "png")
        self.assertFalse(body["sync_mode"])
        self.assertIn("transparent alpha-channel", body["prompt"])
        self.assertEqual(data["data"][0]["url"], IMAGE_URL)
        self.assertEqual(data["data"][0]["size"], "1024x1024")
        self.assertEqual(data["request_id"], REQUEST_ID)
        self.assertEqual(data["seed"], 12345)

    def test_fast_candidate_uses_text_model_without_reference_upload(self):
        srv = self.make_server()
        srv.candidate_image_model = server.DEFAULTS["FAL_CANDIDATE_MODEL"]
        data = srv.create_image({"prompt": "一个原创角色", "images": [], "candidateBatch": True}, fast_candidate=True)
        model, body = srv.create_fal_task.call_args.args
        self.assertEqual(model, server.DEFAULTS["FAL_CANDIDATE_MODEL"])
        self.assertEqual(body["image_size"], "square_hd")
        self.assertEqual(body["num_images"], 3)
        self.assertNotIn("image_urls", body)
        self.assertEqual(srv.fal_upload_image.call_count, 0)
        self.assertEqual(data["model"], server.DEFAULTS["FAL_CANDIDATE_MODEL"])

    def test_fast_candidate_falls_back_without_reference_upload(self):
        srv = self.make_server()
        srv.candidate_image_model = "primary-model"
        srv.candidate_fallback_model = "fallback-model"
        srv.fal_wait_result = mock.Mock(side_effect=[
            RuntimeError("primary failed"),
            ({"images": [{"url": IMAGE_URL, "width": 512, "height": 512}]}, REQUEST_ID, {}),
        ])
        data = srv.create_image({"prompt": "一个原创角色", "images": []}, fast_candidate=True)
        self.assertEqual([call.args[0] for call in srv.create_fal_task.call_args_list], ["primary-model", "fallback-model"])
        self.assertEqual(data["model"], "fallback-model")

    def test_missing_reference_uses_cached_white_base(self):
        srv = self.make_server()
        srv.create_image({"prompt": "创建一个原创角色", "images": []})
        self.assertEqual(srv.fal_upload_image.call_count, 1)
        base_url = srv.flux_base_url
        self.assertEqual(base_url, IMAGE_URL)
        body = srv.create_fal_task.call_args.args[1]
        self.assertEqual(body["image_urls"], [IMAGE_URL])
        self.assertEqual(body["output_format"], "jpeg")
        srv.create_image({"prompt": "再创建一个原创角色", "images": []})
        self.assertEqual(srv.fal_upload_image.call_count, 1, "白底只需要上传一次")

    def test_fal_wait_result_success_and_failure(self):
        srv = self.make_server()
        status_url = server.FAL_QUEUE_BASE + "/fal-ai/flux-2-pro/requests/" + REQUEST_ID + "/status"
        response_url = server.FAL_QUEUE_BASE + "/fal-ai/flux-2-pro/requests/" + REQUEST_ID
        srv.fal_json = mock.Mock(side_effect=[
            {"status": "IN_QUEUE", "request_id": REQUEST_ID},
            {"status": "COMPLETED", "request_id": REQUEST_ID, "response_url": response_url},
            {"images": [{"url": IMAGE_URL}], "seed": 7},
        ])
        with mock.patch.object(server.time, "sleep", return_value=None) as sleep_mock:
            result, request_id, _ = server.MojiServer.fal_wait_result(
                srv,
                "fal-ai/flux-2-pro/edit",
                {"request_id": REQUEST_ID, "status_url": status_url, "response_url": response_url},
            )
        self.assertEqual(request_id, REQUEST_ID)
        self.assertEqual(result["images"][0]["url"], IMAGE_URL)
        sleep_mock.assert_called_once_with(1)

        srv.fal_json = mock.Mock(return_value={
            "status": "COMPLETED",
            "request_id": REQUEST_ID,
            "error": "simulated image failure",
        })
        with self.assertRaisesRegex(urllib.error.URLError, "simulated image failure"):
            server.MojiServer.fal_wait_result(srv, "fal-ai/flux-2-pro/edit", {"request_id": REQUEST_ID})


class FalHttpFlowTests(unittest.TestCase):
    def setUp(self):
        def fake_env(name, default=""):
            values = {
                "VIDEO_PROVIDER": "fal",
                "FAL_KEY": "unit-test-fal-secret",
                "DOUBAO_API_KEY": "",
            }
            return values.get(name, default)

        with mock.patch.object(server, "env", side_effect=fake_env):
            self.httpd = server.MojiServer(("127.0.0.1", 0), server.Handler, video_api=True)
        self.httpd.fal_upload_image = mock.Mock(return_value=IMAGE_URL)
        self.httpd.create_fal_task = mock.Mock(return_value={
            "request_id": REQUEST_ID,
            "status_url": server.FAL_QUEUE_BASE + "/minimax/h3-max-turbo/requests/" + REQUEST_ID + "/status",
            "response_url": server.FAL_QUEUE_BASE + "/minimax/h3-max-turbo/requests/" + REQUEST_ID,
        })
        self.thread = threading.Thread(target=self.httpd.serve_forever, daemon=True)
        self.thread.start()
        self.base = "http://127.0.0.1:%d" % self.httpd.server_address[1]

    def tearDown(self):
        self.httpd.shutdown()
        self.httpd.server_close()
        self.thread.join(timeout=3)

    def post_generate(self, payload):
        request = urllib.request.Request(
            self.base + "/api/video/generate",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(request, timeout=3) as response:
            return response.status, json.loads(response.read().decode("utf-8"))

    def test_config_image_flow_and_task_polling(self):
        with urllib.request.urlopen(self.base + "/api/video/config", timeout=3) as response:
            config = json.loads(response.read().decode("utf-8"))
        self.assertTrue(config["enabled"])
        self.assertEqual(config["provider"], "fal")
        self.assertEqual(config["limits"]["duration"], [2, 15])
        self.assertNotIn("unit-test-fal-secret", json.dumps(config))

        status, created = self.post_generate({
            "prompt": "微笑并向镜头挥手",
            "firstFrame": PNG_DATA_URL,
            "duration": 2,
            "resolution": "480P",
            "ratio": "1:1",
        })
        self.assertEqual(status, 200)
        self.assertEqual(created["taskId"], TASK_ID)
        self.assertEqual(created["provider"], "fal")
        self.assertEqual(created["model"], server.DEFAULTS["FAL_IMAGE_MODEL"])
        self.assertNotIn("unit-test-fal-secret", json.dumps(created))
        model, arguments = self.httpd.create_fal_task.call_args.args
        self.assertEqual(model, server.DEFAULTS["FAL_IMAGE_MODEL"])
        self.assertEqual(arguments["image_url"], IMAGE_URL)
        self.assertEqual(arguments["duration"], 2)
        self.assertEqual(arguments["resolution"], "480P")
        self.assertEqual(arguments["prompt_expansion_mode"], "balanced")
        self.assertNotIn("aspect_ratio", arguments)

        self.httpd.fal_json = mock.Mock(side_effect=[
            {"status": "IN_PROGRESS", "request_id": REQUEST_ID},
            {"status": "COMPLETED", "request_id": REQUEST_ID},
            {"video": {"url": VIDEO_URL}},
        ])
        task_path = self.base + "/api/video/tasks/" + urllib.parse.quote(TASK_ID, safe="")
        with urllib.request.urlopen(task_path, timeout=3) as response:
            running = json.loads(response.read().decode("utf-8"))
        self.assertEqual(running["task"]["status"], "running")
        with urllib.request.urlopen(task_path, timeout=3) as response:
            completed = json.loads(response.read().decode("utf-8"))
        self.assertEqual(completed["task"]["status"], "succeeded")
        self.assertEqual(completed["task"]["videoUrl"], VIDEO_URL)

    def test_image_config_defaults_to_flux_edit(self):
        with urllib.request.urlopen(self.base + "/api/image/config", timeout=3) as response:
            config = json.loads(response.read().decode("utf-8"))
        self.assertTrue(config["enabled"])
        self.assertEqual(config["provider"], "fal")
        self.assertEqual(config["model"], "fal-ai/flux-2-pro/edit")

    def test_tokenhub_image_upstream_is_independent_from_fal_video(self):
        """视频切到 fal 后，生图仍必须发往 TokenHub，回归 401 issuer 问题。"""
        self.assertEqual(self.httpd.base_url, server.FAL_QUEUE_BASE)
        self.assertEqual(self.httpd.tokenhub_base_url, server.DEFAULTS["TOKENHUB_BASE_URL"])
        self.httpd.image_provider = "tokenhub"
        self.httpd.image_api_key = "unit-test-image-key"
        self.httpd._open = mock.Mock(return_value=io.BytesIO(b'{"data": []}'))
        self.httpd.create_image({"model": "seedream-image-v5.0-pro", "prompt": "test"})
        request = self.httpd._open.call_args.args[0]
        self.assertEqual(
            request.full_url,
            server.DEFAULTS["TOKENHUB_BASE_URL"] + "/v1/wand/si-image/generation",
        )
        self.assertNotIn("queue.fal.run", request.full_url)
        self.assertEqual(request.headers["Authorization"], "Bearer unit-test-image-key")

    def test_text_flow_uses_text_model_and_aspect_ratio(self):
        _, created = self.post_generate({
            "prompt": "一只白色小猫追蝴蝶",
            "duration": 1,
            "resolution": "480P",
            "ratio": "16:9",
        })
        self.assertEqual(created["duration"], 2)
        self.assertEqual(created["taskId"], "fal-t2v:" + REQUEST_ID)
        model, arguments = self.httpd.create_fal_task.call_args.args
        self.assertEqual(model, server.DEFAULTS["FAL_MODEL"])
        self.assertEqual(arguments["aspect_ratio"], "16:9")
        self.assertNotIn("image_url", arguments)
        self.httpd.fal_upload_image.assert_not_called()

    def test_upload_timeout_retries_upload_only_and_never_submits(self):
        self.httpd.fal_upload_image = mock.Mock(
            side_effect=urllib.error.URLError("The write operation timed out")
        )
        request = urllib.request.Request(
            self.base + "/api/video/generate",
            data=json.dumps({"prompt": "test", "firstFrame": PNG_DATA_URL, "duration": 2}).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with mock.patch.object(server.time, "sleep", return_value=None):
            with self.assertRaises(urllib.error.HTTPError) as caught:
                urllib.request.urlopen(request, timeout=3)
        self.assertEqual(caught.exception.code, 502)
        payload = json.loads(caught.exception.read().decode("utf-8"))
        self.assertEqual(payload["error"]["code"], "frame_upload_failed")
        self.assertIn("没有创建视频任务", payload["error"]["message"])
        self.assertEqual(self.httpd.fal_upload_image.call_count, 2)
        self.httpd.create_fal_task.assert_not_called()

    def test_submit_network_failure_is_not_retried(self):
        self.httpd.create_fal_task = mock.Mock(
            side_effect=urllib.error.URLError("The write operation timed out")
        )
        with self.assertRaises(urllib.error.HTTPError) as caught:
            self.post_generate({"prompt": "test", "duration": 2})
        self.assertEqual(caught.exception.code, 502)
        payload = json.loads(caught.exception.read().decode("utf-8"))
        self.assertEqual(payload["error"]["code"], "video_submit_failed")
        self.assertIn("没有自动重复提交", payload["error"]["message"])
        self.assertEqual(self.httpd.create_fal_task.call_count, 1)

    def test_bad_frame_does_not_submit_paid_task(self):
        request = urllib.request.Request(
            self.base + "/api/video/generate",
            data=json.dumps({"prompt": "test", "firstFrame": "data:image/png;base64,bad!"}).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with self.assertRaises(urllib.error.HTTPError) as caught:
            urllib.request.urlopen(request, timeout=3)
        self.assertEqual(caught.exception.code, 400)
        payload = json.loads(caught.exception.read().decode("utf-8"))
        self.assertEqual(payload["error"]["code"], "bad_frame")
        self.httpd.create_fal_task.assert_not_called()


if __name__ == "__main__":
    unittest.main(verbosity=2)
