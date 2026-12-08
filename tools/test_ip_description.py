# -*- coding: utf-8 -*-
"""随机 IP 描述与固定生图排除项的离线测试，不请求真实上游。"""

import io
import json
import threading
import unittest
import urllib.error
from concurrent.futures import ThreadPoolExecutor
import urllib.request
from unittest import mock

import ip_description
import server


IDEA = "一颗水滴形的小笋团，豆绿身体配浅粉短靴，戴着不对称针织帽，鼓起脸颊踮脚举起落叶，头顶翘着一根弯曲嫩芽"
OTHER_IDEA = "一只圆角方块形的小石头精灵，香芋紫身体配奶白肚皮，斜挎迷你帆布包，半眯眼竖起大拇指，眼睛高光一圆一方"
THIRD_IDEA = "一朵低矮的云朵状小蒲公英，蜜桃粉脸颊配开心果绿叶片，戴单边圆框眼镜，抱着迷你抱枕慢慢后仰，尾巴像一颗小逗号"


class FakeChat:
    def __init__(self, outputs):
        self.outputs = list(outputs)
        self.calls = []

    def __call__(self, payload):
        self.calls.append(payload)
        output = self.outputs.pop(0)
        if isinstance(output, Exception):
            raise output
        return {
            "model": ip_description.DEFAULT_MODEL,
            "request_id": "offline-request",
            "choices": [{"message": {"role": "assistant", "content": output}}],
        }


class ConcurrentChat:
    def __init__(self):
        self.barrier = threading.Barrier(2)
        self.lock = threading.Lock()
        self.calls = 0

    def __call__(self, payload):
        with self.lock:
            self.calls += 1
            call = self.calls
        if call <= 2:
            self.barrier.wait(timeout=3)
        idea = IDEA if call <= 2 else OTHER_IDEA
        return {"choices": [{"message": {"content": idea}}]}


def options():
    return {
        "theme": "工作职场",
        "styles": ["手绘", "Q版"],
        "personalities": ["慵懒", "呆萌"],
        "entity": "植物",
        "previousPrompts": [],
    }


