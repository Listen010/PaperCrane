#!/bin/bash
set -e
cd "$(dirname "$0")"
if test -x ./runtime/node; then
  exec ./runtime/node scripts/launch.mjs
fi
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null 2>&1; then
  echo '请先安装 Node.js 24 或更新版本。下载 https://nodejs.org/'
  read -r -p '按回车键退出' unused
  exit 1
fi
exec node scripts/launch.mjs
