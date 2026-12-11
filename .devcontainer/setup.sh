#!/usr/bin/env bash
# Codespace를 처음 만들 때 한 번: CCCC · Claude Code · 시험 도구(Playwright)를 깐다.
set -euo pipefail

sudo apt-get update -y
sudo apt-get install -y pipx tmux

# CCCC (리눅스 x86 공식판. pip 판도 같은 실행 파일이다)
pipx install --force "cccc-pair>=0.4.36"

# Claude Code (lead). 로그인은 처음 한 번 터미널에서 `claude`
curl -fsSL https://claude.ai/install.sh | bash

# 게임 시험 · 화면 점검 (node_modules/는 .gitignore에 있다)
npm i --no-save --no-audit --no-fund playwright
npx playwright install --with-deps chromium

echo "준비 끝. 다음은 .devcontainer/README.md"
