# 체스 복기 (Chess Review)

chess.com에서 게임이 끝나면 바로 옆에 패널을 띄워 Stockfish로 복기해 주는 브라우저 확장.
수마다 승률 변화를 보고 부정확 / 실수 / 블런더를 표시하고, 대신 뒀어야 할 수와 이어지는 수순을 보여 준다.
chess.com·lichess의 끝난 게임 링크를 붙여넣어 복기할 수도 있다.
Chrome·Edge·Whale·Brave와 맥 Safari에서 쓸 수 있다. 분석은 전부 브라우저 안에서 돌고, 기보를 받아 올 때 말고는 어디에도 요청하지 않는다.

*A browser extension that opens a Stockfish review panel next to a finished chess.com game: per-move win-chance drops, inaccuracy / mistake / blunder marks, best lines you can play through. Runs fully in the browser. Finished games only.*

![체스 복기 화면](docs/screenshot.jpg)

**끝난 게임 전용이다.** 진행 중인 대국에서는 엔진이 켜지지 않고, 새 대국이 시작되면 패널이 바로 내려간다.
대국 중 엔진 사용은 chess.com 페어플레이 정책 위반이다. 이 제한을 풀어서 쓰지 말 것.

chess.com과 관계없는 비공식 도구다. 사이트 화면 구조와 비공개 주소에 기대고 있어서, 사이트가 바뀌면 고장 날 수 있다.

## 설치 (Chrome · Edge · Whale · Brave)

1. [Releases](../../releases)에서 `chess-review-extension.zip`을 받아 압축을 푼다. 폴더는 지우지 않을 곳에 둔다.
2. 주소창에 `chrome://extensions` 를 입력하고 오른쪽 위 **개발자 모드**를 켠다.
3. **압축해제된 확장 프로그램을 로드합니다**를 눌러 그 폴더(안에 `manifest.json`이 있는 폴더)를 고른다.
4. chess.com에서 끝난 게임을 열면 오른쪽에 패널이 뜬다.

새 버전으로 바꿀 때는 폴더를 덮어쓰고 `chrome://extensions`에서 새로고침(↻)을 누른다.

## 설치 (맥 Safari)

Xcode가 필요하다. 저장소를 받은 뒤:

```bash
./build-safari.sh
```

```bash
open ~/Applications/ChessReview.app
```

그다음 Safari 설정 > 확장에서 **체스 복기**를 켜고, chess.com 접근을 허용한다.
`extension/` 안의 코드를 고치면 `./build-safari.sh` 를 다시 돌려야 반영된다.
키체인에 Apple Development 인증서가 없으면 임시 서명으로 빌드되고, 그때는 Safari 개발자 메뉴에서 "서명되지 않은 확장 프로그램 허용"을 켜야 한다.

## 쓰는 법

- chess.com에서 게임이 끝나거나 끝난 게임 페이지를 열면 오른쪽에 패널이 뜨고 분석이 자동으로 시작된다.
- `닫기`를 누르면 오른쪽 가장자리 위쪽의 `복기` 탭으로 줄어든다. 패널은 숨겨질 뿐이라 다시 열면 보던 자리와 분석 결과가 그대로다.
- 계산한 것은 기억한다. 한 번 본 포지션의 엔진 추천은 다시 계산하지 않고, 끝난 전체 분석은 게임별로 저장해(최근 30판) 같은 게임을 다시 열면 바로 보여 준다.
- 기보는 chess.com이 주는 게임 기록(`/callback/live|daily/game/번호`)에서 받고, 번호가 없는 봇 대국 등은 화면의 수 목록을 읽는다.
- 도구 막대 아이콘을 누르면 패널이 열리고 닫힌다. 끝난 게임이 없는 chess.com 페이지에서는 기보 입력 화면으로 열린다. 대국 중에는 열리지 않는다.
- **링크로 복기**: chess.com 밖의 아무 탭에서 도구 막대 아이콘을 누르면 분석기가 새 탭으로 열린다. 입력 칸에 끝난 게임의 링크나 PGN을 붙여넣고 `분석 시작`을 누른다.
  - lichess: `lichess.org/AbCd1234`(대국자용 12자 주소, `/black` 붙은 주소도 됨), 대회 중계·스터디의 한 판 링크.
  - chess.com: `chess.com/game/live/번호`, `/game/daily/번호`, 분석 화면 주소. 번호로 바로 못 받으면 그 게임을 둔 사람의 chess.com 이름을 묻고, 공식 공개 API의 월별 기록에서 찾는다(이름은 기억됨). 공개 기록은 게임이 끝나고 올라오기까지 시간이 걸릴 수 있다.
  - 끝나지 않은 게임은 받지 않는다.
