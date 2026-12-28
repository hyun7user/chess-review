#!/usr/bin/env python3
"""
체순이(Chesuni) 사전 생성 한국어 보이스 팩 빌더.
Supertone Supertonic (무료 로컬 ONNX TTS, F4 여성 화자)로 투트랙(순한맛/매운맛)
음성 클립을 생성하고 ffmpeg로 경량 MP3(48kbps, 24kHz mono, 앞뒤 무음 제거)로 변환한다.

실행 예:
  uv run --python 3.12 --with supertonic dev/build-voices.py
  uv run --python 3.12 --with supertonic dev/build-voices.py --voice F2
"""

import argparse
import os
import subprocess
import tempfile
from pathlib import Path
from supertonic import TTS

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "extension" / "panel" / "characters" / "chesuni" / "voices"

# id -> (대사 텍스트, speed)
CLIPS = {
    # ---------- 순한맛 (mild) ----------
    "mild/brilliant_1": ("와 쩔어요! 기물을 희생하는 진짜 탁월한 수예요!", 1.06),
    "mild/brilliant_2": ("우와, 이건 완전 교과서에 실릴 만한 탁월한 수예요!", 1.05),
    "mild/brilliant_rook": ("우와, 룩을 희생했어요! 정말 멋진 전술이에요!", 1.07),
    "mild/brilliant_queen": ("잠깐, 퀸을 희생했다고요? 대단해요, 완전 탁월해요!", 1.06),
    "mild/great_1": ("이 국면에서 딱 하나뿐인 유일수를 정확히 찾아냈어요!", 1.05),
    "mild/great_2": ("오, 정말 중요한 유일수예요! 흐름을 멋지게 잡았어요.", 1.05),
    "mild/best_1": ("딱 엔진이 추천한 최선수예요! 흐름 아주 깔끔해요.", 1.05),
    "mild/best_2": ("정확한 최선수예요! 아주 잘 두고 있어요.", 1.05),
    "mild/excellent_1": ("최선에 거의 근접한 아주 탄탄한 수예요.", 1.04),
    "mild/good_1": ("무난하고 안정적으로 국면을 잘 이어가고 있어요.", 1.04),
    "mild/book_1": ("정석 이론대로 아주 깔끔하게 전개하고 있어요.", 1.04),
    "mild/tricky_1": ("최선은 아니지만 상대가 막기 꽤 까다로운 수예요!", 1.06),
    "mild/inaccuracy_1": ("조금 아쉬운 수예요. 더 탄탄한 대안이 있었어요.", 1.03),
    "mild/mistake_1": ("앗, 흐름이 기우는 실수예요. 상대 응수를 조심해야 해요.", 1.03),
    "mild/miss_1": ("아까워요! 승기를 잡을 수 있는 좋은 기회를 놓쳤어요.", 1.05),
    "mild/blunder_1": ("큰일 났어요! 승부가 크게 기우는 블런더예요.", 1.04),
    "mild/blunder_2": ("앗, 이건 너무 치명적인 블런더예요! 다음엔 꼭 조심해요.", 1.04),
    "mild/mate_1": ("체크메이트! 축하해요, 정말 깔끔하게 마무리했어요!", 1.07),
    "mild/stalemate_1": ("어어, 스테일메이트로 무승부가 됐어요!", 1.04),
    "mild/opening_london": ("오, 런던 시스템이네요! 난 런던 좋은데!", 1.06),
    "mild/opening_french": ("프렌치 디펜스! 난 프렌치 좋은데!", 1.06),
    "mild/opening_carokann": ("카로칸 디펜스네요! 난 카로칸 좋은데!", 1.06),
    "mild/opening_sicilian": ("시실리안 디펜스! 난 시실리안 좋은데!", 1.06),
    "mild/train_correct": ("정답이에요! 역시 최선수를 딱 찾으시네요!", 1.07),
    "mild/train_wrong": ("앗, 아쉬워요! 다른 더 좋은 수를 찾아볼까요?", 1.04),
    "mild/train_hint": ("여기를 한번 눈여겨보세요! 이 기물이 핵심이에요.", 1.04),

    # ---------- 매운맛 (spicy / 체갤풍) ----------
    "spicy/brilliant_1": ("와 미쳤다! 기물을 그냥 던져버리네? 이게 고수지!", 1.08),
    "spicy/brilliant_2": ("와 쩔어요! 이건 진짜 반박 불가 탁월함이네!", 1.08),
    "spicy/brilliant_rook": ("더 룩! 룩을 그냥 던져버리네? 낭만 지렸다!", 1.10),
    "spicy/brilliant_queen": ("잠깐, 퀸을 희생했다고? 와, 오늘 폼 미쳤네!", 1.08),
    "spicy/great_1": ("오, 여기서 이 유일수를 찾네? 못 봤으면 바로 터질 뻔했지!", 1.07),
    "spicy/great_2": ("유일수 정확하게 꽂았네! 이거 하나만 살았어.", 1.06),
    "spicy/best_1": ("깔끔하게 최선! 오늘 엔진 빙의라도 했어?", 1.07),
    "spicy/best_2": ("고수네! 엔진이랑 싱크로율 장난 아닌데?", 1.07),
    "spicy/excellent_1": ("오, 꽤 치는데? 거의 최선급이야.", 1.06),
    "spicy/good_1": ("나쁘지 않은 좋은 수야. 아직 큰 사고는 없네.", 1.05),
    "spicy/book_1": ("정석 이론 구간이야. 아직은 책 보고 두는 느낌이네!", 1.05),
    "spicy/tricky_1": ("최선은 아닌데 상대 입장에선 진짜 까다롭겠는데? 함정 잘 팠다!", 1.07),
    "spicy/inaccuracy_1": ("어라? 거기서 그 수는 살짝 삐끗했는데? 좀 아쉽다.", 1.05),
    "spicy/mistake_1": ("으악, 이건 좀 크다! 눈치 보지 말고 최선수 뒀어야지!", 1.06),
    "spicy/miss_1": ("아까워! 상대가 떠먹여 준 기회를 왜 놓쳐?", 1.07),
    "spicy/blunder_1": ("야 김체붕! 방금 뭐 둔 거야? 이러면 멘탈 나간다고!", 1.07),
    "spicy/blunder_2": ("반박하지 마십시오, 이것이 체평입니다. 너무 큰 블런더야!", 1.06),
    "spicy/mate_1": ("체크메이트! 깔끔하게 컷! 수고했어!", 1.08),
    "spicy/stalemate_1": ("어, 스테일메이트! 이긴 판을 비겨버리네?", 1.05),
    "spicy/opening_london": ("어, 런던? 난 런던 좋은데! 한번 잘 풀어 봐!", 1.07),
    "spicy/opening_french": ("프렌치네? 난 프렌치 좋은데! 단단하게 가자!", 1.07),
    "spicy/opening_carokann": ("카로칸 나왔네! 난 카로칸 좋은데!", 1.07),
    "spicy/opening_sicilian": ("시실리안! 난 시실리안 좋은데! 화끈하게 붙어 봐!", 1.07),
    "spicy/train_correct": ("오, 정답! 이번엔 제대로 봤네! 역시 고수야.", 1.08),
    "spicy/train_wrong": ("가짠데요? 다시 한번 제대로 생각해 봐!", 1.07),
    "spicy/train_hint": ("힌트 줄게, 이 칸 기물부터 움직여 봐!", 1.06),
}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--voice", default="F4", choices=["F1", "F2", "F3", "F4", "F5"])
    parser.add_argument("--steps", type=int, default=10)
    args = parser.parse_args()

    print(f"Supertonic 초기화 중 (voice={args.voice}, steps={args.steps})...")
    tts = TTS(auto_download=True)
    style = tts.get_voice_style(voice_name=args.voice)

    total_bytes = 0
    with tempfile.TemporaryDirectory() as tmp:
        for rel, (text, speed) in CLIPS.items():
            out_path = OUT_DIR / f"{rel}.mp3"
            out_path.parent.mkdir(parents=True, exist_ok=True)
            wav_path = os.path.join(tmp, "raw.wav")
            wav, dur = tts.synthesize(text=text, voice_style=style, total_steps=args.steps, speed=speed, lang="ko")
            tts.save_audio(wav, wav_path)
            # 앞뒤 불필요한 무음을 살짝 다듬고 48kbps 24kHz mono MP3로 경량 압축
            subprocess.run(
                [
                    "ffmpeg", "-y", "-loglevel", "error",
                    "-i", wav_path,
                    "-af", "silenceremove=start_periods=1:start_duration=0.02:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_duration=0.05:start_threshold=-45dB,areverse,loudnorm=I=-16:TP=-1.5:LRA=11",
                    "-ac", "1", "-ar", "24000", "-b:a", "48k",
                    str(out_path),
                ],
                check=True,
            )
            sz = out_path.stat().st_size
            total_bytes += sz
            d = float(dur[0]) if hasattr(dur, "__len__") else float(dur)
            print(f"  {rel}.mp3 ({d:.2f}s, {sz / 1024:.1f}KB)")

    print(f"완료: 총 {len(CLIPS)}개 클립, 합계 {total_bytes / 1024:.1f}KB ({total_bytes / (1024*1024):.2f}MB)")


if __name__ == "__main__":
    main()
