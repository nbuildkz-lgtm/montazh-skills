# Дайындық: кесу -> кадрлар -> адамды қию -> түс -> басты бақылау. Баптау: config.json
#   python3 scripts/prep.py   (бәрі бірге, 3 процесс)
# Нәтиже: media/bg/N.jpg (фон), media/man/N.png (адам), media/track.json, media/voice.wav
import json, os, glob, subprocess, sys, shutil
import numpy as np, cv2
from multiprocessing import Pool
C = json.load(open('config.json')); W, H, FPS = 1080, 1920, 30
KEEP = C['keep']

def cut():
    v = ''.join(f"[0:v]trim={a}:{b},setpts=PTS-STARTPTS,fps={FPS},scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H},unsharp=5:5:0.5[v{i}];"
                f"[0:a]atrim={a}:{b},asetpts=PTS-STARTPTS,afade=t=in:d=0.012,afade=t=out:st={b-a-0.012}:d=0.012[a{i}];" for i, (a, b) in enumerate(KEEP))
    v += ''.join(f'[v{i}][a{i}]' for i in range(len(KEEP))) + f'concat=n={len(KEEP)}:v=1:a=1[v][a]'
    for d in ('raw', 'bg', 'man'):
        shutil.rmtree(f'media/{d}', ignore_errors=True); os.makedirs(f'media/{d}')
    subprocess.run(['ffmpeg','-v','error','-y','-i',C['input'],'-filter_complex',v,'-map','[v]','-q:v','2','-start_number','0','media/raw/%05d.jpg','-map','[a]','-ar','48000','media/voice_raw.wav'], check=True)

def level():
    # Әр бөліктің даусын бір деңгейге теңестіру (-16 LUFS): әр жерде әр түрлі жазылған дауыс жоғалмасын
    import re
    t, f = 0, ''
    for i, (a, b) in enumerate(KEEP):
        d = b-a
        r = subprocess.run(['ffmpeg','-hide_banner','-ss',str(t),'-t',str(d),'-i','media/voice_raw.wav','-af','ebur128','-f','null','-'], capture_output=True, text=True).stderr
        I = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', r)[-1]); g = max(-12, min(16, -16-I)); print(f'дауыс {i+1}: {I} LUFS, {g:+.1f} дБ')
        f += f'[0:a]atrim={t}:{t+d},asetpts=PTS-STARTPTS,volume={g}dB[a{i}];'; t += d
    f += ''.join(f'[a{i}]' for i in range(len(KEEP))) + f'concat=n={len(KEEP)}:v=0:a=1,alimiter=limit=.95:level=0'
    subprocess.run(['ffmpeg','-v','error','-y','-i','media/voice_raw.wav','-filter_complex',f,'-c:a','pcm_f32le','-ar','48000','media/voice.wav'], check=True)

def grade(img, back, lift=1.0):
    x = img.astype(np.float32)/255
    g = x @ np.array([.114,.587,.299], np.float32)
    sat, gain = (C['bg_sat'], C['bg_gain']) if back else (.88, 1.0)
    x = g[..., None] + (x - g[..., None])*sat
    if back:
        if lift != 1: x = np.clip(x, 0, 1)**(1/lift)           # қараңғы кадрды жарықтандыру
        t = np.array(C['tint_bgr'], np.float32)
        x = (x*.72 + g[..., None]*t*.42)*gain
        y = np.linspace(0, 1, x.shape[0], dtype=np.float32)[:, None, None]
        x *= 1 - C['bottom_dark']*np.clip((y-.55)/.45, 0, 1)**1.3
    else:
        x = np.clip(x*np.array(C.get('man_bgr', [1, 1, 1]), np.float32), 0, 1); x = x*1.04 + .10*x*(1-x)
    return (np.clip(x, 0, 1)*255).astype(np.uint8)

def run(seg, mp, c):
    r = seg.segment(mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(cv2.resize(c, (512, 512), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2RGB).copy()))
    return cv2.resize(np.squeeze(r.confidence_masks[0].numpy_view()).copy(), c.shape[1::-1], interpolation=cv2.INTER_CUBIC)