- 판에서 기물을 직접 옮길 수 있다(끌어다 놓기, 또는 기물 → 칸 차례로 누르기). 본 기보와 다른 수를 두면 변화수로 갈라지고, 그 포지션을 엔진이 바로 평가한다. 승격은 퀸으로 한다.
- `엔진 추천`에 지금 포지션의 좋은 수순 3줄이 뜨고, 그 첫 수가 판에 화살표로 그려진다(1순위가 가장 굵고 진함). `화살표` 버튼이나 A 키로 끄고 켠다(기억됨).
- 판 뒤집기는 ⇅ 버튼이나 F 키.
- 엔진 추천 줄을 누르면 그 수순이 변화수로 이어지고 → 키로 따라갈 수 있다. `본 기보로`를 누르면 변화수를 지우고 돌아간다.
- `넓게 / 좁게`로 패널 너비를 두 단계로 바꾼다(기억됨). `소리 켬 / 끔`으로 기물 놓는 소리를 끈다.
- 방향키 ← → 로 수를 넘기고, ↑ ↓ 로 처음·끝으로 간다. `실수 ▶` 로 다음 실수로 건너뛴다. 패널이 떠 있는 동안에는 chess.com 페이지에서 누른 방향키도 패널로 간다.

## 판정 기준

평가값(센티폰)을 승률로 바꾼 뒤, 둔 쪽 승률이 얼마나 떨어졌는지로 나눈다.

| 하락폭 | 판정 |
| --- | --- |
| 엔진 1순위와 같은 수 | 최선 ★ |
| 5%p 이상 | 부정확 ?! |
| 10%p 이상 | 실수 ? |
| 20%p 이상 | 블런더 ?? |

분석은 두 번 돈다. 먼저 전체를 depth 14로 훑고, 실수로 보이는 수의 앞뒤 포지션만 depth 20(최대 3초)으로 다시 본다.
정확도는 수별 정확도(Lichess 공식)의 단순 평균이라 chess.com·Lichess 수치와 조금 다를 수 있다.

## 폴더

| 경로 | 내용 |
| --- | --- |
| `extension/` | 확장 본체. Safari 프로젝트가 이 폴더를 그대로 참조한다 |
| `extension/content.js` | chess.com 페이지에서 게임 종료를 감지하고 기보를 받는다. 사이트에 기대는 코드는 전부 여기 |
| `extension/panel/` | 분석 화면. 확장 없이 일반 웹페이지로도 열린다 |
| `extension/panel/analysis.js` | 기보 파싱, 승률 변환, 수 판정, 2단계 분석 |
| `extension/panel/remote.js` | 게임 링크 해석, lichess·chess.com에서 끝난 게임 기보 받기 |
| `safari/` | `safari-web-extension-converter` 가 만든 Xcode 프로젝트 |
| `dev/mock-chesscom.html` | chess.com 수 목록을 흉내 낸 시험용 페이지 |

## 개발

```bash
python3 -m http.server 8794
```

- 분석기만: `http://localhost:8794/extension/panel/index.html`
- 종료 감지 흐름: `http://localhost:8794/dev/mock-chesscom.html`

chess.com이 개편돼서 패널이 안 뜨면 `extension/content.js` 맨 위의 `SELECTORS` 를 실제 페이지에 맞게 고친다.

## 라이선스

GPL-3.0-or-later ([LICENSE](LICENSE)). 아래를 포함한다.

| 포함된 것 | 위치 | 라이선스 |
| --- | --- | --- |
| Stockfish 19 lite (WASM, [nmrugg/stockfish.js](https://github.com/nmrugg/stockfish.js)) | `extension/panel/vendor/` | GPLv3 |
| [chess.js](https://github.com/jhlywa/chess.js) 1.4.0 | `extension/panel/vendor/` | BSD-2-Clause |
| cburnett 기물 그림 ([lichess](https://github.com/lichess-org/lila)) | `extension/panel/pieces/`, 묶음은 `pieces.js` (`python3 dev/make-pieces.py` 로 다시 만든다) | GPLv2+ |
| lichess sfx 소리 (Enigmahack) | `extension/panel/sounds/` | AGPLv3+ |
