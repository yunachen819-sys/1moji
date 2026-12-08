#!/bin/zsh
# 1moji · 局域网 HTTPS 启动器（语音对话专用）
# 保留 HTTP 8787 用于普通浏览和下载证书，新增 HTTPS 8788 用于麦克风。
# 停止：关闭这个终端窗口，或按 Ctrl+C。

set -e
cd "$(dirname "$0")" || exit 1

HTTP_PORT=8787
HTTPS_PORT=8788
LAN_IP="$(ipconfig getifaddr en0 2>/dev/null || true)"
if [ -z "$LAN_IP" ]; then
  LAN_IP="$(ipconfig getifaddr en1 2>/dev/null || true)"
fi
if [ -z "$LAN_IP" ]; then
  LAN_IP="$(ifconfig 2>/dev/null | awk '/inet / && $2 != "127.0.0.1" { print $2; exit }')"
fi
if [ -z "$LAN_IP" ]; then
  echo "没有找到局域网 IP。请先连接 Wi-Fi 或有线网络后再试。"
  exit 1
fi

LOCAL_NAME="$(scutil --get LocalHostName 2>/dev/null || hostname -s)"
TLS_PRIVATE_DIR="$PWD/data/tls"
TLS_PUBLIC_DIR="$PWD/tls"
CA_KEY="$TLS_PRIVATE_DIR/ca.key"
CA_CERT="$TLS_PUBLIC_DIR/1moji-lan-ca.crt"
CA_SERIAL="$TLS_PRIVATE_DIR/ca.srl"
SERVER_KEY="$TLS_PRIVATE_DIR/server.key"
SERVER_CERT="$TLS_PRIVATE_DIR/server.crt"
SERVER_CSR="$TLS_PRIVATE_DIR/server.csr"
OPENSSL_CONFIG=""
PIDS=()