def head(c, m, seg, mp):
    # Екінші өту: басты тар кадрмен қайта қию (ақ каска, шаш ақшыл фонда жоғалмасын)
    h, w = m.shape; b = m > .5; ys = np.where(b.sum(1) > w*.02)[0]
    if not len(ys): return m
    band = np.zeros_like(b); band[ys[0]:ys[0]+int((ys[-1]-ys[0])*.25)] = True
    skin = b & band & (c[..., 2] > 90) & (c[..., 2].astype(int) > c[..., 0].astype(int)-12)
    k, _, st, _ = cv2.connectedComponentsWithStats(skin.astype(np.uint8))
    if k < 2: return m
    fx, fy, fw, fh = st[1+int(np.argmax(st[1:, 4])), :4]; cx = fx+fw/2; q = int(2.5*fw)
    x0, x1 = int(max(0, cx-q)), int(min(w, cx+q)); y0 = int(max(0, fy-2.3*fw)); y1 = min(h, y0+2*q)
    t = run(seg, mp, c[y0:y1, x0:x1]); Y, X = np.mgrid[y0:y1, x0:x1]
    k = np.clip((fy+.5*fw-Y)/(.4*fw), 0, 1)*np.clip((1.25*fw-abs(X-cx))/(.2*fw), 0, 1)    # тек иектен жоғары
    o = m.copy(); o[y0:y1, x0:x1] = m[y0:y1, x0:x1]*(1-k) + t*k; return o.astype(np.float32)

def shot(job):
    s, n0, n1 = job
    import mediapipe as mp
    from mediapipe.tasks.python import vision, BaseOptions
    cv2.setNumThreads(1); seg = None
    if s.get('box'):
        seg = vision.ImageSegmenter.create_from_options(vision.ImageSegmenterOptions(
            base_options=BaseOptions(model_asset_path='models/selfie_segmenter.tflite'), output_confidence_masks=True))
    prev, tr = None, {}
    for n in range(n0, n1):
        im = cv2.imread(f'media/raw/{n:05d}.jpg'); bg = grade(im, True, s.get('lift', 1.0))
        if seg:
            x0, y0, x1, y1 = [int(v*k) for v, k in zip(s['box'], (W, H, W, H))]
            c = im[y0:y1, x0:x1]; h, w = c.shape[:2]
            m = run(seg, mp, c)
            b = (m > .5).astype(np.uint8); k, lab, st, _ = cv2.connectedComponentsWithStats(b)
            if k > 1:                                     # тек ең үлкен бөлік — адам
                big = 1 + int(np.argmax(st[1:, 4])); m *= cv2.dilate((lab == big).astype(np.uint8), np.ones((15, 15)))
            m = head(c, m, seg, mp)
            m = cv2.ximgproc.guidedFilter(c, m.astype(np.float32), max(4, w//90), 2e-4*255*255)
            if prev is not None: m = .75*m + .25*prev
            prev = m; a = np.clip((m-.35)/.4, 0, 1)
            A = np.zeros((H, W), np.float32); A[y0:y1, x0:x1] = a
            man = grade(im, False)
            cv2.imwrite(f'media/man/{n:05d}.png', np.dstack([man, (A*255).astype(np.uint8)]), [cv2.IMWRITE_PNG_COMPRESSION, 1])
            ys = np.where((A > .5).sum(1) > 6)[0]
            if len(ys):
                top = int(ys[0]); hh = max(20, int((ys[-1]-top)*.1)); xs = np.where(A[top:top+hh] > .5)[1]
                tr[n] = [float(xs.mean()), float(top)]
        cv2.imwrite(f'media/bg/{n:05d}.jpg', bg, [cv2.IMWRITE_JPEG_QUALITY, 93])
    return tr

if __name__ == '__main__':
    if 'audio' in sys.argv: level(); sys.exit()   # тек дауыс
    if 'nocut' not in sys.argv: cut(); level()          # nocut — тек түс/маска өзгерсе
    N = len(glob.glob('media/raw/*.jpg')); jobs = []
    ends = [round(s['from']*FPS) for s in C['shots'][1:]] + [N]
    for s, e in zip(C['shots'], ends):
        b = round(s['from']*FPS)
        jobs += [(s, b, e)] if s.get('box') else [(s, i, min(i+80, e)) for i in range(b, e, 80)]
    with Pool(4) as p: res = p.map(shot, jobs, chunksize=1)
    out = [None]*N
    for (s, a, b), t in zip(jobs, res):
        if not t: continue
        idx = np.arange(a, b); ks = sorted(t)
        for d in (0, 1):
            v = np.interp(idx, ks, [t[k][d] for k in ks]); v = np.convolve(np.pad(v, 12, mode='edge'), np.hanning(27)[1:-1]/np.hanning(27).sum(), 'valid')
            for i, x in zip(idx, v): out[i] = (out[i] or []) + [round(float(x), 1)]
    json.dump(dict(n=N, fps=FPS, head=out), open('media/track.json', 'w'))
    open('media/track.js', 'w').write('window.TRACK=' + json.dumps(dict(n=N, head=out)))
    print('кадр:', N, 'секунд:', N/FPS)
