#!/bin/bash
# 이 폴더(chess-analyzer)만 떼어 공개 저장소(hyun7user/chess-review)의 main 으로 올린다.
# 개발은 work-2 저장소의 add-chess-analyzer 브랜치에서 하고, 공개할 때 이 스크립트를 돌린다.
# 같은 커밋에서는 늘 같은 결과가 나와서, 다시 돌리면 새 커밋만 올라간다.
set -euo pipefail

BRANCH=${1:-add-chess-analyzer}
REMOTE=https://github.com/hyun7user/chess-review.git

cd "$(git rev-parse --show-toplevel)"
git branch -f chess-review-public "$(git subtree split --prefix=chess-analyzer "$BRANCH")"
# Xcode 가 파일 머리말에 넣은 "Created by <맥 사용자 이름>" 줄은 공개 기록에서 뺀다.
FILTER_BRANCH_SQUELCH_WARNING=1 git filter-branch -f \
  --tree-filter "find safari -name '*.swift' -exec sed -i '' '/Created by/d' {} + 2>/dev/null || true" \
  chess-review-public
git push "$REMOTE" chess-review-public:main
