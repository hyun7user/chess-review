# 체스 복기 (Chess Review)

chess.com에서 게임이 끝나면 바로 옆에 패널을 띄워 Stockfish로 복기해 주는 브라우저 확장.
수마다 승률을 분석해 11단계로 판정하고, 한국어 코치 해설과 대신 둬야 했던 수·응징 수순을 보여 준다.
오프닝 이름은 Lichess ECO 오프닝 DB에서 찾고, 예상 레이팅·국면별 정확도·핵심 순간을 한눈에 정리하며, 내 실수만 골라 다시 둬 보는 훈련 모드도 들어 있다.
chess.com·lichess의 끝난 게임 링크나 PGN을 붙여넣거나, 아이디로 최근 대국을 불러와 복기할 수도 있다.
Chrome·Edge·Whale·Brave와 맥 Safari에서 쓸 수 있다. 분석은 전부 브라우저 안에서 돌고, 기보를 받아 올 때 말고는 어디에도 요청하지 않는다.

*A browser extension that opens a Stockfish review panel next to a finished chess.com game: 11-tier move classification, Korean coach explanations, punish lines, opening identification via the Lichess ECO database, estimated rating and phase accuracy, key moments, mistake training, and annotated PGN export. Runs fully in the browser. Finished games only.*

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
키체인에 Apple Developer 인증서가 없으면 임시 서명으로 빌드되고, 그때는 Safari 개발자 메뉴에서 "서명되지 않은 확장 프로그램 허용"을 켜야 한다.

## 쓰는 법

### 복기 시작하기

- chess.com에서 게임이 끝나거나 끝난 게임 페이지를 열면 오른쪽에 패널이 뜨고 분석이 자동으로 시작된다.
- `닫기`를 누르면 오른쪽 가장자리 위쪽의 `복기` 탭으로 줄어든다. 패널은 숨겨질 뿐이라 다시 열면 보던 자리와 분석 결과가 그대로다.
- 계산한 것은 기억한다. 한 번 본 포지션의 엔진 추천은 다시 계산하지 않고, 끝난 전체 분석은 게임별로 저장해(최근 30판) 같은 게임을 다시 열면 선택한 깊이 이상의 결과만 재사용한다. 더 깊은 분석을 선택했다면 다시 계산한다.
- 기보는 chess.com이 주는 게임 기록(`/callback/live|daily/game/번호`)에서 받고, 번호가 없는 봇 대국 등은 화면의 수 목록을 읽는다.
- 도구 막대 아이콘을 누르면 패널이 열리고 닫힌다. 끝난 게임이 없는 chess.com 페이지에서는 기보 입력 화면으로 열린다. 대국 중에는 열리지 않는다.
- **링크 / PGN으로 복기**: 입력 칸에 끝난 게임의 링크나 PGN을 붙여넣고 `분석 시작`을 누른다.
  - lichess: `lichess.org/AbCd1234`(대국자용 12자 주소, `/black` 붙은 주소도 됨), 대회 중계·스터디의 한 판 링크.
  - chess.com: `chess.com/game/live/번호`, `/game/daily/번호`, 분석 화면 주소. 번호로 바로 못 받으면 그 게임을 둔 사람의 chess.com 이름을 묻고, 공개 API의 월별 기록에서 찾는다(이름은 기억됨). 공개 기록은 게임이 끝나고 올라가기까지 시간이 걸릴 수 있다.
  - 직접 입력한 PGN에는 최종 결과(`1-0`, `0-1`, `1/2-1/2`)가 필요하다. 체크메이트, 스테일메이트, 기물 부족은 결과가 없어도 판에서 확인한다. 진행 중 표시(`*`)가 있는 PGN은 받지 않는다.
  - 예시 버튼으로 오페라 게임이나 실수·전술이 많은 예시 기보를 바로 넣어 볼 수 있다.
