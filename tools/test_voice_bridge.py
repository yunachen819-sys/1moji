# -*- coding: utf-8 -*-
"""voice_bridge 离线测试：不会连接真实 Seeduplex / TokenHub。"""

import base64
import json
import threading
import unittest
import urllib.error
import urllib.parse
import urllib.request
from unittest import mock

import server
import voice_bridge


class FakeTransport:
    def __init__(self):
        self.sent = []
        self.closed = False

    def send_json(self, payload):
        self.sent.append(payload)

    def close(self):
        self.closed = True


class VoiceConfigTests(unittest.TestCase):
    def test_config_states_and_http_route(self):
        values = {
            "DOUBAO_API_KEY": "unit-test-secret",
            "DOUBAO_VOICE_MODEL": "1.2.6.1-test",
            "DOUBAO_VOICE_ID": "zh_female_vv_uranus_bigtts",
            "DOUBAO_VOICE_WS_URL": voice_bridge.DEFAULT_WS_URL,
        }

        def fake_env(name, default=""):
            return values.get(name, default)

        with mock.patch.object(server, "env", side_effect=fake_env):
            httpd = server.MojiServer(("127.0.0.1", 0), server.Handler, video_api=True)
        thread = threading.Thread(target=httpd.serve_forever, daemon=True)
        thread.start()
        try:
            base = "http://127.0.0.1:%d" % httpd.server_address[1]
            with urllib.request.urlopen(base + "/api/voice/config", timeout=3) as response:
                payload = json.loads(response.read().decode("utf-8"))
            self.assertTrue(payload["ok"])
            self.assertTrue(payload["enabled"])
            self.assertEqual(payload["reason"], "ok")
            self.assertEqual(payload["model"], "1.2.6.1-test")
            self.assertEqual(payload["voice"], "zh_female_vv_uranus_bigtts")
            self.assertEqual(payload["outputFormat"], "pcm_s16le")
            self.assertNotIn("unit-test-secret", json.dumps(payload))

            # 原有配置路由仍由同一 HTTP 服务正常响应。
            for path in ("/api/image/config", "/api/video/config"):
                with urllib.request.urlopen(base + path, timeout=3) as response:
                    self.assertTrue(json.loads(response.read().decode("utf-8"))["ok"])
        finally:
            httpd.shutdown()
            httpd.server_close()
            thread.join(timeout=3)

    def test_voice_post_rejects_cross_origin_before_payload(self):
        def fake_env(name, default=""):
            return "unit-test-secret" if name == "DOUBAO_API_KEY" else default

        with mock.patch.object(server, "env", side_effect=fake_env):
            httpd = server.MojiServer(("127.0.0.1", 0), server.Handler, video_api=True)
        thread = threading.Thread(target=httpd.serve_forever, daemon=True)
        thread.start()
        try:
            base = "http://127.0.0.1:%d" % httpd.server_address[1]
            body = json.dumps({"character": "invalid"}).encode("utf-8")

            def post(origin=None):
                headers = {"Content-Type": "application/json"}
                if origin is not None:
                    headers["Origin"] = origin
                request = urllib.request.Request(
                    base + "/api/voice/session", data=body, headers=headers, method="POST"
                )
                with self.assertRaises(urllib.error.HTTPError) as caught:
                    urllib.request.urlopen(request, timeout=3)
                payload = json.loads(caught.exception.read().decode("utf-8"))
                return caught.exception.code, payload

            status, payload = post("http://evil.example")
            self.assertEqual(status, 403)
            self.assertFalse(payload["ok"])
            self.assertEqual(payload["error"]["code"], "cross_origin_forbidden")

            # 无 Origin 的 curl，以及 Host 一致的本机页面仍进入原参数校验。
            for origin in (None, base):
                status, payload = post(origin)
                self.assertEqual(status, 400)
                self.assertEqual(payload["error"]["code"], "bad_character")
        finally:
            httpd.shutdown()
            httpd.server_close()
            thread.join(timeout=3)

    def test_disabled_and_missing_key(self):
        disabled = voice_bridge.VoiceManager(api_key="secret", enabled=False, cleanup_interval=3600)
        missing = voice_bridge.VoiceManager(api_key="", enabled=True, cleanup_interval=3600)
        try:
            self.assertEqual(disabled.config()["reason"], "disabled")
            self.assertFalse(disabled.config()["enabled"])
            self.assertEqual(missing.config()["reason"], "missing_key")
            self.assertFalse(missing.config()["enabled"])
            with self.assertRaises(voice_bridge.VoiceError) as caught:
                disabled.create("maodan")
            self.assertEqual(caught.exception.status, 403)
        finally:
            disabled.close()
            missing.close()


