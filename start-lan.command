#!/bin/zsh
# 1moji · 局域网预览启动器
# 双击后，同一 Wi-Fi / 局域网内的手机、平板、同事电脑都能打开。
# 停止：关闭这个终端窗口，或按 Ctrl+C。

cd "$(dirname "$0")" || exit 1

PORT=8787

LAN_IP="$(ipconfig getifaddr en0 2>/dev/null || true)"
if [ -z "$LAN_IP" ]; then
  LAN_IP="$(ipconfig getifaddr en1 2>/dev/null || true)"
fi
if [ -z "$LAN_IP" ]; then
  LAN_IP="$(ifconfig 2>/dev/null | awk '/inet / && $2 != "127.0.0.1" { print $2; exit }')"
fi

if [ -z "$LAN_IP" ]; then
  echo "没有找到局域网 IP。请先连接 Wi-Fi 或有线网络后再试。"
  echo ""
  read -r "?按回车退出…"
  exit 1
fi

LOCAL_URL="http://127.0.0.1:${PORT}/index.html"
LAN_URL="http://${LAN_IP}:${PORT}/index.html"

echo "1moji · 局域网预览"
echo "本机：     ${LOCAL_URL}"
echo "内网链接： ${LAN_URL}"
echo ""

# 端口已经有人在跑时，直接复用
if lsof -nP -iTCP:${PORT} -sTCP:LISTEN >/dev/null 2>&1; then
  if curl -fsS -o /dev/null "http://127.0.0.1:${PORT}/api/video/config" && curl -fsS -o /dev/null "http://127.0.0.1:${PORT}/api/voice/config" && curl -fsS -o /dev/null "http://127.0.0.1:${PORT}/api/ip-description/config" && curl -fsS -o /dev/null "http://127.0.0.1:${PORT}/api/auth/config" && curl -fsS -o /dev/null "http://127.0.0.1:${PORT}/api/admin/config" && curl -fsS -o /dev/null "http://127.0.0.1:${PORT}/api/content/config"; then
    echo "1moji 已经在 ${PORT} 端口运行。"
    echo "直接把内网链接发给同一网络里的设备即可。"
    echo ""
    open "${LOCAL_URL}"
    exit 0
  fi
  echo "端口 ${PORT} 被另一个服务或旧版 1moji 占用，语音 / AI 接口可能不可用。"
  echo "请先关掉它，再重新运行 start-lan.command。"
  read -r "?按回车退出…"
  exit 1
fi

echo "正在启动 …"
echo "手机 / 同事必须和这台 Mac 在同一个 Wi-Fi 或局域网。"
echo "如果对方打不开，检查 macOS 防火墙或路由器的设备隔离。"
echo ""

python3 server.py --port "${PORT}" --bind 0.0.0.0 >/tmp/1moji-site-lan.log 2>&1 &
SERVER_PID=$!

for _ in 1 2 3 4 5 6 7 8 9 10; do
  if curl -s -o /dev/null "${LOCAL_URL}"; then
    break
  fi
  sleep 0.2
done

open "${LOCAL_URL}"

trap 'echo ""; echo "已停止 1moji 局域网预览。"; kill ${SERVER_PID} 2>/dev/null' EXIT INT TERM
wait ${SERVER_PID}
