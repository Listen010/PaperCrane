#!/bin/sh
set -eu
cd "$(dirname "$0")"
if test -x ./runtime/node; then
  exec ./runtime/node scripts/launch.mjs
fi
if ! command -v node >/dev/null 2>&1; then
  echo '请安装 Node.js 24 或更新版本，或下载对应系统的纸鹤便携包。'
  exit 1
fi
exec node scripts/launch.mjs
