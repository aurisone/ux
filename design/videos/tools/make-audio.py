#!/usr/bin/env python3
"""Voice the inputs the app hears through the fake microphone: the consultation (scene 04) and the voice-edit
instruction (scene 05). Doctor = Lily (same doctor gives the instruction), patient = Bill. Writes 16 kHz mono WAVs.
Usage: tools/make-audio.py   (needs ELEVENLABS_API_KEY and tools/bin/ffmpeg)"""
import json, os, subprocess, tempfile, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
AUDIO = os.path.join(HERE, "..", "assets", "audio")
FFMPEG = os.path.join(HERE, "bin", "ffmpeg")
DOCTOR, PATIENT = "pFZP5JQG7iQjIQuC4Bku", "pqHfZKP75CvOlQylNhV4"
CONSULTATION = [
    (DOCTOR, "Dobrý den, pane Rohlíčku. Jak je na tom koleno po punkci?"),
    (PATIENT, "Lepší, otok zmizel. Bolí jen do schodů."),
    (DOCTOR, "Berete něco na bolest?"),
    (PATIENT, "Ibuprofen, čtyři sta miligramů, jednou denně."),
    (DOCTOR, "Alergie máte?"),
    (PATIENT, "Na penicilin."),
    (DOCTOR, "Koleno je klidné, bez otoku. Závěr: stav po punkci levého kolene, zlepšení. Doporučuji rehabilitaci a kontrolu za šest týdnů."),
]
INSTRUCTION = (DOCTOR, "Posuň alergie na začátek.")


def tts(voice: str, text: str, out: str, seed: int):
    body = {"text": text, "model_id": "eleven_v3", "language_code": "cs", "seed": seed, "voice_settings": {"stability": 0.5, "similarity_boost": 0.85}}
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{voice}?output_format=pcm_16000", method="POST",
                                 headers={"xi-api-key": os.environ["ELEVENLABS_API_KEY"], "Content-Type": "application/json"}, data=json.dumps(body).encode())
    open(out, "wb").write(urllib.request.urlopen(req, timeout=120).read())


def concat(parts: list[str], out: str, gap: float, lead: float, tail: float):
    args = [FFMPEG, "-hide_banner", "-loglevel", "error", "-y"]
    for p in parts:
        args += ["-f", "s16le", "-ar", "16000", "-ac", "1", "-i", p]
    pads = "".join(f"[{i}]apad=pad_dur={gap if i < len(parts) - 1 else tail}[a{i}];" for i in range(len(parts)))
    joined = "".join(f"[a{i}]" for i in range(len(parts)))
    subprocess.run(args + ["-filter_complex", f"{pads}{joined}concat=n={len(parts)}:v=0:a=1,adelay={int(lead * 1000)}[o]", "-map", "[o]", out], check=True)


with tempfile.TemporaryDirectory() as tmp:
    parts = []
    for i, (voice, text) in enumerate(CONSULTATION):
        parts.append(os.path.join(tmp, f"{i:02d}.pcm"))
        tts(voice, text, parts[-1], seed=11)
    concat(parts, os.path.join(AUDIO, "konzultace.wav"), gap=0.35, lead=0.6, tail=0.35)
    tts(*INSTRUCTION, os.path.join(tmp, "instruction.pcm"), seed=7)
    concat([os.path.join(tmp, "instruction.pcm")], os.path.join(AUDIO, "instruction.wav"), gap=0, lead=0.8, tail=2.5)
print("wrote assets/audio/konzultace.wav and instruction.wav")