class GenerateMappingTests(unittest.TestCase):
    def test_chinese_mapping_custom_fallback_and_url(self):
        arguments = {
            "theme": "工作职场",
            "customTheme": "不应保留",
            "styles": ["手绘", "watercolor", "镭射风"],
            "personalities": ["奶凶", "不存在的性格"],
            "entity": "食物",
            "description": "圆滚滚的土豆" * 30,
        }
        params, studio_url = voice_bridge.generate_params_and_url(arguments)
        self.assertEqual(params["theme"], "work")
        self.assertEqual(params["customTheme"], "")
        self.assertEqual(params["styles"], ["hand", "watercolor"])
        self.assertEqual(params["customStyles"], ["镭射风"])
        self.assertEqual(params["personalities"], ["fierce", "soft"])
        self.assertEqual(params["entity"], "food")
        self.assertEqual(len(params["description"]), 180)

        parsed = urllib.parse.urlsplit(studio_url)
        query = urllib.parse.parse_qs(parsed.query, keep_blank_values=True)
        self.assertEqual(parsed.path, "studio.html")
        self.assertEqual(query["chat"], ["1"])
        self.assertEqual(query["autogenerate"], ["1"])
        self.assertEqual(query["theme"], ["work"])
        self.assertEqual(query["styles"], ["hand,watercolor"])
        self.assertEqual(query["customStyles"], ["镭射风"])
        self.assertEqual(query["personalities"], ["fierce,soft"])
        self.assertIn("styles=hand,watercolor", parsed.query)
        self.assertNotIn("http://", studio_url)
        self.assertNotIn("https://", studio_url)

    def test_defaults_unknown_theme_and_length(self):
        params, _ = voice_bridge.generate_params_and_url({})
        self.assertEqual(params, {
            "theme": "universal",
            "customTheme": "",
            "styles": ["hand"],
            "customStyles": [],
            "personalities": ["soft"],
            "entity": "",
            "description": "",
        })

        custom, custom_url = voice_bridge.generate_params_and_url({
            "theme": "一个很长很长的自定义主题名字",
            "customTheme": "超过十二个字以上的自定义主题名称",
            "styles": ["纸黏土"],
            "personalities": ["陌生性格"],
        })
        self.assertEqual(custom["theme"], "custom")
        self.assertEqual(len(custom["customTheme"]), 12)
        self.assertEqual(custom["styles"], [])
        self.assertEqual(custom["customStyles"], ["纸黏土"])
        self.assertEqual(custom["personalities"], ["soft"])
        self.assertEqual(custom["entity"], "")
        self.assertEqual(urllib.parse.parse_qs(urllib.parse.urlsplit(custom_url).query)["theme"], ["custom"])

    def test_style_personality_limits_and_unknown_entity(self):
        long_custom = "超过十二个字符的自定义风格名字"
        params, _ = voice_bridge.generate_params_and_url({
            "styles": ["hand", "q", "cute", long_custom, "pixel", "watercolor"],
            "personalities": ["soft", "cool", "lively", "optimist", "fierce", "gentle"],
            "entity": "无法识别的实体",
            "description": "一个完整描述",
        })
        self.assertEqual(params["styles"], ["hand", "q", "cute", "pixel"])
        self.assertEqual(params["customStyles"], [long_custom[:12]])
        self.assertEqual(len(params["styles"]) + len(params["customStyles"]), 5)
        self.assertEqual(params["personalities"], ["soft", "cool", "lively", "optimist", "fierce"])
        self.assertEqual(len(params["personalities"]), 5)
        self.assertEqual(params["entity"], "")

    def test_session_create_protocol_and_tool_schema(self):
        for character in ("maodan", "mamie", "potato"):
            event = voice_bridge.session_create_event(character, "1.2.6.1", "voice-id")
            session = event["session"]
            self.assertEqual(event["type"], "session.create")
            self.assertEqual(session["model"], "1.2.6.1")
            self.assertEqual(session["audio"]["input"]["format"], {"type": "pcm", "sample_rate": 16000})
            self.assertEqual(session["audio"]["output"]["format"], {"type": "pcm_s16le", "sample_rate": 24000})
            self.assertEqual(session["audio"]["output"]["voice"], "voice-id")
            self.assertEqual(session["tools"][0]["name"], "generate_ip")
            self.assertEqual(session["tools"][1]["name"], "confirm_ip")
            self.assertIn("绝不能调用工具", session["instructions"])


