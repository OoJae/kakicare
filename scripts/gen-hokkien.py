#!/usr/bin/env python3
"""
AI-generated Hokkien phrase bank (DECISIONS H1, user-confirmed 2026-07-28).

Uses Meta MMS-TTS Min Nan (facebook/mms-tts-nan, VITS, CC-BY-NC — hackathon
demo use, disclosed) fed with the Tai-lo/POJ romanization already present in
data/audio/hokkien/manifest.json. Writes WAVs to apps/web/public/audio/hokkien/
and prints a duration table; the manifest is updated separately.

  python3 scripts/gen-hokkien.py
"""
import json
import re
import sys
import warnings

warnings.filterwarnings("ignore")

import scipy.io.wavfile as wavfile  # noqa: E402
import torch  # noqa: E402
from transformers import VitsModel, VitsTokenizer  # noqa: E402

MANIFEST = "data/audio/hokkien/manifest.json"
OUT_DIR = "apps/web/public/audio/hokkien"

print("loading facebook/mms-tts-nan …", flush=True)
tokenizer = VitsTokenizer.from_pretrained("facebook/mms-tts-nan")
model = VitsModel.from_pretrained("facebook/mms-tts-nan")
model.eval()

with open(MANIFEST) as f:
    manifest = json.load(f)


def clean_romanization(text: str) -> str:
    # strip tone digits/dashes MMS may not expect? keep diacritics; normalize
    # separators to spaces, drop non-phrase punctuation the model chokes on
    text = text.replace("--", "-")
    text = re.sub(r"[!?！？。，,.]", " ", text)
    return re.sub(r"\s+", " ", text).strip().lower()


results = []
for phrase in manifest["phrases"]:
    text = clean_romanization(phrase["romanization"])
    inputs = tokenizer(text, return_tensors="pt")
    if inputs["input_ids"].shape[-1] == 0:
        print(f"SKIP {phrase['id']}: tokenizer produced no tokens for {text!r}")
        continue
    with torch.no_grad():
        output = model(**inputs).waveform
    wav = output.squeeze().numpy()
    sr = model.config.sampling_rate
    out_path = f"{OUT_DIR}/{phrase['id']}.wav"
    wavfile.write(out_path, sr, wav)
    duration_ms = int(len(wav) / sr * 1000)
    results.append((phrase["id"], out_path, duration_ms))
    print(f"OK   {phrase['id']}: {duration_ms}ms → {out_path}", flush=True)

if not results:
    sys.exit("no clips generated")
print(f"\n{len(results)}/{len(manifest['phrases'])} clips generated at {sr}Hz")
