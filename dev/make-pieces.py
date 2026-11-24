#!/usr/bin/env python3
"""pieces/*.svg 를 한 파일(pieces.js)에 넣는다.

기물 그림을 파일 주소로 불러오면 Safari 에서 일부(퀸)가 막혀 깨진 그림으로 나왔다.
주소 요청이 아예 없도록 그림을 코드 안에 넣어 data: 주소로 쓴다.
SVG 를 바꾸면 이 스크립트를 다시 돌린다:  python3 dev/make-pieces.py
"""
import json
import pathlib
import urllib.parse

root = pathlib.Path(__file__).resolve().parent.parent / "extension" / "panel"
out = {}
for path in sorted((root / "pieces").glob("*.svg")):
    svg = path.read_text(encoding="utf-8").strip()
    out[path.stem] = "data:image/svg+xml;charset=utf-8," + urllib.parse.quote(svg, safe="")

body = "// dev/make-pieces.py 가 만든 파일. 직접 고치지 않는다.\n// 원본: pieces/*.svg (cburnett, lichess 저장소, GPLv2+)\n"
body += "export const PIECES = " + json.dumps(out, indent=2) + ";\n"
(root / "pieces.js").write_text(body, encoding="utf-8")
print("pieces.js:", len(out), "개")
