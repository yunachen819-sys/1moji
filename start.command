#!/bin/zsh
# 1moji · 本地预览启动器
# 双击这个文件，会在本机启动一个只读的静态服务器并打开网站。
# 不要直接双击 index.html —— 浏览器的本地文件限制会导致“导出 PNG”失效。

cd "$(dirname "$0")" || exit 1

PORT=8787
URL="http://127.0.0.1:${PORT}/index.html"

if lsof -nP -iTCP:${PORT} -sTCP:LISTEN >/dev/null 2>&1; then
  echo "1moji 已经在 ${URL} 运行，正在打开浏览器…"
  open "${URL}"
  exit 0
fi

echo "正在启动 1moji 本地预览…"
echo "地址：${URL}"
echo "关闭这个终端窗口或按 Ctrl+C 即可停止。"
echo ""

python3 -m http.server "${PORT}" --bind 127.0.0.1 >/tmp/1moji-site.log 2>&1 &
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
