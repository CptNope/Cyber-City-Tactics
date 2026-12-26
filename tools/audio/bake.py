#!/usr/bin/env python3
"""Turn raw takes from ComfyUI into the game's sound files. How-to: docs/wiki/Sound-and-Music.md.

    python tools/audio/bake.py <takes folder> [--only music|sfx] [--report out.json]

<takes folder> is sprite-tools/audio/cybercity on the PC that made them: <id>/take-01.mp3 and so on.
tools/audio/sounds.json says which ids there are, how long each may be, how many takes the game gets, and any
take picked by ear ("pick"). With no pick, the takes are ranked by measurement:

  effects  one clear event with a clean start and little noise before it; then trimmed, made mono and levelled
  music    steady loudness, no hole in the middle, both sides alive; then cut to a whole number of bars
           between the two beats that sound most alike, with a short crossfade, so it loops in time

Writes audio/sounds.ccs, audio/music/<id>.mp3 and src/js/data/tracks.js. Needs ffmpeg, numpy, scipy, librosa.
"""
import argparse, hashlib, json, os, struct, subprocess, sys, tempfile
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
SR = 44100


def read(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, 'float32').reshape(-1, 2).copy()


def mp3(x, args):
    x = np.clip(x, -1, 1).astype('float32')
    ch = 1 if x.ndim == 1 else 2
    return subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-i', '-',
                           '-c:a', 'libmp3lame', *args, '-map_metadata', '-1', '-id3v2_version', '0', '-f', 'mp3', '-'],
                          input=x.tobytes(), capture_output=True, check=True).stdout


def db(v):
    return 20 * np.log10(max(float(v), 1e-9))


def lufs(x):
    """Integrated loudness, by ffmpeg's ebur128 meter."""
    ch = 1 if x.ndim == 1 else 2
    p = subprocess.run(['ffmpeg', '-hide_banner', '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-i', '-',
                        '-af', 'ebur128', '-f', 'null', '-'], input=x.astype('float32').tobytes(), capture_output=True)
    for line in reversed(p.stderr.decode().splitlines()):
        if line.strip().startswith('I:'):
            return float(line.split()[1])
    return -70.0


def envelope(m, win=.005):
    n = max(1, int(win * SR))
    k = len(m) // n
    return np.sqrt((m[:k * n].reshape(k, n) ** 2).mean(1) + 1e-12), n


