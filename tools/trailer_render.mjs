// Renderitza trailer/trailer.html fotograma a fotograma i fa el vídeo amb ffmpeg
// Ús: (servidor a l'arrel del repo) node tools/trailer_render.mjs http://localhost:8811/trailer/trailer.html
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const url = process.argv[2] || 'http://localhost:8811/trailer/trailer.html';
const FPS = 30, DUR = 36;
const out = 'trailer/trailer.mp4';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', (e) => console.error('ERR', e.message));
await page.goto(url);
await page.evaluate(() => window.ready);
await page.waitForTimeout(500);
const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-i', 'trailer/audio.wav',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
const total = FPS * DUR;
for (let f = 0; f < total; f++) {
  await page.evaluate((t) => window.render(t), f / FPS);
  const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
  if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  if (f % 90 === 0) console.log(`${Math.round((f / total) * 100)}%`);
}
ff.stdin.end();
await new Promise((r) => ff.on('close', r));
await browser.close();
console.log('fet', out);
