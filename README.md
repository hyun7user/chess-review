# 체스 복기 (Chess Review)

Chess.com에서 끝난 대국을 열면 브라우저 안의 Stockfish 19가 무료·무제한으로 수를 분석하고 한국어로 해설합니다.

**[최신 버전 다운로드 · Chrome 계열](https://github.com/hyun7user/chess-review/releases/latest/download/chess-review-extension.zip)**　·　[맥 Safari 설치](#설치-맥-safari)　·　[v0.3.4 릴리스 노트](https://github.com/hyun7user/chess-review/releases/tag/v0.3.4)

![체스 복기 v0.3.4 — 16. Qb8+!! 탁월함 판정, 체순이 코치 해설, 엔진 추천 화살표와 승률 그래프](docs/screenshot-0.3.4.jpg)

> **페어플레이 · 로컬 실행** — 진행 중인 대국이나 종료 여부를 확인할 수 없는 대국 화면에서는 복기 패널이 열리지 않습니다. 모든 엔진 분석은 브라우저 로컬(Stockfish 19 WASM)에서 실행되며 로그인 정보나 기보를 외부 서버로 보내지 않습니다. Chess.com과 제휴하지 않은 비공식 오픈소스 확장 프로그램입니다.

## 주요 기능

- **자동 복기 · 다양한 입력**: Chess.com에서 대국이 끝나면 복기 패널이 바로 뜹니다. Chess.com·Lichess 링크, 사용자 아이디 최근 대국 조회, PGN 직접 붙여넣기도 지원합니다.
- **11단계 수 판정 · 한국어 코치**: 탁월함 `!!` · 유일수 `!` · 최선 `★` · 우수함 · 좋은 수 · 이론수 `📖` · 까다로움 `!?` · 부정확 `?!` · 실수 `?` · 놓침 `✕` · 블런더 `??` 판정과 함께 왜 좋은지/나쁜지, 최선수와 상대 응징 수순을 한국어로 풀어 줍니다.
- **체순이 테마 · 투트랙 코치**: 설정에서 소프트 흑백 테마와 체순이 코치(순한맛·매운맛)를 고를 수 있습니다. 16종 상황별 복장·포즈 일러스트가 자동 전환되며, 아바타를 눌러 같은 계열의 포즈를 바꿔 볼 수 있습니다.
- **요약 · 실수 훈련**: 백/흑 정확도, 예상 레이팅, 오프닝·미들·엔드 국면별 정확도, 11단계 판정 분포표, 주석 PGN 내보내기를 제공합니다. **실수 훈련** 탭에서는 내가 실수·놓침·블런더를 낸 수만 모아 직접 다시 둬 볼 수 있습니다.
- **유동 크기 조절 · 반응형**: 패널 왼쪽 테두리를 드래그해 `340px`~`100vw` 사이로 자유롭게 조절하거나, `좁게 · 보통 · 넓게 · 전체` 4단계 프리셋으로 바로 전환할 수 있습니다. 모바일·태블릿·데스크톱 화면 비율 선택도 지원합니다.

## 설치 (Chrome · Edge · Whale · Brave)

1. [chess-review-extension.zip](https://github.com/hyun7user/chess-review/releases/latest/download/chess-review-extension.zip)을 내려받아 원하는 폴더에 압축을 풉니다.
2. 확장 프로그램 관리 화면(`chrome://extensions` 또는 `edge://extensions`)에서 **개발자 모드**를 켭니다.
3. **압축해제된 확장 프로그램을 로드합니다**를 눌러 `manifest.json`이 있는 폴더를 선택합니다.
4. Chess.com에서 끝난 대국을 열어 복기 패널이 뜨는지 확인합니다.

업데이트할 때는 기존 폴더에 새 ZIP을 덮어쓴 뒤 확장 프로그램 관리 화면에서 새로고침(↻)하고, 열어 둔 Chess.com 탭을 새로고침하세요.

## 설치 (맥 Safari)

Xcode가 설치된 맥에서 [v0.3.4 소스 코드](https://github.com/hyun7user/chess-review/archive/refs/tags/v0.3.4.zip)를 내려받아 압축을 푼 뒤 터미널에서 실행합니다.

```bash
./build-safari.sh
open ~/Applications/ChessReview.app
```

Safari 설정 → **확장 프로그램**에서 **체스 복기**를 켜고 Chess.com 접근을 허용하세요. (Apple Development 인증서가 없으면 임시 서명으로 빌드되므로 Safari 개발자 메뉴에서 **서명되지 않은 확장 프로그램 허용**을 켜야 합니다.)

## 단축키 · 조작

| 입력 | 동작 |
| --- | --- |
| `←` / `→`, `↑` / `↓` | 이전·다음 수 / 처음·끝으로 |
| `Space` | 자동 재생 켜기/끄기 |
| `F` / `A` / `T` / `B` | 판 뒤집기 / 추천 화살표 / 상대 위협 / 다음 실수 |
| 우클릭 / 우클릭 드래그 | 칸 강조 / 화살표 그리기 (`Shift` 빨강 · `Alt` 파랑 · `Ctrl/Cmd` 노랑) |
| 왼쪽 테두리 드래그 | 패널 너비 자유 조절 (더블클릭으로 4단계 순환) |
| `Esc` | 열린 창·팝오버 닫기 |

<details>
<summary>세부 안내 (기록 저장 · 판정 기준 · 체순이 커스텀 이미지)</summary>

- **기록 저장**: 최근 분석한 30판, 설정, 조회한 사용자 아이디는 브라우저의 `localStorage`에만 저장됩니다. 불러오기 화면의 **기록 비우기**로 최근 복기 목록을 지울 수 있습니다.
- **분석 방식**: 전체를 먼저 훑은 뒤 실수로 보이는 수 주변을 더 깊게 다시 봅니다. `⚙ 설정`에서 깊이(빠르게·표준·깊게)와 엔진 추천 줄 수(1~3줄)를 고를 수 있습니다.
- **체순이 커스텀 이미지**: `extension/panel/characters/chesuni/` 폴더의 `.webp` 파일 16종(`smug`, `smug_2`, `brilliant`, `brilliant_2`, `brilliant_bishop`, `happy`, `happy_2`, `happy_3`, `book`, `book_2`, `sweat`, `sweat_2`, `miss`, `panic`, `panic_2`, `stalemate`)을 교체하면 원하는 이미지로 바꿀 수 있습니다.

</details>

## 개발

```bash
node --test dev/review.test.mjs          # 회귀 테스트 (40건)
python3 -m http.server 8794 --bind 127.0.0.1
```

- 패널 단독 실행: `http://localhost:8794/extension/panel/index.html`
- Chess.com 종료 감지 목업: `http://localhost:8794/dev/mock-chesscom.html`
- Chess.com 마크업 개편으로 패널이 안 뜨면 `extension/content.js` 상단의 `SELECTORS`를 먼저 확인하세요.

## 라이선스

GPL-3.0-or-later ([LICENSE](LICENSE)).

| 포함된 구성 요소 | 위치 | 라이선스 |
| --- | --- | --- |
| Stockfish 19 lite WASM ([nmrugg/stockfish.js](https://github.com/nmrugg/stockfish.js)) | `extension/panel/vendor/` | GPLv3 |
| [chess.js](https://github.com/jhlywa/chess.js) 1.4.0 | `extension/panel/vendor/` | BSD-2-Clause |
| cburnett 기물 SVG ([lichess-org/lila](https://github.com/lichess-org/lila)) | `extension/panel/pieces/` | GPLv2+ |
| lichess 효과음 (Enigmahack) | `extension/panel/sounds/` | AGPLv3+ |
| [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) ECO 오프닝 DB | `extension/panel/openings.js` | CC0 |
