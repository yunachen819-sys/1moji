#!/bin/zsh
# 1moji · 公网临时预览启动器
# 使用 Cloudflare Quick Tunnel，无需账号，但链接是临时的随机地址。
# 停止：关闭终端窗口或按 Ctrl+C。

cd "$(dirname "$0")" || exit 1

PORT=8788
CF_DIR="$HOME/Library/Caches/1moji"
CF_BIN="$CF_DIR/cloudflared"
SERVER_PID=""
TUNNEL_PID=""

cleanup() {
  echo ""
  echo "正在关闭公网隧道…"
  [ -n "$TUNNEL_PID" ] && kill "$TUNNEL_PID" 2>/dev/null
  [ -n "$SERVER_PID" ] && kill "$SERVER_PID" 2>/dev/null
}
trap cleanup EXIT INT TERM

# 1. 找 cloudflared，没有就下载当前架构版本
if command -v cloudflared >/dev/null 2>&1; then
  CF_BIN="$(command -v cloudflared)"
else
  if [ ! -x "$CF_BIN" ]; then
    mkdir -p "$CF_DIR" || exit 1
    case "$(uname -m)" in
      arm64) CF_ARCH="arm64" ;;
      x86_64) CF_ARCH="amd64" ;;
      *)
        echo "暂不支持这台机器的架构：$(uname -m)"
        read -r "?按回车退出…"
        exit 1
        ;;
    esac
    TMP_DIR="$(mktemp -d)"
    echo "第一次使用，正在下载 cloudflared…"
    if ! curl -L --fail --max-time 120 \
      "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-darwin-${CF_ARCH}.tgz" \
      -o "$TMP_DIR/cloudflared.tgz"; then
      echo "cloudflared 下载失败，请检查网络后重试。"
      rm -rf "$TMP_DIR"
      read -r "?按回车退出…"
      exit 1
    fi
    tar -xzf "$TMP_DIR/cloudflared.tgz" -C "$TMP_DIR" || exit 1
    mv "$TMP_DIR/cloudflared" "$CF_BIN" || exit 1
    chmod +x "$CF_BIN"
    xattr -d com.apple.quarantine "$CF_BIN" 2>/dev/null || true
    rm -rf "$TMP_DIR"
  fi
fi

# 2. 本地服务：已经运行就复用，否则临时启动
if ! curl -s -o /dev/null "http://127.0.0.1:${PORT}/index.html"; then
  echo "正在启动本地静态服务（公网模式关闭视频接口）…"
  python3 server.py --port "${PORT}" --bind 127.0.0.1 --no-ai-api >/tmp/1moji-public-server.log 2>&1 &
  SERVER_PID=$!
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    curl -s -o /dev/null "http://127.0.0.1:${PORT}/index.html" && break
    sleep 0.2
  done
fi

# 3. 开公网隧道
LOG="/tmp/1moji-public-tunnel.log"
rm -f "$LOG"
echo "正在建立公网隧道…"
"$CF_BIN" tunnel --url "http://127.0.0.1:${PORT}" --no-autoupdate --protocol http2 --edge-ip-version 4 --logfile "$LOG" &
TUNNEL_PID=$!

PUBLIC_URL=""
for _ in $(seq 1 25); do
  if [ -f "$LOG" ]; then
    PUBLIC_URL="$(grep -Eo 'https://[a-z0-9-]+\.trycloudflare\.com' "$LOG" | head -1)"
  fi
  [ -n "$PUBLIC_URL" ] && break
  sleep 1
done

if [ -z "$PUBLIC_URL" ]; then
  echo "没有拿到公网地址，隧道日志如下："
  tail -20 "$LOG" 2>/dev/null
  read -r "?按回车退出…"
  exit 1
fi

echo ""
echo "公网链接已生成："
echo "  ${PUBLIC_URL}/"
echo ""
echo "生成页：${PUBLIC_URL}/studio.html"
echo "工具箱：${PUBLIC_URL}/toolbox.html"
echo "压缩页：${PUBLIC_URL}/compress.html?type=sticker"
echo ""
echo "这是公开链接，拿到链接的人都能访问；服务器已关闭所有 AI 接口，不会暴露 API Key。"
echo "停止请按 Ctrl+C。"
open "${PUBLIC_URL}/" 2>/dev/null || true

wait "$TUNNEL_PID"
