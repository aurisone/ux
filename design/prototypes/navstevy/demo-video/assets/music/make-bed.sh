#!/usr/bin/env bash
# Synthesised ambient pad (sines, slow LFOs), 150 s, normalised to -14 LUFS like a mastered track (the kit mixes it at DEMO_MUSIC_DB), looped with cross-fades. No samples, no third-party rights.
cd "$(dirname "$0")"
ffmpeg -hide_banner -loglevel error -y -f lavfi -i "aevalsrc=0.18*sin(2*PI*110*t)*(0.6+0.4*sin(2*PI*0.05*t))+0.14*sin(2*PI*164.81*t)*(0.6+0.4*sin(2*PI*0.037*t+1))+0.12*sin(2*PI*220*t)*(0.5+0.5*sin(2*PI*0.061*t+2))+0.08*sin(2*PI*329.63*t)*(0.5+0.5*sin(2*PI*0.043*t+3))+0.05*sin(2*PI*440*t)*(0.5+0.5*sin(2*PI*0.029*t)):s=44100:d=150" -af "lowpass=f=900,highpass=f=70,aecho=0.7:0.5:420:0.22,loudnorm=I=-14:TP=-2:LRA=11" -c:a libmp3lame -q:a 3 bed-ambient.mp3