class FunctionCallTests(unittest.TestCase):
    def setUp(self):
        self.manager = voice_bridge.VoiceManager(
            api_key="unit-test-secret", enabled=True, cleanup_interval=3600,
        )
        self.transport = FakeTransport()
        self.session = voice_bridge.VoiceSession("local-session", "maodan", self.manager)
        self.session._transport = self.transport

    def tearDown(self):
        self.session.close(notify_upstream=False)
        self.manager.close()

    def test_function_call_waits_for_explicit_confirmation(self):
        self.session.handle_upstream_event({
            "type": "response.function_call_arguments.done",
            "items": [{
                "call_id": "call-1",
                "name": "generate_ip",
                "arguments": json.dumps({
                    "theme": "festival",
                    "styles": ["Q版", "q", "毛线质感"],
                    "personalities": ["软萌"],
                    "entity": "animal",
                    "description": "一只戴红围巾的圆润小猫",
                }, ensure_ascii=False),
            }],
        })
        self.assertEqual(len(self.transport.sent), 1)
        upstream = self.transport.sent[0]
        self.assertEqual(upstream["type"], "conversation.item.create")
        item = upstream["items"][0]
        self.assertEqual(item["call_id"], "call-1")
        self.assertEqual(item["role"], "tool")
        self.assertEqual(item["content"][0]["type"], "input_text")
        result = json.loads(item["content"][0]["text"])
        self.assertTrue(result["ok"])
        self.assertEqual(result["params"]["styles"], ["q"])
        self.assertEqual(result["params"]["customStyles"], ["毛线质感"])

        self.assertEqual(result["status"], "awaiting_confirmation")
        event = self.session.next_event(timeout=0.1)
        self.assertEqual(event["type"], "voice.confirmation")
        studio_url = self.session._pending_generation["studioUrl"]

        self.session.handle_upstream_event({
            "type": "conversation.item.input_audio_transcription.completed",
            "item_id": "confirm-1", "transcript": "开始生成",
        })
        self.assertEqual(self.session.next_event(timeout=0.1)["type"], "voice.transcript")
        event = self.session.next_event(timeout=0.1)
        self.assertEqual(event["type"], "voice.generate")
        self.assertEqual(event["params"], result["params"])
        self.assertEqual(event["studioUrl"], studio_url)
        self.assertIsNone(self.session.next_event(timeout=0.05))

        self.session.handle_upstream_event({
            "type": "response.function_call_arguments.done",
            "items": [{"call_id": "call-duplicate", "name": "generate_ip", "arguments": "{}"}],
        })
        duplicate_result = json.loads(self.transport.sent[-1]["items"][0]["content"][0]["text"])
        self.assertEqual(duplicate_result["status"], "already_generated")
        self.assertIsNone(self.session.next_event(timeout=0.05))

    def test_pause_or_partial_confirmation_does_not_generate(self):
        arguments = json.dumps({
            "description": "一只圆滚滚的小水獭", "styles": ["hand"], "personalities": ["soft"], "entity": "animal",
        }, ensure_ascii=False)
        self.session.handle_upstream_event({
            "type": "response.function_call_arguments.done",
            "items": [{"call_id": "pause-1", "name": "generate_ip", "arguments": arguments}],
        })
        self.assertEqual(self.session.next_event(timeout=0.1)["type"], "voice.confirmation")
        self.session._last_assistant_text = "先告诉我它喜欢什么颜色，好吗？"
        self.session.send_text("可以")
        self.assertIsNone(self.session.next_event(timeout=0.05))
        self.assertIsNotNone(self.session._pending_generation)
        self.session.send_text("开始生成")
        self.assertEqual(self.session.next_event(timeout=0.1)["type"], "voice.generate")

    def test_tool_call_keeps_user_literal_description(self):
        literal = "一只蓝色小水獭，戴红色帽子、绿色围巾，圆眼睛，短手短脚，手绘Q版，软萌治愈"
        self.session._recent_user_texts = [literal]
        self.session.handle_upstream_event({
            "type": "response.function_call_arguments.done",
            "items": [{
                "call_id": "literal-call", "name": "generate_ip",
                "arguments": json.dumps({
                    "description": "一只蓝色小水獭", "styles": ["hand"],
                    "personalities": ["soft"], "entity": "animal",
                }, ensure_ascii=False),
            }],
        })
        event = self.session.next_event(timeout=0.1)
        self.assertEqual(event["type"], "voice.confirmation")
        self.assertEqual(event["params"]["description"], literal)

    def test_confirmation_after_assistant_question_starts_generation(self):
        arguments = json.dumps({
            "description": "一只圆滚滚的小水獭", "styles": ["hand"], "personalities": ["soft"], "entity": "animal",
        }, ensure_ascii=False)
        self.session.handle_upstream_event({
            "type": "response.function_call_arguments.done",
            "items": [{"call_id": "confirm-auto", "name": "generate_ip", "arguments": arguments}],
        })
        self.assertEqual(self.session.next_event(timeout=0.1)["type"], "voice.confirmation")
        self.session.handle_upstream_event({
            "type": "response.output_text.done",
            "text": "设定整理好了，现在生成 3 个候选 IP 形象吗？",
        })
        self.assertEqual(self.session.next_event(timeout=0.1)["type"], "voice.text")
        self.session.send_text("可以")
        self.assertEqual(self.session.next_event(timeout=0.1)["type"], "voice.generate")

    def test_assistant_generation_promise_does_not_auto_generate(self):
        arguments = json.dumps({
            "description": "圆滚滚的黑白蓝相间小企鹅，爱摆烂",
            "styles": ["q", "hand"], "personalities": ["lazy"], "entity": "animal",
        }, ensure_ascii=False)
        self.session.handle_upstream_event({
            "type": "response.function_call_arguments.done",
            "items": [{"call_id": "promise-1", "name": "generate_ip", "arguments": arguments}],
        })
        self.assertEqual(self.session.next_event(timeout=0.1)["type"], "voice.confirmation")
        self.session.handle_upstream_event({
            "type": "response.output_text.done",
            "text": "好嘞，这就给你生成专属的摆烂小企鹅 IP 主形象啦～",
        })
        self.assertEqual(self.session.next_event(timeout=0.1)["type"], "voice.text")
        self.assertIsNone(self.session.next_event(timeout=0.05))

    def test_second_model_call_confirms_unchanged_parameters(self):
        arguments = json.dumps({"description": "一只蓝色小猫", "entity": "animal"}, ensure_ascii=False)
        for call_id in ("call-first", "call-second"):
            self.session.handle_upstream_event({
                "type": "response.function_call_arguments.done",
                "items": [{"call_id": call_id, "name": "generate_ip", "arguments": arguments}],
            })
            if call_id == "call-first":
                self.assertEqual(self.session.next_event(timeout=0.1)["type"], "voice.confirmation")
        self.assertEqual(self.session.next_event(timeout=0.1)["type"], "voice.confirmation")
        self.assertIsNone(self.session.next_event(timeout=0.05))
        self.assertIsNotNone(self.session._pending_generation)
        self.session.send_text("开始生成")
        event = self.session.next_event(timeout=0.1)
        self.assertEqual(event["type"], "voice.generate")
        self.assertIsNone(self.session._pending_generation)

    def test_ready_status_can_be_replayed_to_late_sse_client(self):
        self.assertIsNone(self.session.current_status_event())
        self.session.handle_upstream_event({"type": "session.created"})
        self.assertEqual(self.session.next_event(timeout=0.1), {
            "type": "voice.status", "status": "connected",
        })
        self.assertEqual(self.session.current_status_event(), {
            "type": "voice.status", "status": "connected",
        })

    def _prepare_ip_preview(self):
        args = json.dumps({
            "description": "一团皱皱的小纸团，手绘 Q 版",
            "styles": ["hand", "q"],
            "personalities": ["lazy"],
            "entity": "",
        }, ensure_ascii=False)
        self.session.handle_upstream_event({
            "type": "response.function_call_arguments.done",
            "items": [{"call_id": "preview-1", "name": "generate_ip", "arguments": args}],
        })
        self.assertEqual(self.session.next_event(timeout=0.1)["type"], "voice.confirmation")
        self.session.send_text("开始生成")
        event = self.session.next_event(timeout=0.1)
        self.assertEqual(event["type"], "voice.generate")
        self.assertFalse(self.session._ip_previewed)
        self.assertTrue(self.session.mark_ip_preview_ready())
        self.assertTrue(self.session._ip_previewed)

    def test_ip_preview_requires_second_confirmation_before_studio(self):
        self._prepare_ip_preview()
        self.session.send_text("这个可以")
        first = self.session.next_event(timeout=0.1)
        self.assertEqual(first["type"], "voice.final_confirmation")
        self.assertIsNone(self.session.next_event(timeout=0.05))

        self.session.send_text("确认")
        final = self.session.next_event(timeout=0.1)
        self.assertEqual(final["type"], "voice.finalize")
        self.assertIn("autogenerate=0", final["studioUrl"])
        self.assertNotIn("autogenerate=1", final["studioUrl"])
        self.assertTrue(self.session._finalized)

    def test_generic_summary_does_not_erase_requested_shark(self):
        self.session._pending_generation = {
            "params": {
                "theme": "roast", "customTheme": "", "styles": ["q"], "customStyles": [],
                "personalities": ["fierce"], "entity": "animal",
                "description": "一只灰蓝色的鲨鱼，奶凶",
            },
            "studioUrl": "studio.html",
            "needsRefresh": False,
        }
        self.session._last_assistant_text = "我整理好了：一个奶凶的灰蓝色角色。现在要生成吗？"
        self.session._align_pending_with_confirmation()
        self.assertIn("鲨鱼", self.session._pending_generation["params"]["description"])

    def test_naming_ip_does_not_invalidate_preview_or_generate(self):
        self._prepare_ip_preview()
        self.session.send_text("它叫小鲨鱼")
        self.assertIsNone(self.session.next_event(timeout=0.05))
        self.assertTrue(self.session._ip_previewed)
        self.assertFalse(self.session._revision_pending)
        self.session.send_text("确认就用这个")
        self.assertEqual(self.session.next_event(timeout=0.1)["type"], "voice.final_confirmation")

    def test_candidate_selection_does_not_invalidate_ip_preview(self):
        self._prepare_ip_preview()
        for text in ("第二个", "选第三个", "中间这个"):
            with self.subTest(text=text):
                self.session.send_text(text)
                self.assertIsNone(self.session.next_event(timeout=0.05))
                self.assertTrue(self.session._ip_previewed)
                self.assertFalse(self.session._revision_pending)
        self.session.send_text("确认就用这个")
        self.assertEqual(self.session.next_event(timeout=0.1)["type"], "voice.final_confirmation")
        self.session.send_text("确认")
        self.assertEqual(self.session.next_event(timeout=0.1)["type"], "voice.finalize")

    def test_duplicate_completed_transcript_does_not_count_as_second_confirmation(self):
        self._prepare_ip_preview()
        for _ in range(2):
            self.session.handle_upstream_event({
                "type": "conversation.item.input_audio_transcription.completed",
                "item_id": "same-turn", "transcript": "这个可以",
            })
        self.assertEqual(self.session.next_event(timeout=0.1)["type"], "voice.transcript")
        self.assertEqual(self.session.next_event(timeout=0.1)["type"], "voice.final_confirmation")
        self.assertIsNone(self.session.next_event(timeout=0.05))
        self.assertFalse(self.session._finalized)

    def test_preview_modification_confirms_then_regenerates_without_tool_call(self):
        self._prepare_ip_preview()
        self.session.send_text("我不太喜欢，希望脸再圆一点")
        revision = self.session.next_event(timeout=0.1)
        self.assertEqual(revision["type"], "voice.revision_confirmation")
        self.assertIn("脸再圆一点", revision["feedback"])
        self.assertFalse(self.session._ip_previewed)
        self.assertTrue(self.session._revision_pending)
        self.assertIsNone(self.session.next_event(timeout=0.05))

        self.session.send_text("可以")
        event = self.session.next_event(timeout=0.1)
        self.assertEqual(event["type"], "voice.generate")
        self.assertIn("脸再圆一点", event["params"]["description"])
        self.assertFalse(self.session._ip_previewed)
        self.assertFalse(self.session._revision_pending)
        self.assertTrue(self.session.mark_ip_preview_ready())
        self.assertTrue(self.session._ip_previewed)

    def test_natural_confirmation_variants_and_modification_guard(self):
        accepted = ("可以，开始吧", "好的，开始生成", "嗯，就这样吧", "对，生成吧", "可以了，生成吧")
        rejected = ("可以，改成红色", "先不要生成", "可以，但是等等", "换成蓝色", "可以，再想想")
        for text in accepted:
            with self.subTest(text=text):
                self.assertIs(voice_bridge._is_confirmation(text), True)
        for text in rejected:
            with self.subTest(text=text):
                self.assertIs(voice_bridge._is_confirmation(text), False)

    def test_long_description_with_generate_command_still_generates(self):
        self.session.send_text("我想要一只圆滚滚的奶油色小猫，手绘Q版，软萌治愈，用于打工人日常，可以直接生成")
        event = self.session.next_event(timeout=0.1)
        self.assertEqual(event["type"], "voice.generate")
        self.assertEqual(event["params"]["entity"], "animal")
        self.assertIn("奶油色小猫", event["params"]["description"])

    def test_explicit_generate_request_works_without_tool_call(self):
        self.session.send_text("我想要一只圆滚滚的橘猫，手绘Q版，有点懒，用于打工人日常")
        self.session.send_text("直接生成吧")
        event = self.session.next_event(timeout=0.1)
        self.assertEqual(event["type"], "voice.generate")
        self.assertEqual(event["params"]["entity"], "animal")
        self.assertEqual(event["params"]["theme"], "work")
        self.assertEqual(event["params"]["styles"], ["q", "hand"])
        self.assertEqual(event["params"]["personalities"], ["lazy"])

    def test_confirmation_after_assistant_question_works_without_tool_call(self):
        self.session.send_text("一只戴墨镜的番茄，像素风，奶凶，适合群聊斗图")
        self.session.handle_upstream_event({
            "type": "response.output_text.done", "text": "设定整理好了，现在要生成吗？",
        })
        self.assertEqual(self.session.next_event(timeout=0.1)["type"], "voice.text")
        self.session.send_text("可以")
        event = self.session.next_event(timeout=0.1)
        self.assertEqual(event["type"], "voice.generate")
        self.assertEqual(event["params"]["entity"], "food")
        self.assertEqual(event["params"]["styles"], ["pixel"])

    def test_confirmed_summary_overrides_stale_tool_parameters(self):
        stale_args = json.dumps({"description": "一只圆滚滚的小熊", "styles": ["cute"], "personalities": ["soft"], "entity": "animal"}, ensure_ascii=False)
        self.session.handle_upstream_event({
            "type": "response.function_call_arguments.done",
            "items": [{"call_id": "call-stale", "name": "generate_ip", "arguments": stale_args}],
        })
        self.assertEqual(self.session.next_event(timeout=0.1)["type"], "voice.confirmation")
        self.session.handle_upstream_event({
            "type": "response.output_text.done",
            "text": "我整理好了：一团皱皱的小纸团，手绘 Q 版，性格有点慵懒。现在要生成吗？",
        })
        self.assertEqual(self.session.next_event(timeout=0.1)["type"], "voice.text")
        pending = self.session._pending_generation["params"]
        self.assertIn("皱皱的小纸团", pending["description"])
        self.assertNotEqual(pending["description"], "一只圆滚滚的小熊")
        self.assertEqual(pending["styles"], ["q", "hand"])
        self.assertEqual(pending["personalities"], ["lazy"])
        self.session.send_text("可以")
        event = self.session.next_event(timeout=0.1)
        self.assertEqual(event["type"], "voice.generate")
        self.assertIn("皱皱的小纸团", event["params"]["description"])

    def test_confirmed_assistant_summary_drives_generation(self):
        self.session.send_text("随便帮我设计一个可爱的形象")
        self.session.handle_upstream_event({
            "type": "response.output_text.done",
            "text": "我整理好了：一团皱皱的小纸团，手绘 Q 版，性格有点慵懒。现在要生成吗？",
        })
        self.assertEqual(self.session.next_event(timeout=0.1)["type"], "voice.text")
        self.session.send_text("可以")
        event = self.session.next_event(timeout=0.1)
        self.assertEqual(event["type"], "voice.generate")
        self.assertIn("皱皱的小纸团", event["params"]["description"])
        self.assertNotIn("现在要生成吗", event["params"]["description"])
        self.assertEqual(event["params"]["styles"], ["q", "hand"])
        self.assertEqual(event["params"]["personalities"], ["lazy"])
        self.assertEqual(event["params"]["entity"], "")

    def test_modification_invalidates_pending_confirmation(self):
        arguments = json.dumps({"description": "一只蓝色小猫", "entity": "animal"}, ensure_ascii=False)
        self.session.handle_upstream_event({
            "type": "response.function_call_arguments.done",
            "items": [{"call_id": "call-prepare", "name": "generate_ip", "arguments": arguments}],
        })
        self.assertEqual(self.session.next_event(timeout=0.1)["type"], "voice.confirmation")

        self.session.handle_upstream_event({
            "type": "conversation.item.input_audio_transcription.completed",
            "item_id": "edit-1", "transcript": "改成红色",
        })
        self.assertEqual(self.session.next_event(timeout=0.1)["type"], "voice.transcript")
        self.assertIs(self.session._pending_generation["needsRefresh"], True)

        self.session.send_text("可以")
        self.assertIsNone(self.session.next_event(timeout=0.05))

        self.session.handle_upstream_event({
            "type": "response.function_call_arguments.done",
            "items": [{"call_id": "call-new", "name": "generate_ip", "arguments": arguments}],
        })
        self.assertEqual(self.session.next_event(timeout=0.1)["type"], "voice.confirmation")
        self.session.send_text("可以生成")
        event = self.session.next_event(timeout=0.1)
        self.assertEqual(event["type"], "voice.generate")

    def test_empty_description_returns_invalid_arguments_without_generate(self):
        self.session.handle_upstream_event({
            "type": "response.function_call_arguments.done",
            "items": [{
                "call_id": "call-empty",
                "name": "generate_ip",
                "arguments": json.dumps({"description": "   ", "entity": "animal"}),
            }],
        })
        self.assertEqual(len(self.transport.sent), 1)
        item = self.transport.sent[0]["items"][0]
        result = json.loads(item["content"][0]["text"])
        self.assertEqual(result, {"ok": False, "error": "invalid_arguments"})
        event = self.session.next_event(timeout=0.1)
        self.assertEqual(event["type"], "voice.error")
        self.assertIs(event["fatal"], False)
        self.assertIsNone(self.session.next_event(timeout=0.05))

    def test_asr_started_and_delta_prefer_text(self):
        for phase in ("started", "delta"):
            self.session.handle_upstream_event({
                "type": "conversation.item.input_audio_transcription." + phase,
                "text": "text 优先",
                "delta": "delta 次之",
                "transcript": "transcript 最后",
            })
            self.assertEqual(self.session.next_event(timeout=0.1), {
                "type": "voice.transcript", "phase": phase, "text": "text 优先",
            })
        self.session.handle_upstream_event({
            "type": "conversation.item.input_audio_transcription.delta",
            "delta": "没有 text 时用 delta",
            "transcript": "完整文本",
        })
        self.assertEqual(self.session.next_event(timeout=0.1)["text"], "没有 text 时用 delta")

        self.session.handle_upstream_event({
            "type": "conversation.item.input_audio_transcription.started",
        })
        self.session.next_event(timeout=0.1)
        for delta in ("我想做", "我想做一只猫"):
            self.session.handle_upstream_event({
                "type": "conversation.item.input_audio_transcription.delta",
                "delta": delta,
            })
            # delta 是整句的新版本，不能把上一版再次拼到前面。
            self.assertEqual(self.session.next_event(timeout=0.1)["text"], delta)
        self.session.handle_upstream_event({
            "type": "conversation.item.input_audio_transcription.completed",
            "transcript": "我想做一只猫",
        })
        self.assertEqual(self.session.next_event(timeout=0.1)["text"], "我想做一只猫")

    def test_transcription_events_keep_item_id(self):
        self.session.handle_upstream_event({
            "type": "conversation.item.input_audio_transcription.started",
            "item_id": "question-1",
        })
        self.assertEqual(self.session.next_event(timeout=0.1), {
            "type": "voice.transcript", "phase": "started", "text": "", "itemId": "question-1",
        })
        self.session.handle_upstream_event({
            "type": "conversation.item.input_audio_transcription.completed",
            "question_id": "question-1", "transcript": "你好",
        })
        self.assertEqual(self.session.next_event(timeout=0.1), {
            "type": "voice.transcript", "phase": "completed", "text": "你好", "itemId": "question-1",
        })

    def test_audio_events_keep_response_id(self):
        self.session.handle_upstream_event({
            "type": "response.output_text.delta", "response_id": "response-1", "delta": "好",
        })
        self.assertEqual(self.session.next_event(timeout=0.1), {
            "type": "voice.text", "responseId": "response-1", "phase": "delta", "text": "好",
        })
        self.session.handle_upstream_event({
            "type": "response.output_audio.started", "response_id": "response-1",
        })
        self.assertEqual(self.session.next_event(timeout=0.1), {
            "type": "voice.audio_start", "responseId": "response-1",
        })
        self.session.handle_upstream_event({
            "type": "response.output_audio.delta", "response_id": "response-1", "audio": "AAAA",
        })
        self.assertEqual(self.session.next_event(timeout=0.1), {
            "type": "voice.audio", "responseId": "response-1", "audio": "AAAA",
        })
        self.session.handle_upstream_event({
            "type": "response.output_audio.delta", "response_id": "response-1", "delta": "BBBB",
        })
        self.assertEqual(self.session.next_event(timeout=0.1), {
            "type": "voice.audio", "responseId": "response-1", "audio": "BBBB",
        })

    def test_normalized_events_and_secret_redaction(self):
        cases = [
            ({"type": "session.created"}, {"type": "voice.status", "status": "connected"}),
            ({"type": "conversation.item.input_audio_transcription.delta", "delta": "你好"}, {"type": "voice.transcript", "phase": "delta", "text": "你好"}),
            ({"type": "response.output_text.done", "text": "完成了"}, {"type": "voice.text", "phase": "done", "text": "完成了"}),
            ({"type": "response.output_audio.started"}, {"type": "voice.audio_start"}),
            ({"type": "response.output_audio.delta", "audio": "AAAA"}, {"type": "voice.audio", "audio": "AAAA"}),
            ({"type": "response.output_audio.done"}, {"type": "voice.audio_done"}),
        ]
        for upstream, expected in cases:
            self.session.handle_upstream_event(upstream)
            self.assertEqual(self.session.next_event(timeout=0.1), expected)
        self.session.handle_upstream_event({
            "type": "error", "error": {"message": "bad key unit-test-secret"},
        })
        error = self.session.next_event(timeout=0.1)
        self.assertEqual(error["type"], "voice.error")
        self.assertIs(error["fatal"], True)
        self.assertNotIn("unit-test-secret", error["message"])