- **아이디로 최근 대국 불러오기**: 불러오기 화면의 `아이디로 최근 대국` 탭에서 사이트(chess.com / lichess)와 사용자 아이디를 넣고 `불러오기`를 누르면 끝난 최근 대국 목록이 뜬다. 한 판을 고르면 바로 분석한다.
- 최근 복기한 게임은 불러오기 화면 아래에 남고, 눌러서 다시 열거나 `기록 비우기`로 지운다.

### 복기 화면

- **11단계 수 판정 (체스닷컴 스타일)**: 탁월함 `!!` · 유일수 `!` · 최선 `★` · 우수함 · 좋은 수 · 이론수 `📖` · 까다로움 `!?` · 부정확 `?!` · 실수 `?` · 놓침 `✕` · 블런더 `??`. 판 위 배지, 현재 수 카드, 수 목록 색, 요약표가 모두 같은 색 체계를 쓴다.
- **한국어 코치 해설**: 지금 수가 왜 좋거나 나빴는지, 대신 둬야 했던 최선수와 이어지는 응징 수순을 풀어서 보여 준다. 최선수 버튼을 누르면 그 수를 대신 둬 보고 이어지는 수순을 따라갈 수 있다.
- **오프닝 표시**: Lichess ECO 오프닝 DB로 오프닝 이름과 ECO 코드를 찾고, 이론 범위 안의 수는 `이론수`로 판정한다.
- 판에서 기물을 직접 옮길 수 있다(끌어다 놓기, 또는 기물 → 칸 차례로 누르기). 본 기보와 다른 수를 두면 변화수로 갈라지고, 그 포지션을 엔진이 바로 평가한다.
- **승격 선택**: 폰이 끝 줄에 닿으면 퀸·룩·비숍·나이트 중 고를 수 있는 선택 창이 뜬다.
- **엔진 추천**에 지금 포지션의 좋은 수순이 설정한 줄 수만큼(1~3줄) 뜨고, 그 첫 수가 판에 화살표로 그려진다(1순위가 가장 굵고 진함). `화살표` 버튼이나 A 키로 끄고 켠다(기억됨). 추천 줄을 누르면 그 수순이 변화수로 이어지고 → 키로 따라갈 수 있다. `본 기보로`를 누르면 변화수를 지우고 돌아간다.
- **상대 위협 보기**: `위협` 버튼이나 T 키로 지금 둘 차례인 쪽이 당할 위협을 화살표로 본다.
- **판 표시**: 오른쪽 클릭으로 칸 강조, 오른쪽 클릭 드래그로 화살표를 그린다(Shift 빨강 · Alt 파랑 · Ctrl/Cmd 노랑, 기본 초록). 왼쪽 클릭으로 표시를 지운다.
- **판 뒤집기**: ⇅ 버튼이나 F 키.
- **자동 재생**: ⏯ 버튼이나 Space 키로 수를 자동으로 넘긴다.
- **평가 막대와 승률 그래프**: 평가 막대에 백 승률이 보이고, 그래프에 마우스를 올리면 그 수의 평가가 뜬다. 실수 지점이 색으로 표시되고 클릭하면 그 수로 간다.
- **요약 탭**: 백·흑의 정확도, 예상 레이팅, ACPL, 오프닝/미들게임/엔드게임 국면별 정확도, 11단계 판정 분포표, 핵심 순간을 모아 보여 준다. 예상 레이팅은 정확도와 실수 규모로 계산한 참고용 추정치다.
- **실수 훈련 탭**: 실수·놓침·블런더로 판정된 수만 모아 다시 둬 보는 훈련을 한다. 전체/백/흑 중 고르고, 판에서 직접 수를 두거나 `힌트`(출발 칸 강조), `정답 보기`, `다시 시도`, `다음 실수`를 쓴다. 정답을 맞히면 다음 문제로 넘어가고 진행률을 보여 준다.
- **내보내기**: 요약 탭에서 주석 PGN 복사·PGN 저장, 현재 FEN 복사, Lichess 분석 열기를 할 수 있다.

### 설정과 단축키

