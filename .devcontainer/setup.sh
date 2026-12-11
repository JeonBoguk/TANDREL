#!/usr/bin/env bash
# Codespace를 처음 만들 때 한 번: CCCC · Claude Code · 시험 도구(Playwright)를 깐다.
# 한 단계가 실패해도 나머지는 계속 깔고, 끝에 실패한 단계를 알린다.
# (이 스크립트가 실패로 끝나면 start.sh도 돌지 않아 단톡방이 뜨지 않는다.)
set -uo pipefail
cd "$(dirname "$0")/.."
FAILED=()
step() { echo "== $1"; shift; "$@" || { echo "!! 실패: $*"; FAILED+=("$*"); }; }

# CCCC (리눅스 x86 공식판. pip 판도 같은 실행 파일이다)
step "apt" bash -c 'sudo apt-get update -y; sudo apt-get install -y pipx'
step "CCCC" pipx install --force "cccc-pair>=0.4.36"

# Claude Code (lead). 로그인은 처음 한 번 터미널에서 `claude`
step "Claude Code" bash -c 'curl -fsSL https://claude.ai/install.sh | bash'

# 게임 시험 · 화면 점검 (node_modules/는 .gitignore에 있다)
step "Playwright" npm i --no-save --no-audit --no-fund playwright
step "Chromium" npx --yes playwright install --with-deps chromium

if [ ${#FAILED[@]} -eq 0 ]; then echo "준비 끝. 다음은 .devcontainer/README.md"
else echo "준비 끝(실패 ${#FAILED[@]}개: ${FAILED[*]}). 터미널에서 bash .devcontainer/setup.sh 로 다시 돌린다"; fi
exit 0