class UpstreamErrorTests(unittest.TestCase):
    def test_handshake_status_and_logid_are_safe_and_body_is_not_exposed(self):
        manager = voice_bridge.VoiceManager(
            api_key="unit-test-secret",
            enabled=True,
            transport_factory=voice_bridge.WebSocketConnection,
            cleanup_interval=3600,
        )
        session = voice_bridge.VoiceSession("handshake-session", "maodan", manager)
        response = (
            b"HTTP/1.1 403 Forbidden\r\n"
            b"X-Tt-Logid: log-abc-123\r\n"
            b"Content-Type: application/json\r\n\r\n"
            b'{"error":"unit-test-secret private response body"}'
        )
        raw_socket = mock.Mock()
        tls_socket = mock.Mock()
        tls_socket.recv.side_effect = [response]
        context = mock.Mock()
        context.wrap_socket.return_value = tls_socket
        try:
            with mock.patch.object(
                voice_bridge.socket, "create_connection", return_value=raw_socket
            ), mock.patch.object(
                voice_bridge.ssl, "create_default_context", return_value=context
            ):
                session._run()
            error = session.next_event(timeout=0.1)
            self.assertEqual(error["type"], "voice.error")
            self.assertIs(error["fatal"], True)
            self.assertIn("HTTP 403", error["message"])
            self.assertIn("log-abc-123", error["message"])
            self.assertNotIn("unit-test-secret", error["message"])
            self.assertNotIn("private response body", error["message"])
            self.assertNotIn("Forbidden", error["message"])
            self.assertEqual(session.next_event(timeout=0.1), {"type": "voice.closed"})
        finally:
            manager.close()

    def test_arbitrary_network_exception_text_is_not_exposed(self):
        def failing_factory(url, api_key):
            raise OSError("unit-test-secret private response body")

        manager = voice_bridge.VoiceManager(
            api_key="unit-test-secret", enabled=True,
            transport_factory=failing_factory, cleanup_interval=3600,
        )
        session = voice_bridge.VoiceSession("network-session", "mamie", manager)
        try:
            session._run()
            error = session.next_event(timeout=0.1)
            self.assertEqual(error["type"], "voice.error")
            self.assertIn("网络连接错误（OSError）", error["message"])
            self.assertNotIn("unit-test-secret", error["message"])
            self.assertNotIn("private response body", error["message"])
            self.assertEqual(session.next_event(timeout=0.1), {"type": "voice.closed"})
        finally:
            manager.close()


