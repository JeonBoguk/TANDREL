# Codespaces로 단톡방 돌리기 (휴대폰에서)

내 컴퓨터 없이 GitHub이 빌려주는 기계에서 에이전트 팀(docs/AGENT_TEAM.md)을 돌린다. 개인 무료 계정은 한 달 120코어시간(2코어 기계로 약 60시간)이다. 켜 둔 시간만 센다.

## 처음 한 번

1. **꺼짐 시간 늘리기**: https://github.com/settings/codespaces → **Default idle timeout**을 **240분**으로 바꾼다.
   기본 30분이면 봇들이 일하는 중에 꺼질 수 있다. (봇이 일하는 동안이 '사용 중'으로 잡히는지는 아직 확인하지 않았다.)
2. **Codespace 만들기**: 저장소 화면(휴대폰은 브라우저 '데스크톱 사이트') → **Code → Codespaces → Create codespace on main**.
   처음 만들 때 `setup.sh`가 CCCC · Claude Code · Playwright를 깐다(몇 분).
3. 열린 편집기의 **터미널**에서 로그인:
   - Claude Code: `claude` → 나온 주소를 열어 로그인 → `/exit`
   - GitHub: Codespace에는 이 저장소에 푸시할 수 있는 권한이 이미 있다. 따로 로그인하지 않는다.
4. (Muse) OpenCode **V2(2.1.4 이상)**를 https://opencode.ai/v2/docs/ 대로 깔고, OpenRouter 키를 넣어 Muse Ember 1.1 무료판을 고른다.
5. (Gemini, 되면) Antigravity CLI(`agy`)를 공식 안내대로 깐 뒤 `cccc setup --runtime antigravity --runtime-mode acp --login`.

## 단톡방 열기

- Codespace가 켜지면 `start.sh`가 CCCC를 뒤에서 띄운다(로그 `/tmp/cccc.log`).
- 편집기 아래 **Ports** 탭 → **8848 (CCCC 단톡방)** → 지구본 아이콘(브라우저에서 열기).
  포트는 기본이 비공개라 내 GitHub 계정으로만 열린다. **Public으로 바꾸지 않는다.**
- 그래도 처음 열면 **Settings → This instance → Web Access**에서 **Admin Access Token**을 만들어 둔다.

## 팀 만들기 (처음 한 번, 터미널)

```bash
cccc attach .
```

```bash
cccc actor add lead --runtime claude
```

```bash
cccc actor add muse-1 --runtime opencode
```

```bash
cccc actor add gem --runtime antigravity --runtime-mode acp
```

(gem은 Antigravity를 깔았을 때만)

```bash
cccc group start
```

## 끄기

- 다 쓰면 https://github.com/codespaces → 그 Codespace의 **⋯ → Stop codespace**. 켜 둔 시간만 무료 시간에서 빠진다.
- 꺼도 Codespace 안의 설정 · 로그인은 남는다. 다음엔 같은 화면에서 **Open**만 누르면 된다.
- 일한 것은 갈래로 GitHub에 푸시되어 있어야 남는다(AGENT_TEAM.md 3절). Codespace를 **Delete**하면 푸시하지 않은 것은 사라진다.
