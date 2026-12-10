# 服务器 Docker 部署

> ⚠️ **本文档已过时（IP 证书 / certbot 时代），不要按本文操作。**
> 2026-12-09 起线上改为 acme.sh DNS-01 签发的**域名证书**（`/etc/nginx/ssl/1moji.site.pem`），
> 按本文的 `1moji-ip` / `1moji-hk-ip` 流程重跑会直接导致全站证书错误（12-09 已发生过一次）。
> 现行手册见《1moji 运维交接》，以**服务器上的实际配置**为准，仓库内的 `nginx-1moji*.conf` 同样未同步。

服务器目录：`/var/www/1moji`。当前访问地址：**https://43.139.202.90**。容器只绑定 `127.0.0.1:18787`，公网流量由现有 Nginx 的独立 HTTPS IP 虚拟主机转发；原有 HTTP 80 网站保持不动。

## 配置

- 服务端 `.env` 只保存应用 API Key，权限设为 `0600`，不上传 SSH 密码。
- `.dockerignore` 排除 `.env` 和 `data/`，密钥及账号数据不会进入镜像。
- SQLite 数据库和后台上传素材保存在 Docker 卷 `1moji-data`。
- 全息舱选择、声音设置和上传视频保存在 Docker 卷 `1moji-runtime`；本机 `runtime/` 历史素材不进入镜像。
- 容器以非 root 用户运行，并启用只读根文件系统；临时文件位于独立 tmpfs。

## 常用命令

```bash
cd /var/www/1moji

# 构建或更新，并后台启动
sudo docker compose up -d --build

# 状态与日志
sudo docker compose ps
sudo docker compose logs --tail=100 web

# 重启 / 停止
sudo docker compose restart
sudo docker compose down

# 停止并删除账号、作品及全息舱数据（危险，通常不要执行）
# sudo docker compose down -v
```

Nginx 配置为 `deploy/nginx-1moji.conf`。修改后先运行 `sudo nginx -t`，通过后再运行 `sudo systemctl reload nginx`。

## HTTPS 与自动续期

- 当前证书直接标识 IP `43.139.202.90`，由 Let's Encrypt 签发；按 IP 证书规则有效期约 6 天。
- 支持 IP 证书的 Certbot 隔离安装在 `/opt/1moji-certbot`，不覆盖系统 Python 包。
- `certbot.timer` 已启用，`/etc/systemd/system/certbot.service.d/1moji.conf` 指定使用该版本自动续期。
- 续期使用 webroot `/var/www/fm` 完成 HTTP-01 校验，不修改原网站页面；成功后由 `/etc/letsencrypt/renewal-hooks/deploy/1moji-reload-nginx.sh` 重载 Nginx。
- 证书路径为 `/etc/letsencrypt/live/1moji-ip/`。可运行以下命令复查续期流程：

```bash
sudo /opt/1moji-certbot/bin/certbot certificates
sudo /opt/1moji-certbot/bin/certbot renew --dry-run --cert-name 1moji-ip --no-random-sleep-on-renew
systemctl list-timers certbot.timer
```

## 香港服务器（43.129.206.180）

- 访问地址：**https://43.129.206.180**；HTTP 80 会跳转到 HTTPS。
- 应用目录同为 `/var/www/1moji`，容器仅绑定 `127.0.0.1:18787`，数据卷为 `1moji-data` 和 `1moji-runtime`。
- Nginx 配置为 `deploy/nginx-1moji-hk.conf`，启用的是默认 HTTP / HTTPS 虚拟主机；该服务器部署前没有已有网站。
- 正式 IP 证书位于 `/etc/letsencrypt/live/1moji-hk-ip/`，有效期约 6 天。
- Certbot 隔离安装在 `/opt/1moji-certbot`，系统 `certbot.timer` 通过 `/etc/systemd/system/certbot.service.d/1moji.conf` 使用该版本。
- HTTP-01 续期校验使用 `/var/www/html`，成功后由 `/etc/letsencrypt/renewal-hooks/deploy/1moji-reload-nginx.sh` 重载 Nginx。

```bash
sudo /opt/1moji-certbot/bin/certbot certificates
sudo /opt/1moji-certbot/bin/certbot renew --dry-run --cert-name 1moji-hk-ip --no-random-sleep-on-renew
systemctl list-timers certbot.timer
```