class DescriptionGeneratorTests(unittest.TestCase):
    def test_required_parameters_and_browser_key(self):
        for key, code in (("theme", "missing_theme"), ("styles", "missing_style"), ("personalities", "missing_personality")):
            payload = options()
            payload[key] = "" if key == "theme" else []
            with self.assertRaises(ip_description.DescriptionError) as caught:
                ip_description.normalize_payload(payload)
            self.assertEqual(caught.exception.status, 400)
            self.assertEqual(caught.exception.code, code)

        payload = options()
        payload["apiKey"] = "must-not-be-accepted"
        with self.assertRaises(ip_description.DescriptionError) as caught:
            ip_description.normalize_payload(payload)
        self.assertEqual(caught.exception.code, "browser_key_forbidden")

    def test_model_receives_selection_and_random_design_seed(self):
        chat = FakeChat([IDEA])
        generator = ip_description.DescriptionGenerator(chat)
        result = generator.generate(options())
        prompt = result["prompt"]

        self.assertTrue(prompt.startswith("全新原创植物角色，贴合工作职场主题，手绘、Q版风格，慵懒、呆萌性格；"))
        self.assertTrue(prompt.endswith("；" + ip_description.BASE_STYLE + "。"))
        self.assertLessEqual(len(prompt), ip_description.MAX_DESCRIPTION)
        self.assertNotIn("画面排除", prompt)
        self.assertEqual(result["model"], "deepseek-v4.1-flash")

        request = chat.calls[0]
        self.assertEqual(request["model"], "deepseek-v4.1-flash")
        self.assertGreaterEqual(request["temperature"], 1.0)
        self.assertEqual(request["thinking"], {"type": "disabled"})
        user_data = json.loads(request["messages"][1]["content"])
        self.assertEqual(user_data["用户已选"]["主题"], "工作职场")
        self.assertEqual(user_data["用户已选"]["风格"], ["手绘", "Q版"])
        self.assertEqual(user_data["用户已选"]["性格"], ["慵懒", "呆萌"])
        self.assertEqual(set(user_data["本次随机设计签（必须使用）"]), {
            "表情", "小动作", "配饰", "小细节", "轮廓", "配色", "随机令牌（禁止输出）",
        })

    def test_personality_constrains_expression_and_action_seed(self):
        payload = options()
        payload["personalities"] = ["高冷"]
        chat = FakeChat([IDEA])
        generator = ip_description.DescriptionGenerator(chat)
        generator.generate(payload)
        user_data = json.loads(chat.calls[0]["messages"][1]["content"])
        seed = user_data["本次随机设计签（必须使用）"]
        profile = ip_description.PERSONALITY_DESIGN_PROFILES["reserved"]
        self.assertIn(seed["表情"], profile["expression"])
        self.assertIn(seed["小动作"], profile["action"])

    def test_cleans_code_fence_and_prompt_prefix(self):
        cleaned = ip_description.clean_model_idea("```text\n正向提示词：" + IDEA + "\n```")
        self.assertEqual(cleaned, IDEA)
        self.assertEqual(ip_description.clean_model_idea("角色设计：" + IDEA), IDEA)

    def test_rejects_explanation_negative_prompt_and_copyrighted_names(self):
        bad_outputs = (
            "以下是为你设计的角色：" + IDEA,
            IDEA + "，不要出现文字",
            IDEA + "，请勿添加文字",
            "一只戴红帽子的皮卡丘，正在挥手",
            "一只小猪佩奇，正在挥手",
            "名叫团团的原创角色",
        )
        for output in bad_outputs:
            with self.subTest(output=output):
                with self.assertRaises(ip_description.DescriptionError):
                    ip_description.clean_model_idea(output)

        with self.assertRaises(ip_description.DescriptionError) as caught:
            ip_description.clean_model_idea("一只叫团团的小猫，豆绿身体配浅粉短靴，戴着针织帽")
        self.assertEqual(caught.exception.code, "named_character_output")

        chat = FakeChat(["一只皮卡丘在挥手", OTHER_IDEA])
        generator = ip_description.DescriptionGenerator(chat)
        result = generator.generate(options())
        self.assertIn(OTHER_IDEA, result["prompt"])
        self.assertEqual(len(chat.calls), 2)

    def test_copyrighted_custom_selection_is_rejected_before_model_call(self):
        chat = FakeChat([IDEA])
        generator = ip_description.DescriptionGenerator(chat)
        payload = options()
        payload["theme"] = "皮卡丘主题"
        with self.assertRaises(ip_description.DescriptionError) as caught:
            generator.generate(payload)
        self.assertEqual(caught.exception.code, "copyrighted_input")
        self.assertEqual(chat.calls, [])

    def test_duplicate_result_retries_and_success_enters_history(self):
        chat = FakeChat([IDEA, IDEA, OTHER_IDEA, THIRD_IDEA])
        generator = ip_description.DescriptionGenerator(chat)
        seeded = generator.generate(options())
        self.assertIn(IDEA, seeded["prompt"])

        first = generator.generate(options())
        self.assertIn(OTHER_IDEA, first["prompt"])
        self.assertEqual(len(chat.calls), 3)

        second = generator.generate(options())
        self.assertIn(THIRD_IDEA, second["prompt"])
        self.assertNotEqual(first["prompt"], second["prompt"])
        second_request_data = json.loads(chat.calls[-1]["messages"][1]["content"])
        self.assertIn(first["prompt"], second_request_data["近期结果（仅用于避重）"])

    def test_concurrent_identical_results_cannot_both_enter_history(self):
        chat = ConcurrentChat()
        generator = ip_description.DescriptionGenerator(chat)
        with ThreadPoolExecutor(max_workers=2) as executor:
            results = list(executor.map(lambda _: generator.generate(options()), range(2)))
        self.assertEqual(len(results), 2)
        self.assertNotEqual(results[0]["prompt"], results[1]["prompt"])
        self.assertEqual(len(generator.history), 2)
        self.assertEqual(chat.calls, 3)

    def test_client_previous_prompt_prevents_exact_repeat_after_restart(self):
        previous = ip_description.compose_prompt(ip_description.normalize_payload(options()), IDEA)
        payload = options()
        payload["previousPrompts"] = [previous]
        chat = FakeChat([IDEA, OTHER_IDEA])
        generator = ip_description.DescriptionGenerator(chat)
        result = generator.generate(payload)
        self.assertIn(OTHER_IDEA, result["prompt"])
        self.assertEqual(len(chat.calls), 2)

    def test_long_model_idea_is_safely_bounded(self):
        prompt = ip_description.compose_prompt(ip_description.normalize_payload(options()), "很长的细节，" * 50)
        self.assertLessEqual(len(prompt), ip_description.MAX_DESCRIPTION)
        self.assertTrue(prompt.endswith(ip_description.BASE_STYLE + "。"))

    def test_fixed_negative_prompt_is_appended_only_for_image_stage(self):
        combined = ip_description.append_fixed_negative_prompt("原创角色，纯白背景。")
        self.assertTrue(combined.startswith("原创角色，纯白背景。画面排除："))
        self.assertIn("现成表情包角色", combined)
        self.assertLessEqual(len(combined), 600)
        accepted_length = 600 - len(ip_description.FIXED_IMAGE_NEGATIVE_PROMPT) - 1
        frontend_max = ip_description.append_fixed_negative_prompt("长" * accepted_length)
        self.assertLessEqual(len(frontend_max), 600)
        with self.assertRaises(ip_description.DescriptionError) as caught:
            ip_description.append_fixed_negative_prompt("长" * (accepted_length + 1))
        self.assertEqual(caught.exception.code, "ip_prompt_too_long")


