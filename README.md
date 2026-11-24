# 체스 복기

chess.com에서 게임이 끝나면 바로 옆에 패널을 띄워 스톡피쉬로 복기해 주는 Safari 확장.
수마다 승률 변화를 보고 부정확 / 실수 / 블런더를 표시하고, 대신 뒀어야 할 수와 이어지는 수순을 보여 준다.

**끝난 게임 전용이다.** 진행 중인 대국에서는 엔진이 켜지지 않고, 새 대국이 시작되면 패널이 바로 내려간다.
(대국 중 엔진 사용은 chess.com 페어플레이 정책 위반.)

## 폴더

| 경로 | 내용 |
| --- | --- |
| `extension/` | 확장 본체. Safari 프로젝트가 이 폴더를 그대로 참조한다 |
| `extension/content.js` | chess.com 페이지에서 게임 종료를 감지하고 수 목록을 읽는다. 사이트 DOM에 기대는 코드는 전부 여기 |
| `extension/panel/` | 분석 화면. 확장 없이 일반 웹페이지로도 열린다 |
| `extension/panel/analysis.js` | 기보 파싱, 승률 변환, 수 판정, 2단계 분석 |
| `extension/panel/vendor/` | Stockfish 19 lite (WASM, GPLv3), chess.js 1.4.0 (BSD-2) |
| `extension/panel/pieces/` | cburnett 기물 그림 원본 (lichess 저장소, GPLv2+). 화면은 이걸 묶은 `pieces.js` 를 쓴다. 그림을 바꾸면 `python3 dev/make-pieces.py` |
| `safari/` | `safari-web-extension-converter` 가 만든 Xcode 프로젝트 |
| `dev/mock-chesscom.html` | chess.com 수 목록을 흉내 낸 시험용 페이지 |

## 설치 (맥 Safari)

```bash
./build-safari.sh
```

```bash
open ~/Applications/ChessReview.app
```

그다음 Safari 설정 > 확장에서 **체스 복기**를 켜고, chess.com 접근을 허용한다.
`extension/` 안의 코드를 고치면 `./build-safari.sh` 를 다시 돌려야 반영된다.

## 쓰는 법

- chess.com에서 게임이 끝나거나 끝난 게임 페이지를 열면 오른쪽에 패널이 뜨고 분석이 자동으로 시작된다.
- `닫기`를 누르면 오른쪽 가장자리 위쪽의 `복기` 탭으로 줄어든다. 패널은 숨겨질 뿐이라 다시 열면 보던 자리와 분석 결과가 그대로다.
- 계산한 것은 기억한다. 한 번 본 포지션의 엔진 추천은 다시 계산하지 않고, 끝난 전체 분석은 게임별로 저장해(최근 30판) 같은 게임을 다시 열면 바로 보여 준다.
- 기보는 chess.com이 주는 게임 기록(`/callback/live|daily/game/번호`)에서 받고, 번호가 없는 봇 대국 등은 화면의 수 목록을 읽는다.
- 도구 막대 아이콘을 누르면 패널이 열리고 닫힌다. 끝난 게임이 없는 chess.com 페이지에서는 PGN을 직접 붙여넣는 화면으로 열린다. 대국 중에는 열리지 않는다.
- 판에서 기물을 직접 옮길 수 있다(끌어다 놓기, 또는 기물 → 칸 차례로 누르기). 본 기보와 다른 수를 두면 변화수로 갈라지고, 그 포지션을 엔진이 바로 평가한다. 승격은 퀸으로 한다.
- `엔진 추천`에 지금 포지션의 좋은 수순 3줄이 뜬다. 누르면 그 수순이 변화수로 이어지고 → 키로 따라갈 수 있다. `본 기보로`를 누르면 변화수를 지우고 돌아간다.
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

## 개발

저장소 루트의 `.claude/launch.json` 에 `chess-analyzer` 미리보기(포트 8794)가 있다.

- 분석기만: `http://localhost:8794/extension/panel/index.html`
- 종료 감지 흐름: `http://localhost:8794/dev/mock-chesscom.html`

chess.com이 개편돼서 패널이 안 뜨면 `extension/content.js` 맨 위의 `SELECTORS` 를 실제 페이지에 맞게 고친다.
