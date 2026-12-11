#!/usr/bin/env bash
# Codespace가 켜질 때마다: CCCC 단톡방을 뒤에서 띄운다 (웹 화면 8848, 로그 /tmp/cccc.log)
CCCC="$HOME/.local/bin/cccc"
[ -x "$CCCC" ] || exit 0
pgrep -f "cccc --headless" >/dev/null || nohup setsid "$CCCC" --headless >/tmp/cccc.log 2>&1 < /dev/null &

# 처음 한 번: Codespaces 비밀값 CCCC_WEB_TOKEN을 관리자 토큰으로 만든다(휴대폰에서 이 비밀번호로 들어간다).
# 부트스트랩 코드는 관리자 토큰이 생기면 CCCC가 지우므로, 이미 만든 뒤에는 아무것도 하지 않는다.
BOOT="$HOME/.cccc/web_bootstrap_token"
[ -n "${CCCC_WEB_TOKEN:-}" ] || exit 0
if ! [[ "$CCCC_WEB_TOKEN" =~ ^[A-Za-z0-9._~-]{8,}$ ]]; then
  echo "CCCC_WEB_TOKEN: 영문 · 숫자 · - . _ ~ 만, 8자 이상" | tee -a /tmp/cccc.log; exit 0
fi
for _ in $(seq 20); do [ -s "$BOOT" ] && curl -sf -o /dev/null http://127.0.0.1:8848/ && break; sleep 1; done
[ -s "$BOOT" ] || exit 0
python3 -c 'import json,sys; print(json.dumps({"user_id":"me","is_admin":True,"allowed_groups":[],"custom_token":sys.argv[1],"bootstrap_token":sys.argv[2]}))' \
  "$CCCC_WEB_TOKEN" "$(cat "$BOOT")" |
  curl -s -o /dev/null -w "CCCC 관리자 토큰 만들기: %{http_code}\n" -X POST -H 'Content-Type: application/json' --data @- http://127.0.0.1:8848/api/v1/access-tokens
exit 0