class AudioValidationTests(unittest.TestCase):
    def setUp(self):
        self.manager = voice_bridge.VoiceManager(
            api_key="secret", enabled=True, transport_factory=FakeTransport,
            cleanup_interval=3600,
        )
        self.transport = FakeTransport()
        self.session = voice_bridge.VoiceSession("audio-session", "mamie", self.manager)
        self.session._transport = self.transport
        self.manager._sessions[self.session.id] = self.session

    def tearDown(self):
        self.manager.close()

    def test_valid_pcm_packet(self):
        raw = b"\x01\x00" * 320  # 640 bytes = 20ms, 16kHz s16le mono
        self.manager.append_audio(self.session.id, base64.b64encode(raw).decode("ascii"))
        self.assertEqual(len(self.transport.sent), 1)
        event = self.transport.sent[0]
        self.assertEqual(event["type"], "input_audio_buffer.append")
        self.assertEqual(base64.b64decode(event["audio"]), raw)
        self.manager.commit_audio(self.session.id)
        self.manager.cancel(self.session.id)
        self.assertEqual(self.transport.sent[1]["type"], "input_audio_buffer.commit")
        self.assertEqual(self.transport.sent[2]["type"], "response.cancel")

    def test_batched_pcm_is_split_and_paced_at_20ms(self):
        raw = b"\x01\x00" * 640  # 1280 bytes = 两包20ms
        with mock.patch.object(voice_bridge.time, "sleep") as sleep:
            self.manager.append_audio(self.session.id, base64.b64encode(raw).decode("ascii"))
        self.assertEqual(len(self.transport.sent), 2)
        chunks = [base64.b64decode(event["audio"]) for event in self.transport.sent]
        self.assertEqual([len(chunk) for chunk in chunks], [640, 640])
        self.assertEqual(b"".join(chunks), raw)
        sleep.assert_called_once()
        self.assertAlmostEqual(sleep.call_args.args[0], 0.02, places=2)

    def test_audio_pacing_catches_up_when_behind(self):
        self.session._audio_deadline = voice_bridge.time.monotonic() - 1.0
        raw = b"\x01\x00" * 320
        with mock.patch.object(voice_bridge.time, "sleep") as sleep:
            self.manager.append_audio(self.session.id, base64.b64encode(raw).decode("ascii"))
        self.assertEqual(len(self.transport.sent), 1)
        sleep.assert_not_called()

    def test_exact_generation_word_is_explicit_but_negative_is_not(self):
        session = self.session
        self.assertTrue(session._is_explicit_generation_request("生成"))
        self.assertTrue(session._is_explicit_generation_request("开始"))
        self.assertFalse(session._is_explicit_generation_request("不要生成"))
        self.assertFalse(session._is_explicit_generation_request("再想想"))

    def test_microphone_mute_protocol(self):
        self.session.mute_audio()
        self.session.unmute_audio()
        self.assertEqual(self.transport.sent, [
            {"type": "input_audio_mute.commit"},
            {"type": "input_audio_unmute.commit"},
        ])

    def test_text_message_protocol_and_validation(self):
        self.manager.send_text(self.session.id, "  做一个戴墨镜的番茄  ")
        self.assertEqual(len(self.transport.sent), 2)
        event = self.transport.sent[0]
        self.assertEqual(event["type"], "conversation.item.create")
        item = event["items"][0]
        self.assertEqual(item["type"], "message")
        self.assertEqual(item["role"], "user")
        self.assertEqual(item["content"], [{
            "type": "input_text", "text": "做一个戴墨镜的番茄",
        }])
        self.assertTrue(item["id"])
        self.assertEqual(self.transport.sent[1], {"type": "input_audio_buffer.commit"})
        for text in (None, "", "   ", "字" * (voice_bridge.MAX_TEXT_LENGTH + 1)):
            with self.subTest(text=str(text)[:20]):
                with self.assertRaises(voice_bridge.VoiceError):
                    self.manager.send_text(self.session.id, text)
        self.assertEqual(len(self.transport.sent), 2)

    def test_invalid_audio_is_rejected_before_upstream_send(self):
        invalid = [
            None,
            "",
            "not base64%%%",
            base64.b64encode(b"\x00").decode("ascii"),  # 非 16-bit 对齐
            base64.b64encode(b"\x00" * (voice_bridge.MAX_AUDIO_BYTES + 2)).decode("ascii"),
        ]
        for audio in invalid:
            with self.subTest(audio=str(audio)[:30]):
                with self.assertRaises(voice_bridge.VoiceError):
                    self.manager.append_audio(self.session.id, audio)
        self.assertEqual(self.transport.sent, [])