class DescriptionHttpTests(unittest.TestCase):
    def setUp(self):
        def fake_env(name, default=""):
            values = {
                "VIDEO_PROVIDER": "fal",
                "IMAGE_PROVIDER": "tokenhub",
                "FAL_KEY": "",
                "TOKENHUB_TEXT_API_KEY": "unit-test-text-secret",
                "TOKENHUB_IMAGE_API_KEY": "unit-test-image-secret",
                "DOUBAO_API_KEY": "",
            }
            return values.get(name, default)

        with mock.patch.object(server, "env", side_effect=fake_env):
            self.httpd = server.MojiServer(("127.0.0.1", 0), server.Handler, video_api=True)
        self.chat = FakeChat([IDEA])
        self.httpd.description_generator = ip_description.DescriptionGenerator(self.chat)
        self.thread = threading.Thread(target=self.httpd.serve_forever, daemon=True)
        self.thread.start()
        self.base = "http://127.0.0.1:%d" % self.httpd.server_address[1]

    def tearDown(self):
        self.httpd.shutdown()
        self.httpd.server_close()
        self.thread.join(timeout=3)

    def post(self, path, payload, origin=None):
        headers = {"Content-Type": "application/json"}
        if origin:
            headers["Origin"] = origin
        request = urllib.request.Request(
            self.base + path,
            data=json.dumps(payload).encode("utf-8"),
            headers=headers,
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=3) as response:
                return response.status, json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            return exc.code, json.loads(exc.read().decode("utf-8"))

    def test_description_config_identifies_current_service_without_secret(self):
        with urllib.request.urlopen(self.base + "/api/ip-description/config", timeout=3) as response:
            data = json.loads(response.read().decode("utf-8"))
        self.assertTrue(data["ok"])
        self.assertTrue(data["enabled"])
        self.assertEqual(data["model"], "deepseek-v4.1-flash")
        self.assertEqual(data["limits"]["maxDescription"], 260)
        self.assertNotIn("unit-test-text-secret", json.dumps(data))

    def test_random_description_http_flow(self):
        status, data = self.post("/api/ip-description/random", options())
        self.assertEqual(status, 200)
        self.assertTrue(data["ok"])
        self.assertIn(IDEA, data["prompt"])
        self.assertNotIn("negativePrompt", data)
        self.assertNotIn("unit-test-text-secret", json.dumps(data, ensure_ascii=False))
        self.assertEqual(len(self.chat.calls), 1)

    def test_invalid_request_does_not_call_model(self):
        payload = options()
        payload["styles"] = []
        status, data = self.post("/api/ip-description/random", payload)
        self.assertEqual(status, 400)
        self.assertEqual(data["error"]["code"], "missing_style")
        self.assertEqual(self.chat.calls, [])

    def test_cross_origin_and_missing_key_are_rejected(self):
        status, data = self.post("/api/ip-description/random", options(), origin="https://evil.example")
        self.assertEqual(status, 403)
        self.assertEqual(data["error"]["code"], "cross_origin_forbidden")

        self.httpd.text_enabled = False
        status, data = self.post("/api/ip-description/random", options())
        self.assertEqual(status, 503)
        self.assertEqual(data["error"]["code"], "missing_key")
        self.assertEqual(self.chat.calls, [])

    def test_ip_image_rejects_edited_copyright_name_and_transparent_conflict(self):
        self.httpd.create_image = mock.Mock()
        status, data = self.post("/api/image/generate", {
            "prompt": "一只小猪佩奇，纯白背景",
            "purpose": "ip-character",
            "transparent": False,
        })
        self.assertEqual(status, 400)
        self.assertEqual(data["error"]["code"], "copyrighted_input")

        status, data = self.post("/api/image/generate", {
            "prompt": "原创角色，纯白背景",
            "purpose": "ip-character",
            "transparent": True,
        })
        self.assertEqual(status, 400)
        self.assertEqual(data["error"]["code"], "ip_background_conflict")
        self.httpd.create_image.assert_not_called()

    def test_text_chat_uses_text_key_and_openai_compatible_endpoint(self):
        self.httpd._open = mock.Mock(return_value=io.BytesIO(b'{"choices": []}'))
        self.httpd.create_chat_completion({"model": self.httpd.text_model, "messages": []})
        request = self.httpd._open.call_args.args[0]
        self.assertEqual(request.full_url, server.DEFAULTS["TOKENHUB_BASE_URL"] + "/v1/chat/completions")
        self.assertEqual(request.headers["Authorization"], "Bearer unit-test-text-secret")

    def test_ip_image_prompt_gets_server_side_fixed_exclusions(self):
        self.httpd.create_image = mock.Mock(return_value={
            "model": self.httpd.image_model,
            "data": [{"url": "https://bucket.cos.ap-guangzhou.myqcloud.com/test/image.png", "output_format": "png"}],
        })
        status, data = self.post("/api/image/generate", {
            "prompt": "原创角色，粗轮廓，平涂，纯白背景",
            "purpose": "ip-character",
            "size": "1K",
            "transparent": False,
            "references": [],
        })
        self.assertEqual(status, 200)
        self.assertTrue(data["ok"])
        upstream = self.httpd.create_image.call_args.args[0]
        self.assertIn("画面排除：", upstream["prompt"])
        self.assertIn("现成表情包角色", upstream["prompt"])
        self.assertLessEqual(len(upstream["prompt"]), 600)
        self.assertNotIn("negative_prompt", upstream)

        cutout_prompt = "保留参考图中的原创角色，输出透明 PNG 贴纸"
        status, _ = self.post("/api/image/generate", {
            "prompt": cutout_prompt,
            "purpose": "ip-cutout",
            "size": "1K",
            "transparent": True,
            "references": [],
        })
        self.assertEqual(status, 200)
        cutout_upstream = self.httpd.create_image.call_args.args[0]
        self.assertEqual(cutout_upstream["prompt"], cutout_prompt)
        self.assertNotIn("画面排除", cutout_upstream["prompt"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
