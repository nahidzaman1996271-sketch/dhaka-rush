"""Cuts one long recording into lines for the game.

  python tools/voices.py voices/raw/A.mp3 1-9

reads lines 1 to 9 of voices/script.txt, spoken in that order, and writes public/voices/1.mp3 to 9.mp3.
The longest pauses are taken as the breaks between lines, so leave a longer pause there than inside a line.
If that fails, say how many spoken parts each line has:  python tools/voices.py voices/raw/G.ogg 50-55,57 2,1,2,2,4,2,3
"""
import subprocess, sys
import numpy as np
from scipy.signal import butter, sosfiltfilt

source, lines = sys.argv[1], []
for bit in sys.argv[2].split(','):
    ends = [int(n) for n in bit.split('-')]
    lines += range(ends[0], ends[-1] + 1)
RATE, STEP, QUIET, LONGEST_PAUSE, LOUDNESS, PEAK = 48000, 480, -38, 0.38, -17.0, 0.84

raw = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', source, '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True).stdout
sound = np.frombuffer(raw, np.float32).astype(float)
sound = sosfiltfilt(butter(3, 85, 'highpass', fs=RATE, output='sos'), sound)  # takes out rumble
level = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9)
loud = np.array([level(sound[i:i + STEP]) > QUIET for i in range(0, len(sound) - STEP, STEP)])

parts, start = [], None
for n, on in enumerate([*loud, False]):
    if on and start is None: start = n
    if not on and start is not None: parts.append([start, n]); start = None
joined = [parts[0]]
for a, b in parts[1:]:
    if a - joined[-1][1] < 18: joined[-1][1] = b
    else: joined.append([a, b])
strongest = lambda p: max(level(sound[i * STEP:(i + 1) * STEP]) for i in range(*p))
parts = [p for p in joined if p[1] - p[0] > 15 and strongest(p) > -24]  # shorter or softer bits are clicks and breaths

count = len(lines)
pauses = sorted(range(1, len(parts)), key=lambda n: parts[n][0] - parts[n - 1][1], reverse=True)
breaks = sorted(pauses[:count - 1])
if len(sys.argv) > 3:
    sizes = [int(n) for n in sys.argv[3].split(',')]
    if len(sizes) != count or sum(sizes) != len(parts): sys.exit(f'{len(parts)} parts for {count} lines, but got {sizes}')
    breaks = [int(n) for n in np.cumsum(sizes)[:-1]]
if len(breaks) < count - 1: sys.exit(f'found only {len(breaks) + 1} lines, wanted {count}')
if len(sys.argv) < 4 and len(pauses) > count - 1:
    gap = lambda n: (parts[n][0] - parts[n - 1][1]) / 100
    print(f'shortest pause between lines {gap(pauses[count - 2]):.2f} s, longest inside a line {gap(pauses[count - 1]):.2f} s')

for n, (a, b) in enumerate(zip([0, *breaks], [*breaks, len(parts)])):
    pieces = []
    for m, (s, e) in enumerate(parts[a:b]):
        if m: pieces.append(np.zeros(int(max(0, min(LONGEST_PAUSE, (s - parts[a + m - 1][1]) / 100) - 0.15) * RATE)))
        clip = sound[max(0, s * STEP - int(0.05 * RATE)):e * STEP + int(0.1 * RATE)].copy()
        up, down = int(0.012 * RATE), int(0.07 * RATE)
        clip[:up] *= np.linspace(0, 1, up); clip[-down:] *= np.linspace(1, 0, down)
        pieces.append(clip)
    line = np.concatenate(pieces)
    spoken = np.concatenate([sound[s * STEP:e * STEP] for s, e in parts[a:b]])
    line *= 10 ** ((LOUDNESS - level(spoken)) / 20)
    most = np.abs(line).max()
    line = np.where(np.abs(line) > 0.6, np.sign(line) * (0.6 + (PEAK - 0.6) * np.tanh((np.abs(line) - 0.6) / (PEAK - 0.6))), line)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-b:a', '80k', f'public/voices/{lines[n]}.mp3'], input=line.astype(np.float32).tobytes(), check=True)
    print(f'{lines[n]:3d}  from {parts[a][0] / 100:6.2f} to {parts[b - 1][1] / 100:6.2f}  length {len(line) / RATE:.2f} s  peak before limiting {most:.2f}')