class TextReplyTests(unittest.TestCase):
    def setUp(self):
        self.calls = []

        def complete(payload):
            self.calls.append(payload)
            if len(self.calls) == 1:
                return {"choices": [{"message": {"content": "你想做一只什么样的小猫？"}}]}
            return {"choices": [{"message": {"content": "现在生成 3 个候选 IP 形象吗？"}}]}

        self.manager = voice_bridge.VoiceManager(
            api_key="unit-test-secret", enabled=True, cleanup_interval=3600,
            text_completion=complete, text_model="text-test",
        )
        self.transport = FakeTransport()
        self.session = voice_bridge.VoiceSession("text-session", "maodan", self.manager)
        self.session._transport = self.transport

    def tearDown(self):
        self.session.close(notify_upstream=False)
        self.manager.close()

    def test_manual_text_gets_one_answer_and_nested_tool_schema(self):
        self.session.send_text("你好")
        event = self.session.next_event(timeout=2)
        self.assertEqual(event["type"], "voice.text")
        self.assertEqual(event["text"], "你想做一只什么样的小猫？")
        self.assertEqual(self.calls[0]["model"], "text-test")
        self.assertEqual(self.calls[0]["messages"][-1]["content"], "你好")
        self.assertEqual(self.calls[0]["tools"][0]["function"]["name"], "generate_ip")
        self.assertEqual(self.transport.sent, [])

    def test_tool_call_enters_existing_confirmation_state(self):
        def complete(payload):
            return {"choices": [{"message": {"tool_calls": [{
                "id": "text-tool-1", "type": "function",
                "function": {"name": "generate_ip", "arguments": json.dumps({
                    "description": "蓝色圆滚小水獭", "styles": ["hand"],
                    "personalities": ["soft"], "entity": "animal",
                }, ensure_ascii=False)},
            }]}}]}

        self.manager.text_completion = complete
        self.session.send_text("做一只蓝色小水獭")
        self.assertEqual(self.session.next_event(timeout=2)["type"], "voice.confirmation")
        event = self.session.next_event(timeout=2)
        self.assertEqual(event["type"], "voice.text")
        self.assertIn("现在生成", event["text"])
        self.assertTrue(self.session._generation_confirm_pending)
        self.assertTrue(self.session._pending_generation)
        self.assertEqual(self.transport.sent, [])


class TransientSocketTests(unittest.TestCase):
    def test_nonblocking_tls_read_errors_retry_until_frame_arrives(self):
        connection = object.__new__(voice_bridge.WebSocketConnection)
        connection._buffer = bytearray()
        connection._closed = False
        connection._send_lock = threading.Lock()
        connection._fragment_opcode = None
        connection._fragment_parts = []
        connection._fragment_size = 0
        payload = b'{"type":"session.created"}'
        frame = bytes([0x81, len(payload)]) + payload
        connection._socket = mock.Mock()
        connection._socket.recv.side_effect = [
            BlockingIOError(),
            voice_bridge.ssl.SSLWantReadError(),
            voice_bridge.ssl.SSLWantWriteError(),
            InterruptedError(),
            voice_bridge.socket.timeout(),
            frame,
        ]
        self.assertEqual(
            connection.recv_text(), '{"type":"session.created"}'
        )
        self.assertEqual(connection._socket.recv.call_count, 6)


if __name__ == "__main__":
    unittest.main()
