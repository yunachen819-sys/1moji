#!/bin/bash
# 1moji QA 专用：启动 headless Chrome + CDP（9223）
# 目的：不触碰 macOS 登录钥匙串，避免「找不到用于储存“Chrome”的钥匙串」弹窗。
# 用法：  ./tools/chrome-cdp.sh [配置文件目录]
#         默认 profile: /tmp/1moji-chrome-cdp
#         连接：  http://127.0.0.1:9223

set -u

PORT="${CDP_PORT:-9223}"
PROFILE="${1:-/tmp/1moji-chrome-cdp}"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

# 关键 1：HOME 必须是真实用户目录，否则 Chrome 找不到 ~/Library/Keychains
export HOME="/Users/yuna"

# 关键 2：--use-mock-keychain 让 Chrome 用内置假钥匙串，完全不碰系统钥匙串
exec "$CHROME" \
  --headless=new \
  --no-sandbox \
  --disable-gpu-sandbox \
  --use-mock-keychain \
  --remote-debugging-port="$PORT" \
  --remote-allow-origins='*' \
  --user-data-dir="$PROFILE" \
  --no-first-run \
  --no-default-browser-check \
  --disable-crash-reporter \
  --disable-breakpad \
  --disable-dev-shm-usage \
  --disable-background-networking \
  --disable-component-update \
  --use-angle=swiftshader \
  --enable-unsafe-swiftshader \
  --window-size=1440,1100 \
  about:blank
