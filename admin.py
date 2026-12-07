#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""1moji 本机管理员设置工具；不开放网页自助提权。"""

import argparse
import os
import sqlite3
import sys

from auth import AuthError, AuthStore


ROOT = os.path.dirname(os.path.abspath(__file__))


def describe(user):
    identifier = user.get("username") or user.get("email") or user.get("displayName")
    return "%s（ID: %s）" % (identifier, user["id"])


def main():
    parser = argparse.ArgumentParser(description="1moji 本机管理员设置")
    parser.add_argument(
        "--db",
        default=os.path.join(ROOT, "data", "moji.db"),
        help="账号数据库路径，默认 data/moji.db",
    )
    commands = parser.add_subparsers(dest="command", required=True)
    grant = commands.add_parser("set-admin", help="把已注册账号设为管理员")
    grant.add_argument("identifier", help="已注册的用户名或邮箱")
    revoke = commands.add_parser("remove-admin", help="取消账号的管理员权限")
    revoke.add_argument("identifier", help="管理员用户名或邮箱")
    commands.add_parser("list-admins", help="查看当前管理员")
    args = parser.parse_args()

    try:
        store = AuthStore(args.db)
        if args.command == "set-admin":
            user = store.set_admin_by_identifier(args.identifier, True)
            print("已设置管理员：%s" % describe(user))
            if user["status"] == "active":
                print("现在可以用这个账号登录并打开 admin.html。")
            else:
                print("注意：这个账号目前处于禁用状态，请先由其他有效管理员启用，再登录后台。")
            return
        if args.command == "remove-admin":
            user = store.set_admin_by_identifier(args.identifier, False)
            print("已取消管理员权限：%s" % describe(user))
            return

        admins = store.list_admins()
        if not admins:
            print("当前还没有管理员。")
            print("先注册一个普通账号，再运行：python3 admin.py set-admin 用户名或邮箱")
            return
        print("当前共 %d 名管理员：" % len(admins))
        for user in admins:
            status = "有效" if user["status"] == "active" else "已禁用"
            print("- %s · %s" % (describe(user), status))
    except AuthError as exc:
        print("操作失败：%s" % exc.message, file=sys.stderr)
        raise SystemExit(1)
    except sqlite3.Error:
        print("无法读写账号数据库，请检查路径和文件权限。", file=sys.stderr)
        raise SystemExit(1)


if __name__ == "__main__":
    main()
