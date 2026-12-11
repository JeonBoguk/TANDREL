#!/usr/bin/env bash
# Codespace가 켜질 때마다: CCCC 단톡방을 뒤에서 띄운다 (웹 화면 8848, 로그 /tmp/cccc.log)
CCCC="$HOME/.local/bin/cccc"
[ -x "$CCCC" ] || exit 0
pgrep -f "cccc --headless" >/dev/null && exit 0
nohup setsid "$CCCC" --headless >/tmp/cccc.log 2>&1 < /dev/null &
exit 0
