# Жеңіл заманауи фон-бит (өз синтезіміз, авторлық құқықтан таза) -> media/music.wav
# python3 scripts/music.py ҰЗАҚТЫҚ [BPM] [бірінші_соққы_сек] [күшейетін_сек] [тынатын_сек] — BPM мен соққыны склейкаларға келтір
import sys, wave, numpy as np
A = [float(x) for x in sys.argv[1:]] + [None]*5
D, BPM, T0, UP, BR = A[0], A[1] or 120, A[2] or 0, A[3] or 0, A[4] if A[4] else 1e9
SR = 48000; N = int(D*SR); B = 60/BPM; L = np.zeros((2, N)); rev = np.zeros((2, N)); R = np.random.default_rng(3)
hz = lambda m: 440*2**((m-69)/12)
def lp(x, fc):                                   # FFT сүзгі
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1/SR); return np.fft.irfft(X/(1+(f/fc)**4), len(x))
def hp(x, fc): return x-lp(x, fc)
def put(x, t, g=1, pan=0, r=0):
    i = int(round(t*SR))
    if i < 0 or i >= N: return
    x = x[:N-i]; s = np.stack([x*np.cos((pan+1)*np.pi/4), x*np.sin((pan+1)*np.pi/4)])*g
    L[:, i:i+len(x)] += s; rev[:, i:i+len(x)] += s*r
T = lambda d: np.arange(int(d*SR))/SR
def kick(): t = T(.4); return np.sin(2*np.pi*(48*t+9*(1-np.exp(-t*32))))*np.exp(-t*9)
def clap(): t = T(.3); return hp(lp(R.standard_normal(len(t)), 5500), 900)*(np.exp(-t*22)+.6*np.exp(-abs(t-.012)*400))
def hat(d=45): t = T(.12); return hp(R.standard_normal(len(t)), 7500)*np.exp(-t*d)
def pluck(m): t = T(1.1); f = hz(m); return sum(np.sin(2*np.pi*f*k*t+.3*k)*np.exp(-t*(4+2.6*k))/k**1.2 for k in range(1, 6))*np.minimum(1, t/.004)
def bass(m, d): t = T(d); f = hz(m); return np.tanh(1.6*(np.sin(2*np.pi*f*t)+.35*np.sin(4*np.pi*f*t)))*np.minimum(1, t/.008)*np.clip((d-t)/.06, 0, 1)
def pad(ms, d):
    t = T(d+.5); x = sum(np.sin(2*np.pi*hz(m)*q*k*t+R.random()*6)/k**1.7 for m in ms for q in (.997, 1.003) for k in (1, 2, 3, 4))
    return x*np.clip(t/.35, 0, 1)*np.clip((d+.5-t)/.5, 0, 1)
CH = [(45, [57, 60, 64, 71]), (41, [57, 60, 65, 69]), (48, [55, 60, 64, 67]), (43, [55, 59, 62, 69])]   # Am9 F C G
AR = [0, 2, 1, 3, 2, 1, 3, 2]
k0 = round((UP-T0)/B) % 4 - 4; b = 0; kicks = []
while T0+(k0+4*b)*B < D:
    s = T0+(k0+4*b)*B; root, ch = CH[b % 4]; full = s > UP-.1; br = BR-.1 < s < BR+4*B-.1; last = s+4*B > D-.6
    put(pad(ch, 4*B), s, .035, 0, .5)
    for i in range(8):
        put(pluck(ch[AR[i]]+12), s+i*B/2, .085 if full else .06, .45*(-1)**i, .6)
    if full and not br:
        for q in (0, 1.5, 2.5) if b % 2 else (0, 2.5): put(kick(), s+q*B, .5); kicks.append(s+q*B)
        put(clap(), s+2*B, .16, 0, .35); put(bass(root-12, 1.4*B), s, .2); put(bass(root-12, 1.2*B), s+2.5*B, .17)
        for i in range(8): put(hat(28 if i == 7 else 50), s+i*B/2, .07 if i % 2 else .04, .3)
        if b % 2:
            for i in (13, 15): put(hat(70), s+i*B/4, .04, -.3)
    else:
        for i in (1, 3, 5, 7): put(hat(60), s+i*B/2, .03, .2)
        if s >= 0 or br: put(kick(), max(s, T0), .4)
    b += 1
ir = R.standard_normal((2, int(1.4*SR)))*np.exp(-T(1.4)*4.5); n = 1 << int(np.ceil(np.log2(N+ir.shape[1])))
w = np.fft.irfft(np.fft.rfft(rev, n)*np.fft.rfft(ir, n), n)[:, :N]; L += np.stack([hp(lp(c, 6000), 250) for c in w])*.012
g = np.ones(N)
for k in kicks: i = max(0, int(k*SR)); m = min(N-i, int(.22*SR)); g[i:i+m] = np.minimum(g[i:i+m], .72+.28*np.arange(m)/m/1)
L *= g; f = int(1.1*SR); L[:, -f:] *= np.linspace(1, 0, f)**1.5; L[:, :600] *= np.linspace(0, 1, 600)
L = np.tanh(L/np.abs(L).max()*1.3)*.75
w = wave.open('media/music.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((L.T*32767).astype('<i2').tobytes()); print('ok', D, BPM)