- `⚙ 설정`에서 판 테마(클래식·우드·블루·슬레이트), 분석 깊이(빠르게·표준·깊게), 엔진 추천 줄 수(1~3줄), 소리 켬/끔, 현재 게임 다시 분석을 고른다. 고른 값은 기억된다.
- `?` 버튼을 누르면 단축키·마우스 조작 안내가 열린다.
- `넓게 / 좁게`로 패널 너비를 두 단계로 바꾼다(기억됨).
- 방향키 ← → 로 수를 넘기고, ↑ ↓ 로 처음·끝으로 간다. `실수 ▶` 또는 B 키로 다음 실수로 건너뛴다.
- 패널이 떠 있는 동안에는 chess.com 페이지에서 누른 방향키와 Space·F·A·T·B 키도 패널로 간다.

| 키 / 마우스 | 동작 |
| --- | --- |
| `←` / `→` | 이전 수 / 다음 수 |
| `↑` / `↓` | 처음 / 끝으로 |
| `Space` | 자동 재생 켜기/끄기 |
| `F` | 판 뒤집기 |
| `A` | 추천 화살표 켜기/끄기 |
| `T` | 상대 위협 화살표 켜기/끄기 |
| `B` | 다음 실수로 이동 |
| 우클릭 | 칸 강조 |
| 우클릭 드래그 | 화살표 그리기 |
| `Esc` | 열린 창·팝오버 닫기 |

## 판정 기준

평가값(센티폰)을 승률로 바꾼 뒤, 둔 쪽 승률이 얼마나 떨어졌는지로 나눈다.

| 판정 | 표시 | 기준 |
| --- | --- | --- |
| 탁월함 | `!!` | 기물을 내주는 희생으로도 승세를 지키는 최선급 수 |
| 유일수 | `!` | 2순위 수와 차이가 큰 결정적 최선수 |
| 최선 | `★` | 엔진 1순위와 같은 수(또는 하락 0) |
| 우수함 | | 승률 하락 2%p 미만 |
| 좋은 수 | | 승률 하락 2%p 이상 5%p 미만 |
| 이론수 | `📖` | 오프닝 DB 범위 안의 정석 수 |
| 까다로움 | `!?` | 승률 하락 9%p 미만이면서 상대 2순위와 차이가 12%p 이상인 압박 수 |
| 부정확 | `?!` | 승률 하락 5%p 이상 |
| 실수 | `?` | 승률 하락 10%p 이상 |
| 놓침 | `✕` | 상대 실수나 유리한 국면에서 승기를 놓친 수 |
| 블런더 | `??` | 승률 하락 20%p 이상, 또는 메이트 허용 |

- 분석은 전체를 먼저 훑고, 실수로 보이는 수의 앞뒤 포지션은 더 깊게 다시 본다. 깊이는 설정에서 빠르게·표준·깊게 중 고를 수 있다.
- 정확도는 수별 정확도(Lichess 공식)의 평균이라 chess.com·Lichess 수치와 조금 다를 수 있다. ACPL은 최선수와의 센티폰 차이 평균이다.

## 폴더

| 경로 | 내용 |
| --- | --- |
| `extension/` | 확장 본체. Safari 프로젝트가 이 폴더를 그대로 참조한다 |
| `extension/content.js` | chess.com 페이지에서 게임 종료를 감지하고 기보를 받는다. 사이트에 기대는 코드는 전부 여기 |
| `extension/panel/` | 분석 화면. 확장 없이 일반 웹페이지로도 열린다 |
| `extension/panel/analysis.js` | 기보 파싱, 승률 변환, 11단계 수 판정, 2단계 분석, 국면 구분, 요약 통계 |
| `extension/panel/board.js` | 체스판 그리기, 기물 이동, 승격 선택, 화살표·표시, 체크·힌트 강조 |
| `extension/panel/coach.js` | 한국어 코치 해설과 응징 수순 |
| `extension/panel/openings.js` | Lichess ECO 오프닝 DB (CC0) |
| `extension/panel/remote.js` | 게임 링크 해석, lichess·chess.com에서 끝난 게임과 최근 대국 받기 |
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
| [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) ECO 오프닝 DB | `extension/panel/openings.js` | CC0 |