cleanup() {
  local pid
  for pid in "${PIDS[@]}"; do
    kill "$pid" 2>/dev/null || true
  done
  if [ -n "$OPENSSL_CONFIG" ]; then
    rm -f -- "$OPENSSL_CONFIG"
  fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

mkdir -p "$TLS_PRIVATE_DIR" "$TLS_PUBLIC_DIR"
chmod 700 "$TLS_PRIVATE_DIR"
OPENSSL_CONFIG="$(mktemp "${TMPDIR:-/tmp}/1moji-lan-openssl.XXXXXX")"
cat >"$OPENSSL_CONFIG" <<EOF
[req]
distinguished_name = dn

[dn]

[ca_ext]
basicConstraints = critical,CA:TRUE
keyUsage = critical,keyCertSign,cRLSign
subjectKeyIdentifier = hash

[server_ext]
basicConstraints = critical,CA:FALSE
keyUsage = critical,digitalSignature,keyEncipherment
extendedKeyUsage = serverAuth
subjectKeyIdentifier = hash
authorityKeyIdentifier = keyid,issuer
subjectAltName = @alt_names

[alt_names]
DNS.1 = ${LOCAL_NAME}.local
DNS.2 = ${LOCAL_NAME}
DNS.3 = localhost
IP.1 = ${LAN_IP}
IP.2 = 127.0.0.1
IP.3 = 10.10.10.26
IP.4 = 10.10.12.216
EOF

CA_SUBJECT=""
CA_UPDATED=""
if [ -s "$CA_CERT" ]; then
  CA_SUBJECT="$(openssl x509 -in "$CA_CERT" -noout -subject 2>/dev/null || true)"
fi
if [ ! -s "$CA_KEY" ] || [ ! -s "$CA_CERT" ] || [[ "$CA_SUBJECT" != *"1moji LAN Root CA"* ]]; then
  echo "创建仅用于这台 Mac 的 1moji 局域网根证书…"
  CA_UPDATED="yes"
  openssl req -x509 -newkey rsa:2048 -nodes -sha256 -days 3650 \
    -subj "/CN=1moji LAN Root CA" \
    -config "$OPENSSL_CONFIG" -extensions ca_ext \
    -keyout "$CA_KEY" -out "$CA_CERT" >/dev/null
fi

# IP 变化、根证书更新或站点证书临近过期时才重新签发。
SERVER_INFO=""
CERT_UPDATED=""
if [ -s "$SERVER_CERT" ]; then
  SERVER_INFO="$(openssl x509 -in "$SERVER_CERT" -noout -text 2>/dev/null || true)"
fi
if [ -n "$CA_UPDATED" ] || [ ! -s "$SERVER_KEY" ] || [ ! -s "$SERVER_CERT" ] || [[ "$SERVER_INFO" != *"IP Address:${LAN_IP}"* ]] || [[ "$SERVER_INFO" != *"IP Address:10.10.10.26"* ]] || [[ "$SERVER_INFO" != *"IP Address:10.10.12.216"* ]] || ! openssl x509 -in "$SERVER_CERT" -noout -checkend 86400 >/dev/null 2>&1; then
  CERT_UPDATED="yes"
  openssl req -new -newkey rsa:2048 -nodes -sha256 \
    -subj "/CN=${LAN_IP}" -config "$OPENSSL_CONFIG" \
    -keyout "$SERVER_KEY" -out "$SERVER_CSR" >/dev/null
  openssl x509 -req -sha256 -days 365 \
    -in "$SERVER_CSR" -CA "$CA_CERT" -CAkey "$CA_KEY" \
    -CAserial "$CA_SERIAL" -CAcreateserial \
    -extfile "$OPENSSL_CONFIG" -extensions server_ext \
    -out "$SERVER_CERT" >/dev/null
fi
chmod 600 "$CA_KEY" "$SERVER_KEY"
chmod 644 "$CA_CERT" "$SERVER_CERT"
openssl verify -CAfile "$CA_CERT" "$SERVER_CERT" >/dev/null

if lsof -nP -iTCP:${HTTP_PORT} -sTCP:LISTEN >/dev/null 2>&1; then
  if ! curl -fsS --max-time 3 -o /dev/null "http://127.0.0.1:${HTTP_PORT}/api/content/config"; then
    echo "端口 ${HTTP_PORT} 被其他服务占用，无法提供证书下载。"
    exit 1
  fi
else
  python3 server.py --port "${HTTP_PORT}" --bind 0.0.0.0 >/tmp/1moji-site-lan.log 2>&1 &
  PIDS+=("$!")
fi

if lsof -nP -iTCP:${HTTPS_PORT} -sTCP:LISTEN >/dev/null 2>&1; then
  if [ -n "$CERT_UPDATED" ]; then
    echo "站点证书已更新。请先在旧的 HTTPS 启动终端按 Ctrl+C，再重新运行本启动器。"
    exit 1
  fi
  if ! curl -kfsS --max-time 3 -o /dev/null "https://127.0.0.1:${HTTPS_PORT}/api/voice/config"; then
    echo "端口 ${HTTPS_PORT} 被其他服务占用，请先关闭该服务。"
    exit 1
  fi
else
  python3 server.py --port "${HTTPS_PORT}" --bind 0.0.0.0 \
    --ssl-cert "$SERVER_CERT" --ssl-key "$SERVER_KEY" \
    >/tmp/1moji-site-lan-https.log 2>&1 &
  PIDS+=("$!")
fi

READY=""
for _ in {1..30}; do
  if curl -kfsS --max-time 2 -o /dev/null "https://127.0.0.1:${HTTPS_PORT}/index.html"; then
    READY="yes"
    break
  fi
  sleep 0.25
done
if [ -z "$READY" ]; then
  echo "HTTPS 服务启动失败，请查看 /tmp/1moji-site-lan-https.log"
  exit 1
fi

LOCAL_URL="https://127.0.0.1:${HTTPS_PORT}/index.html"
LAN_URL="https://${LAN_IP}:${HTTPS_PORT}/index.html"
VOICE_URL="https://${LAN_IP}:${HTTPS_PORT}/chat.html"
CERT_URL="http://${LAN_IP}:${HTTP_PORT}/tls/1moji-lan-ca.crt"

echo ""
echo "1moji · 局域网 HTTPS 已启动"
echo "本机：     ${LOCAL_URL}"
echo "内网链接： ${LAN_URL}"
echo "语音对话： ${VOICE_URL}"
echo "证书下载： ${CERT_URL}"
echo ""
echo "首次在每台设备上使用语音前，需要下载并信任 1moji LAN Root CA。"
echo "然后使用 HTTPS 链接，并在浏览器提示时允许麦克风权限。"
echo ""

if [ "${1:-}" != "--no-open" ]; then
  open "$LOCAL_URL"
fi

# 至少有一个本次启动的服务时保持运行；两个端口都已复用时直接退出。
if [ "${#PIDS[@]}" -gt 0 ]; then
  wait "${PIDS[1]}"
fi
