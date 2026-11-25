#!/usr/bin/env python3
"""Placeholder voice: espeak-ng (bundled lib) -> 24 kHz mono 16-bit WAV. Usage: tts-local.py "text" out.wav"""
import ctypes, sys, wave, os
import espeakng_loader as L
lib = ctypes.cdll.LoadLibrary(str(L.get_library_path()))
rate = lib.espeak_Initialize(2, 0, str(L.get_data_path()).encode(), 0)
lib.espeak_SetVoiceByName(b"cs")
lib.espeak_SetParameter(1, int(os.environ.get("ESPEAK_RATE", "150")), 0)
lib.espeak_SetParameter(3, int(os.environ.get("ESPEAK_PITCH", "45")), 0)
lib.espeak_SetParameter(4, 30, 0)
samples = bytearray()
CB = ctypes.CFUNCTYPE(ctypes.c_int, ctypes.POINTER(ctypes.c_short), ctypes.c_int, ctypes.c_void_p)
def cb(wav, n, ev):
    if n > 0: samples.extend(ctypes.string_at(wav, n * 2))
    return 0
c = CB(cb); lib.espeak_SetSynthCallback(c)
text = sys.argv[1].encode("utf-8")
lib.espeak_Synth(text, len(text) + 1, 0, 0, 0, 1, None, None)
lib.espeak_Synchronize()
tmp = sys.argv[2] + ".raw.wav"
with wave.open(tmp, "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes(bytes(samples))
os.execvp("ffmpeg", ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", tmp, "-ac", "1", "-ar", "24000", "-af", "apad=pad_dur=0.15", "-f", "wav", sys.argv[2]])