# ================================================================ effects
def cut_effect(x, longest, single=True):
    """The loudest event of a take: from just before it starts to where it has died away."""
    from scipy.signal import butter, sosfilt
    m = sosfilt(butter(2, 35, 'hp', fs=SR, output='sos'), x.mean(1)).astype('float32')
    e, n = envelope(m)
    pk = int(e.argmax())
    top = e[pk]
    if top < 1e-4:
        return None
    # back to where it rose out of the quiet, but no more than a quarter second
    a = pk
    while a > 0 and pk - a < .25 * SR / n and e[a - 1] > top * .06:
        a -= 1
    if not single:   # a heartbeat, a roar, a siren: all of it, from the first sound on
        a = int(np.where(e > top * .05)[0][0])
    b, quiet = pk, 0
    while b < len(e) - 1 and quiet < (.06 if single else .6) * SR / n:   # (they have gaps in them)
        b += 1
        quiet = quiet + 1 if e[b] < top * .022 else 0
    s, t = max(0, a * n - int(.004 * SR)), min(len(m), b * n)
    y = m[s:min(t, s + int(longest * SR))].copy()
    lead = db(np.sqrt((m[:s] ** 2).mean() + 1e-12)) - db(top) if s > SR * .02 else -60.0
    fi, fo = int(.002 * SR), min(len(y) // 3, int(.06 * SR))
    y[:fi] *= np.linspace(0, 1, fi)
    y[-fo:] *= np.linspace(1, 0, fo) ** 1.5
    # how many separate hits are in it: a single blow should be one
    pe, pn = envelope(y, .02)
    hits, armed = 0, True
    for v in pe:
        if armed and v > pe.max() * .5:
            hits, armed = hits + 1, False
        elif v < pe.max() * .2:
            armed = True
    clip = float((np.abs(m) > .985).mean())
    crest = db(np.abs(y).max()) - db(np.sqrt((y ** 2).mean()))
    return dict(y=y, secs=len(y) / SR, rise=(pk - a) * n / SR, lead=round(float(lead), 1), hits=hits,
                clip=clip, crest=round(float(crest), 1), peak=round(db(np.abs(m).max()), 1))


def rank_effect(c, spec):
    """Lower is better."""
    s = 0
    if spec.get('single', True):
        s += 6 * max(0, c['hits'] - 1) + 40 * max(0, c['rise'] - .06)
    s += max(0, (c['lead'] + 30) / 6)             # noise before the event
    s += 400 * c['clip'] + max(0, -14 - c['peak']) / 3   # clipped, or so faint it is mostly hiss
    s += 25 * max(0, spec.get('least', .08) - c['secs'])
    return s


def level(y, target):
    """To an even loudness by its loudest tenth of a second, never past -1 dB."""
    e, _ = envelope(y, .1 if len(y) > .2 * SR else .02)
    return y * min(10 ** (target / 20) / e.max(), .89 / np.abs(y).max())


def loop_ambience(x, secs=8.0, fade=1.5):
    """A stretch of weather or engine with its end folded into its beginning."""
    n, f = int(secs * SR), int(fade * SR)
    e, k = envelope(x.mean(1), .05)
    want = n + f
    if len(x) < want:
        n = len(x) - f
        want = len(x)
    # the steadiest stretch
    best = min(range(0, max(1, len(x) - want + 1), SR // 10),
               key=lambda s: np.log(e[s // k:(s + want) // k] + 1e-6).std())
    y = x[best:best + want].copy()
    r = np.linspace(0, 1, f)[:, None]
    y[:f] = y[:f] * np.sqrt(r) + y[n:n + f] * np.sqrt(1 - r)
    y = y[:n]
    sd = np.log10(envelope(y.mean(1), .1)[0] + 1e-6).std() * 20
    return y, float(sd)


def ring(y, pre=0.0, post=.15):
    """A loop, and a little more of it after the end: the player loops inside, clear of the encoder's padding."""
    return np.concatenate([y, y[:int(post * SR)]])


# ================================================================ music
def study_music(x, bpm):
    import librosa
    m = librosa.resample(x.mean(1), orig_sr=SR, target_sr=22050)
    hop = 512
    on = librosa.onset.onset_strength(y=m, sr=22050, hop_length=hop)
    tempo, beats = librosa.beat.beat_track(onset_envelope=on, sr=22050, hop_length=hop, start_bpm=bpm, tightness=200)
    chroma = librosa.feature.chroma_cqt(y=m, sr=22050, hop_length=hop)
    mf = librosa.feature.mfcc(y=m, sr=22050, hop_length=hop, n_mfcc=13)
    mf = (mf - mf.mean(1, keepdims=True)) / (mf.std(1, keepdims=True) + 1e-6)
    F = np.vstack([chroma * 1.6, mf * .5])
    B = librosa.util.sync(F, beats, aggregate=np.mean)[:, 1:]   # one column per beat, from beats[0] on
    rms = librosa.feature.rms(y=m, hop_length=hop)[0]
    return dict(tempo=float(np.atleast_1d(tempo)[0]), beats=beats * hop / 22050, B=B, rms=rms, hop=hop / 22050)


def loop_music(x, bpm, least=48, most=96):
    """Two beats a whole number of bars apart whose next two bars sound most alike: cut from one to the other."""
    st = study_music(x, bpm)
    bt, B = st['beats'], st['B']
    n = min(len(bt), B.shape[1])
    Bn = B[:, :n] / (np.linalg.norm(B[:, :n], axis=0, keepdims=True) + 1e-9)
    loud = np.interp(bt[:n], np.arange(len(st['rms'])) * st['hop'], st['rms'])
    full = np.median(loud)
    best = (9e9, 0, 0)
    for i in range(0, max(1, n - 8)):
        if bt[i] > 26:
            break
        for j in range(i + 16, n - 8, 1):
            d = bt[j] - bt[i]
            if d < least or d > most or (j - i) % 16:   # phrases of four bars
                continue
            like = 1 - float((Bn[:, i:i + 8] * Bn[:, j:j + 8]).sum(0).mean())
            hush = max(0, .55 - loud[i:i + 4].mean() / full) + max(0, .55 - loud[j - 4:j].mean() / full)
            s = like + .5 * hush - .0012 * d + (.03 if (j - i) % 32 else 0)
            if s < best[0]:
                best = (s, i, j)
    s, i, j = best
    if j == 0:
        return None, st
    a, b = int(bt[i] * SR), int(bt[j] * SR)
    # line the two up to the sample: slide the end until the waveforms agree
    w = int(.35 * SR)
    m = x.mean(1)
    ref = m[a:a + w]
    span = int(.03 * SR)
    seg = m[b - span:b + w + span]
    if len(seg) == w + 2 * span:
        c = np.correlate(seg[::4], ref[::4], 'valid') if len(ref) else np.array([0])
        b += int(c.argmax()) * 4 - span
    f = int(.09 * SR)
    a = max(a, f)
    # start a hair before the beat, so the first hit is whole
    pre = int(.012 * SR)
    a, b = a - pre, b - pre
    y = x[a:b].copy()
    r = np.linspace(0, 1, f)[:, None]
    y[-f:] = y[-f:] * np.sqrt(1 - r) + x[a - f:a] * np.sqrt(r) if a >= f else y[-f:]
    st.update(like=round(1 - (1 - float((Bn[:, i:i + 8] * Bn[:, j:j + 8]).sum(0).mean())), 3), a=a / SR, b=b / SR,
              bars=(j - i) / 4)
    return y, st


def judge_music(x, st):
    """What can go wrong with a take, in numbers. Lower is better."""
    e, k = envelope(x.mean(1), .5)
    d = 20 * np.log10(e + 1e-6)
    hole = float((d < np.median(d) - 14).mean())
    wide = float(np.corrcoef(x[:, 0], x[:, 1])[0, 1])
    clip = float((np.abs(x) > .99).mean())
    swing = float(np.percentile(d, 90) - np.percentile(d, 10))
    s = 6 * hole + 60 * clip + max(0, swing - 9) / 6 + (1 - st.get('like', 0)) * 3
    return s, dict(hole=round(hole, 3), corr=round(wide, 2), clip=round(clip, 5), swing=round(swing, 1))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('takes')
    ap.add_argument('--only', choices=['music', 'sfx'])
    ap.add_argument('--ids', nargs='+')
    ap.add_argument('--report')
    a = ap.parse_args()
    spec = json.load(open(os.path.join(HERE, 'sounds.json')))
    out = os.path.join(ROOT, 'audio')
    os.makedirs(os.path.join(out, 'music'), exist_ok=True)
    rep = {}

    def takes(i):
        d = os.path.join(a.takes, i)
        return sorted(f for f in os.listdir(d) if f.startswith('take-') and f.endswith('.mp3')) if os.path.isdir(d) else []

    num = lambda f: int(f[5:7])
    if a.only != 'sfx':
        tj = os.path.join(ROOT, 'src', 'js', 'data', 'tracks.js')
        old = open(tj).read() if os.path.exists(tj) else ''
        T = {k: json.loads('[' + v.replace("'", '"') + ']') for k, v in __import__('re').findall(r"^  (\w+): \[(.*?)\]", old, 8)}
        for i, sp in spec['music'].items():
            if a.ids and i not in a.ids:
                continue
            got = []
            for f in takes(i):
                x = read(os.path.join(a.takes, i, f))
                if sp.get('once'):
                    e, k = envelope(x.mean(1), .02)
                    on = np.where(e > e.max() * .02)[0]
                    y = x[max(0, on[0] * k - 400):min(len(x), (on[-1] + 1) * k)][:int(sp.get('most', 9) * SR)].copy()
                    g = min(len(y), int(1.2 * SR))
                    y[-g:] *= np.linspace(1, 0, g)[:, None]
                    st = dict(like=1, tempo=0, bars=0)
                else:
                    y, st = loop_music(x, sp['bpm'], sp.get('least', 48), sp.get('most', 96))
                    if y is None:
                        rep[f'{i}/{num(f)}'] = 'no loop found'
                        continue
                s, why = judge_music(y, st)
                why.update(secs=round(len(y) / SR, 1), tempo=round(st['tempo'], 1), like=st['like'], bars=st['bars'], score=round(s, 2))
                rep[f'{i}/{num(f)}'] = why
                got.append((0 if sp.get('pick') == num(f) else 1, s, num(f), y))
            if not got:
                print('!', i, 'has no usable take')
                continue
            got.sort(key=lambda g: g[:2])
            _, s, n, y = got[0]
            y = y * 10 ** ((spec['music_lufs'] - lufs(y)) / 20)
            top = np.abs(y).max()
            if top > .97:                              # a soft ceiling, rather than turning the whole track down
                k = .7
                over = np.abs(y) > k
                y[over] = np.sign(y[over]) * (k + (.97 - k) * np.tanh((np.abs(y[over]) - k) / (.97 - k)))
            data = mp3(y if sp.get('once') else ring(y), ['-b:a', spec['music_rate']])
            open(os.path.join(out, 'music', i + '.mp3'), 'wb').write(data)
            T[i] = [hashlib.sha256(data).hexdigest()[:8], round(len(y) / SR, 4)] + ([1] if sp.get('once') else [])
            print(f'{i:14} take {n} of {len(got)}  {len(y) / SR:5.1f} s  {len(data) / 1e6:.2f} MB  {rep[f"{i}/{n}"]}')
        head = ("/* Cyber City Tactics · src/js/data/tracks.js\n * The recorded soundtrack in audio/music/: [version, length of the loop in seconds, 1 if it plays once].\n"
                " * Written by tools/audio/bake.py; core/recorded.js plays them.\n"
                " * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */\n'use strict';\n")
        body = ',\n'.join(f'  {k}: [\'{v[0]}\', {", ".join(str(q) for q in v[1:])}]' for k, v in T.items())
        open(tj, 'w').write(head + 'const TRACKS = {\n' + body + '\n};\n')
    if a.only != 'music':
        index, blob = {'sfx': {}, 'loops': {}}, b''
        for i, sp in spec['sfx'].items():
            got = []
            for f in takes(i):
                c = cut_effect(read(os.path.join(a.takes, i, f)), sp.get('most', 1.0), sp.get('single', True))
                if not c:
                    rep[f'{i}/{num(f)}'] = 'silent'
                    continue
                s = rank_effect(c, sp)
                rep[f'{i}/{num(f)}'] = {k: v for k, v in c.items() if k != 'y'} | {'score': round(s, 2)}
                want = sp.get('pick')
                if want is None or num(f) in want:
                    got.append((want.index(num(f)) if want else 0, s, num(f), c['y']))
            got.sort(key=lambda g: g[:2])
            keep = [g for g in got[:sp.get('keep', 2)] if sp.get('pick') or g[1] < got[0][1] + 6]
            if not keep:
                print('!', i, 'has no usable take')
                continue
            index['sfx'][i] = []
            for _, s, n, y in keep:
                d = mp3(level(y, sp.get('level', -11)), ['-q:a', '5'])
                index['sfx'][i].append([len(blob), len(d)])
                blob += d
            print(f'{i:14} takes {[g[2] for g in keep]}  {[round(len(g[3]) / SR, 2) for g in keep]} s  score {[round(g[1], 1) for g in keep]}')
        for i, sp in spec['loops'].items():
            got = []
            for f in takes(i):
                y, sd = loop_ambience(read(os.path.join(a.takes, i, f)), sp.get('secs', 8), sp.get('fade', 1.5))
                rep[f'{i}/{num(f)}'] = dict(unsteady=round(sd, 2))
                got.append((0 if sp.get('pick') == num(f) else 1, sd, num(f), y))
            if not got:
                print('!', i, 'has no usable take')
                continue
            got.sort(key=lambda g: g[:2])
            _, sd, n, y = got[0]
            y = y * min(10 ** ((-23 - lufs(y)) / 20), .9 / np.abs(y).max())
            d = mp3(ring(y if sp.get('wide') else y.mean(1)), ['-q:a', '5'])
            index['loops'][i] = [len(blob), len(d), round(len(y) / SR, 4)]
            blob += d
            print(f'{i:14} take {n}  {len(y) / SR:.1f} s  varies {sd:.1f} dB')
        head = json.dumps(index, separators=(',', ':')).encode()
        data = b'CCS1' + struct.pack('>I', len(head)) + head + blob
        open(os.path.join(out, 'sounds.ccs'), 'wb').write(data)
        print(f'audio/sounds.ccs  {len(data) / 1e6:.2f} MB')
    if a.report:
        json.dump(rep, open(a.report, 'w'), indent=1)


if __name__ == '__main__':
    sys.exit(main())
