# Сөздердің уақыты: python3 scripts/words.py input.mp4 kk  -> media/words.txt
import sys, os, subprocess, wave, numpy as np
from faster_whisper import WhisperModel
os.makedirs('media', exist_ok=True)
subprocess.run(['ffmpeg','-v','error','-y','-i',sys.argv[1],'-ar','16000','-ac','1','media/v16.wav'], check=True)
a = np.frombuffer(wave.open('media/v16.wav').readframes(10**9), np.int16).astype('float32')/32768
m = WhisperModel('large-v3', compute_type='int8')
segs, _ = m.transcribe(a, word_timestamps=True, language=sys.argv[2] if len(sys.argv) > 2 else 'kk')
with open('media/words.txt', 'w') as f:
    for s in segs:
        line = f'## {s.start:.2f} {s.text}\n' + ' '.join(f'{w.start:.2f}-{w.end:.2f}:{w.word.strip()}' for w in s.words) + '\n'
        print(line); f.write(line)
