#!/bin/bash
# Safari 확장 앱을 빌드해서 ~/Applications 에 넣는다.
# 키체인에 "Apple Development" 인증서가 있으면 그걸로 서명하고(확장이 계속 켜져 있음),
# 없으면 임시 서명으로 빌드한다(Safari 개발자 메뉴에서 "서명되지 않은 확장 허용" 필요).
set -euo pipefail

cd "$(dirname "$0")/safari/ChessReview"

TEAM=$(security find-certificate -a -c "Apple Development" -p 2>/dev/null \
  | openssl x509 -noout -subject 2>/dev/null \
  | sed -E 's/.*OU ?= ?([A-Z0-9]+).*/\1/' || true)

if [ -n "$TEAM" ]; then
  echo "Apple Development 인증서로 서명합니다."
  SIGN=(CODE_SIGN_STYLE=Manual "CODE_SIGN_IDENTITY=Apple Development" "DEVELOPMENT_TEAM=$TEAM" PROVISIONING_PROFILE_SPECIFIER=)
else
  echo "개발 인증서가 없어 임시 서명으로 빌드합니다."
  SIGN=(CODE_SIGN_STYLE=Manual CODE_SIGN_IDENTITY=- DEVELOPMENT_TEAM=)
fi

xcodebuild -project ChessReview.xcodeproj -scheme ChessReview -configuration Release \
  -derivedDataPath ../build "${SIGN[@]}" build | grep -E "error|BUILD" || true

APP="../build/Build/Products/Release/ChessReview.app"
[ -d "$APP" ] || { echo "빌드 실패"; exit 1; }

mkdir -p "$HOME/Applications"
rm -rf "$HOME/Applications/ChessReview.app"
cp -R "$APP" "$HOME/Applications/"

# 빌드 폴더에 남은 앱도 Safari가 확장으로 잡아서 목록에 두 개가 뜬다. 등록을 풀고 지운다.
LSREG=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister
BUILT="$(cd "$(dirname "$APP")" && pwd)/ChessReview.app"
LOOSE="$(dirname "$BUILT")/ChessReview Extension.appex"
pluginkit -r "$BUILT/Contents/PlugIns/ChessReview Extension.appex" 2>/dev/null || true
pluginkit -r "$LOOSE" 2>/dev/null || true
"$LSREG" -u "$BUILT" 2>/dev/null || true
rm -rf "$BUILT" "$LOOSE"
pluginkit -a "$HOME/Applications/ChessReview.app/Contents/PlugIns/ChessReview Extension.appex" 2>/dev/null || true
"$LSREG" -f "$HOME/Applications/ChessReview.app" 2>/dev/null || true

# 앱을 새로 넣으면 한 번 실행하기 전까지 Safari 확장 목록에서 빠진다. 뒤에서 실행해 등록을 확인하고 닫는다.
registered() { pluginkit -mA -p com.apple.Safari.web-extension 2>/dev/null | grep "com.hyun7user.ChessReview.Extension" >/dev/null; }
pkill -x ChessReview 2>/dev/null || true
for _ in 1 2 3 4 5 6 7 8 9 10; do pgrep -x ChessReview >/dev/null || break; sleep 0.5; done
OK=
for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do
  # 막 꺼진 직후에는 실행이 실패할 수 있어, 켜질 때까지 다시 시도한다.
  pgrep -x ChessReview >/dev/null || open -g "$HOME/Applications/ChessReview.app" 2>/dev/null || true
  sleep 1
  if pgrep -x ChessReview >/dev/null && registered; then OK=1; break; fi
done
sleep 1
pkill -x ChessReview 2>/dev/null || true

echo "설치됨: $HOME/Applications/ChessReview.app"
if [ -n "$OK" ]; then
  echo "Safari에 등록됨. chess.com 탭을 새로고침하세요. 안 뜨면 Safari 설정 > 확장에서 '체스 복기'와 chess.com 허용을 확인하세요."
else
  echo "주의: Safari에 등록되지 않았습니다. ChessReview.app을 직접 한 번 실행해 주세요."
  exit 1
fi
