// node render.mjs stills 1 4.5 10 -> frames/s_*.jpg   |   node render.mjs full -> out/video.mp4 (4 терезе қатар)
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module'; import { spawn, execFileSync } from 'child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const [mode, ...args] = process.argv.slice(2), FPS = 30, J = 4;
fs.mkdirSync('frames', { recursive: true }); fs.mkdirSync('out', { recursive: true });
const b = await chromium.launch({ args: ['--allow-file-access-from-files'] }), p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
p.on('pageerror', e => { console.error('Қате:', e.message); process.exitCode = 1; });
await p.goto('file://' + path.resolve('video.html')); await p.evaluate(() => window.READY);
const shot = (t, f) => p.evaluate(t => render(t), t).then(() => p.screenshot({ path: f, type: 'jpeg', quality: 93 }));
if (mode === 'stills') for (const t of args) await shot(+t, `frames/s_${t}.jpg`);
else if (mode === 'part') { const [i, n] = args.map(Number); for (let k = i; k < n; k += J) await shot(k / FPS, `frames/f${String(k).padStart(5, '0')}.jpg`); }
else {
  const { DUR, SFX } = await p.evaluate(() => ({ DUR, SFX })), n = Math.round(DUR * FPS);
  if (args[0] !== 'audio') {
  fs.readdirSync('frames').filter(f => /^f\d/.test(f)).forEach(f => fs.rmSync('frames/' + f));
  await Promise.all([...Array(J).keys()].map(i => new Promise((ok, no) => spawn('node', ['render.mjs', 'part', i, n], { stdio: 'inherit' }).on('exit', c => c ? no(new Error('бөлік ' + i)) : ok()))));
  }   // node render.mjs full audio — тек дыбысын қайта жинау
  const S = SFX.filter(s => s[0] < DUR), inp = ['-i', 'media/voice.wav'], fl = ['[1:a]highpass=f=85,afftdn=nr=8:nf=-38,equalizer=f=300:t=q:w=1:g=-2,equalizer=f=3000:t=q:w=1.1:g=4,speechnorm=e=6:r=0.0005:l=1,acompressor=threshold=-20dB:ratio=3.5:attack=5:release=90:makeup=2,loudnorm=I=-12:TP=-1.5:LRA=5,aresample=48000[v]'];
  S.forEach(([t, name, v], i) => { inp.push('-i', `a/sfx/${name}.wav`); fl.push(`[${i + 2}:a]aresample=48000,volume=${(v * .5).toFixed(3)},adelay=${Math.max(0, Math.round(t * 1000))}:all=1[s${i}]`); });
  // Музыка: media/music.wav|mp3 болса — дауыс астына ақырын, дауыс шыққанда өзі басылады
  const mu = ['media/music.wav', 'media/music.mp3'].find(f => fs.existsSync(f));
  if (mu) { inp.push('-stream_loop', '-1', '-i', mu); fl[0] = fl[0].replace('[v]', ',asplit[v][key]');
    fl.push(`[${S.length + 2}:a]atrim=0:${DUR},loudnorm=I=${process.env.MUSIC || -19.5}:TP=-3,aresample=48000,bass=g=-3:f=110,treble=g=6:f=5000,equalizer=f=2500:t=q:w=.8:g=-3,afade=t=out:st=${DUR - 1}:d=1[m0];[key]apad,atrim=0:${DUR}[k];[m0][k]sidechaincompress=threshold=.05:ratio=2.5:attack=25:release=280[mu]`); }
  fl.push(`[v]${mu ? '[mu]' : ''}${S.map((_, i) => `[s${i}]`).join('')}amix=inputs=${S.length + (mu ? 2 : 1)}:normalize=0:duration=first,alimiter=limit=.89:level=0[a]`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', FPS, '-i', 'frames/f%05d.jpg', ...inp, '-filter_complex', fl.join(';'), '-map', '0:v', '-map', '[a]', '-vf', 'scale=out_range=tv,format=yuv420p',
    '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-c:a', 'aac', '-b:a', '192k', '-t', DUR, '-movflags', '+faststart', 'out/video.mp4'], { stdio: 'inherit' });
  console.log('Дайын: out/video.mp4');
}
await b.close();
