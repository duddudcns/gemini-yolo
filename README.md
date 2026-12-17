# gemini-yolo

Claude Code 플러그인. Google Antigravity CLI(`agy`)를 **권한 확인 없이(`--dangerously-skip-permissions`)** 백그라운드로 직접 실행하는 `gemini-yolo:run` 스킬. [codex-yolo](https://github.com/duddudcns/codex-yolo)의 Gemini판이다.

- Gemini CLI는 2026-06-18부터 개인 구글 계정을 받지 않는다. 후속이 Antigravity CLI(`agy`)다.
- 출력은 stream-json 로그로 남고, `status.sh`가 사람이 읽는 줄(`[tool] ...`, `[text] ...`)로 바꿔 보여 준다.
- 기본 모델은 **최신 Gemini Neon, effort medium**. 요청이 있을 때만 다른 모델·effort를 쓴다.
- 모델 목록은 코드에 박지 않고 매번 `agy models`로 읽는다. `models.sh`가 계정에서 지금 쓸 수 있는 모델을 계열별(최신 버전, effort)로 보여 준다.
- `neon`, `opus`처럼 계열 이름으로 부르면 그 계열의 최신 버전을 쓴다. Gemini 4.1 Neon이 나오면 코드 수정 없이 그쪽으로 간다.
- Neon은 Google AI Pro 이상에서만 된다. Free·AI Plus 계정이면 기본값이 같은 effort의 Hydrogen으로 내려가고 로그 첫 줄에 경고가 남는다.

필요: `agy` 설치·로그인(`irm https://antigravity.google/cli/install.ps1 | iex`, 처음 `agy` 실행 시 구글 로그인). 설치: `/plugin install gemini-yolo@duddudcns`

> **주의:** `--dangerously-skip-permissions`는 모든 도구 권한 요청을 자동 승인한다. agy가 파일 삭제·네트워크 접근·임의 명령 실행을 확인 없이 할 수 있으니, 믿을 수 있는 작업과 저장소에서만 쓰고 중요한 변경은 커밋해 둔 뒤 실행할 것.

## 훅

- `hooks/require-background.js`: agy 작업(`run.sh` 또는 `agy ... -p`)을 `run_in_background: true` 없이 부르면 막는다. 명령이 `gemini_job="<작업 이름>" bash .../run.sh`로 시작하지 않아도 막는다(작업 패널이 명령 앞부분을 이름으로 보여 주기 때문).
- `hooks/require-skill.js`: 마지막 컨텍스트 압축 이후 `gemini-yolo:run` 스킬을 읽지 않았으면 막는다. 권한 확인이 꺼져 있어 안전 규칙은 프롬프트에만 있기 때문이다.

## 테스트

```
node hooks/hooks.test.js
node skills/run/scripts/format-log.test.js
node skills/run/scripts/resolve-model.test.js
```
