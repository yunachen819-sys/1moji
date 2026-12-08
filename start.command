#!/bin/zsh
# 1moji · 本地预览启动器
# 双击这个文件，会在本机启动网站服务（含账号与 AI 接口）并打开网站。
# 不要直接双击 index.html —— 浏览器的本地文件限制会导致“导出 PNG”失效。

cd "$(dirname "$0")" || exit 1

PORT=8787
URL="http://127.0.0.1:${PORT}/index.html"
LAN_IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)"

if lsof -nP -iTCP:${PORT} -sTCP:LISTEN >/dev/null 2>&1; then
  if curl -fsS -o /dev/null "http://127.0.0.1:${PORT}/api/video/config" && curl -fsS -o /dev/null "http://127.0.0.1:${PORT}/api/voice/config" && curl -fsS -o /dev/null "http://127.0.0.1:${PORT}/api/ip-description/config" && curl -fsS -o /dev/null "http://127.0.0.1:${PORT}/api/auth/config" && curl -fsS -o /dev/null "http://127.0.0.1:${PORT}/api/admin/config" && curl -fsS -o /dev/null "http://127.0.0.1:${PORT}/api/content/config"; then
    echo "1moji 已经在 ${URL} 运行，正在打开浏览器…"
    open "${URL}"
    exit 0
  fi
  echo "端口 ${PORT} 被另一个服务或旧版 1moji 占用，语音 / AI 接口可能不可用。"
  echo "请先在那个终端按 Ctrl+C 关掉它，再重新运行 start.command。"
  read -r "?按回车退出…"
  exit 1
fi

echo "正在启动 1moji 本地预览（含 AI 短片代理）…"
echo "地址：${URL}"
if [ -n "${LAN_IP}" ]; then
  echo "全息舱展示：http://${LAN_IP}:${PORT}/holographic/show"
  echo "全息舱控制台：http://${LAN_IP}:${PORT}/holographic/panel"
fi
echo "关闭这个终端窗口或按 Ctrl+C 即可停止。"
echo ""

python3 server.py --port "${PORT}" --bind 0.0.0.0 >/tmp/1moji-site.log 2>&1 &
SERVER_PID=$!

# 等服务器热起来再打开浏览器
for _ in 1 2 3 4 5 6 7 8 9 10; do
  if curl -s -o /dev/null "http://127.0.0.1:${PORT}/index.html"; then
    break
  fi
  sleep 0.2
done

open "${URL}"

trap 'echo ""; echo "已停止 1moji 本地预览。"; kill ${SERVER_PID} 2>/dev/null' EXIT INT TERM
wait ${SERVER_PID}
