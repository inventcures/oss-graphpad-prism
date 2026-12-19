#!/usr/bin/env python3
"""Generate Gemini Sulafat TTS narration clips for the 5 Fieldglass Studio 3b1b scenes.

Reads GEMINI_API_KEY in memory from the configured .env path (never prints or logs secrets).
Outputs:
  - /tmp/fg_audio/s1.wav .. /tmp/fg_audio/s5.wav
  - /tmp/fg_audio/timings.json  (exact durations in seconds per scene)
"""

import base64
import json
import os
import re
import sys
import urllib.error
import urllib.request
import wave

ENV_PATH = os.environ.get(
    "FIELDGLASS_ENV_PATH",
    "/home/tp53/Documents/work_AA/grants/hcc-shirley-salins-kmc-manipal/.env",
)
OUT_DIR = "/tmp/fg_audio"
VOICE_NAME = "Sulafat"
MODELS = ["gemini-2.5-flash-preview-tts", "gemini-2.5-pro-preview-tts"]

SCENES = [
    (
        "s1",
        "Most biology papers summarize experiments with opaque bar charts. "
        "Look closer: behind three neat bars sit one hundred and eight cells from just three independent experiments. "
        "Treating every cell as independent is pseudoreplication.",
    ),
    (
        "s2",
        "Fieldglass Studio makes SuperPlots effortless. "
        "Individual cells stay softly visible and color-coded by experiment, "
        "while one-way ANOVA and Tukey intervals test strictly on the three true biological replicates.",
    ),
    (
        "s3",
        "In pharmacology, drug potency spans orders of magnitude. "
        "Fieldglass fits four-parameter logistic curves in log-ten space, "
        "guaranteeing strictly positive asymmetric IC50 confidence bounds—"
        "and uses an extra sum-of-squares F-test to quantify a fourteen-point-three-fold resistance shift.",
    ),
    (
        "s4",
        "For survival studies, Kaplan-Meier curves pair censoring ticks and an aligned number-at-risk table "
        "with Greenwood log-log confidence bands that never leak outside zero to one.",
    ),
    (
        "s5",
        "One verified, offline-first engine powers Nature-ready vector figures, "
        "Saloni-inspired science communication, a Socratic Reviewer, "
        "and a zero-dependency MCP server for AI agents. "
        "Try Fieldglass Studio right in your browser.",
    ),
]


def load_gemini_key(env_path):
    if os.environ.get("GEMINI_API_KEY"):
        return os.environ["GEMINI_API_KEY"].strip()
    if not os.path.exists(env_path):
        raise RuntimeError(f"Env file not found: {env_path}")
    with open(env_path, "r", encoding="utf-8") as f:
        for line in f:
            s = line.strip()
            if s.startswith("GEMINI_API_KEY="):
                val = s.split("=", 1)[1].strip().strip('"').strip("'")
                if val:
                    return val
    raise RuntimeError("GEMINI_API_KEY not found in .env")


def call_tts(api_key, model, text):
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    payload = {
        "contents": [
            {
                "parts": [
                    {
                        "text": (
                            "Read the following science explainer narration aloud in a calm, warm, "
                            "clear, slightly inquisitive documentary tone (like 3Blue1Brown). "
                            "Do not add extra words:\n\n" + text
                        )
                    }
                ]
            }
        ],
        "generationConfig": {
            "responseModalities": ["AUDIO"],
            "speechConfig": {
                "voiceConfig": {
                    "prebuiltVoiceConfig": {
                        "voiceName": VOICE_NAME,
                    }
                }
            },
        },
    }
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        body = json.loads(resp.read().decode("utf-8"))
    candidates = body.get("candidates") or []
    if not candidates:
        raise RuntimeError(f"No candidates returned by {model}")
    parts = candidates[0].get("content", {}).get("parts") or []
    for part in parts:
        inline = part.get("inlineData") or part.get("inline_data")
        if inline and inline.get("data"):
            mime = inline.get("mimeType") or inline.get("mime_type") or "audio/L16;rate=24000"
            raw = base64.b64decode(inline["data"])
            return raw, mime
    raise RuntimeError(f"No inline audio data returned by {model}")


def write_wav(path, raw, mime):
    if raw[:4] == b"RIFF":
        with open(path, "wb") as f:
            f.write(raw)
    else:
        rate_match = re.search(r"rate=(\d+)", mime)
        rate = int(rate_match.group(1)) if rate_match else 24000
        with wave.open(path, "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)  # 16-bit signed PCM
            wf.setframerate(rate)
            wf.writeframes(raw)
    with wave.open(path, "rb") as wf:
        return wf.getnframes() / float(wf.getframerate())


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    api_key = load_gemini_key(ENV_PATH)

    selected_model = None
    timings = {}

    for scene_id, script in SCENES:
        models_to_try = [selected_model] if selected_model else MODELS
        last_err = None
        for model in models_to_try:
            try:
                raw, mime = call_tts(api_key, model, script)
                selected_model = model
                wav_path = os.path.join(OUT_DIR, f"{scene_id}.wav")
                dur = write_wav(wav_path, raw, mime)
                timings[scene_id] = round(dur, 3)
                print(f"[{model}] {scene_id}.wav -> {dur:.2f}s ({mime})")
                last_err = None
                break
            except urllib.error.HTTPError as e:
                err_text = e.read().decode("utf-8", errors="ignore")[:300]
                last_err = f"HTTP {e.code} on {model}: {err_text}"
                print(f"Warn: {last_err}", file=sys.stderr)
            except Exception as e:
                last_err = f"{type(e).__name__} on {model}: {e}"
                print(f"Warn: {last_err}", file=sys.stderr)
        if last_err is not None:
            print(f"FATAL: Failed generating {scene_id}: {last_err}", file=sys.stderr)
            sys.exit(1)

    timings_path = os.path.join(OUT_DIR, "timings.json")
    with open(timings_path, "w", encoding="utf-8") as f:
        json.dump(
            {"voice": VOICE_NAME, "model": selected_model, "durations": timings},
            f,
            indent=2,
        )
    total = sum(timings.values())
    print(f"Saved {timings_path} (total speech: {total:.2f}s, voice: {VOICE_NAME}, model: {selected_model})")


if __name__ == "__main__":
    main()
