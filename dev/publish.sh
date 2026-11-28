#!/bin/bash
# 이 폴더(chess-analyzer)만 떼어 공개 저장소(hyun7user/chess-review)의 main 으로 올린다.
# 개발은 work-2 저장소의 add-chess-analyzer 브랜치에서 하고, 공개할 때 이 스크립트를 돌린다.
# 같은 커밋에서는 늘 같은 결과가 나와서, 다시 돌리면 새 커밋만 올라간다.
#   dev/publish.sh            올린다
#   dev/publish.sh --dry      올리지 않고 임시 폴더에 만들어만 본다(경로를 출력)
set -euo pipefail

BRANCH=add-chess-analyzer
REMOTE=https://github.com/hyun7user/chess-review.git

ROOT=$(git rev-parse --show-toplevel)
git -C "$ROOT" branch -f chess-review-split "$(git -C "$ROOT" subtree split --prefix=chess-analyzer "$BRANCH" 2>/dev/null)" >/dev/null

# 작업 폴더를 건드리지 않게 임시 복제본에서 다듬는다.
TMP=$(mktemp -d)
git clone -q --single-branch --branch chess-review-split "$ROOT" "$TMP"
cd "$TMP"
# Xcode 가 파일 머리말에 넣은 "Created by <맥 사용자 이름>" 줄은 공개 기록에서 뺀다.
FILTER_BRANCH_SQUELCH_WARNING=1 git filter-branch -f \
  --tree-filter "find safari -name '*.swift' -exec sed -i '' '/Created by/d' {} + 2>/dev/null || true" \
  chess-review-split >/dev/null

if [ "${1:-}" = "--dry" ]; then
  echo "$TMP"
  exit 0
fi
git push "$REMOTE" chess-review-split:main
rm -rf "$TMP"
