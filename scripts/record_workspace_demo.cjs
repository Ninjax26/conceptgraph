/**
 * Re-record the landing-page workspace demo from the prepared sample explorer.
 *
 * Uses the real /sample page with its public fixtures (no API calls are made;
 * /api is blocked). A drawn cursor is injected so viewers can follow clicks.
 *
 *   npm install --no-save --package-lock=false playwright
 *   npx playwright install chromium
 *   npx vite --port 5174 --strictPort  # run separately; uses the graph's dev-only inspection hook
 *   node scripts/record_workspace_demo.cjs
 *   # then trim the reported start/end marks and encode:
 *   ffmpeg -ss <start> -to <end> -i <video> -an -c:v libvpx-vp9 -b:v 0 -crf 40 -row-mt 1 public/workspace-demo.webm
 *   ffmpeg -ss <start> -to <end> -i <video> -an -c:v libx264 -crf 27 -preset slow -pix_fmt yuv420p -movflags +faststart public/workspace-demo.mp4
 */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1, colorScheme: 'light',
    recordVideo: { dir: process.env.RECORD_DIR || 'recordings', size: { width: 1600, height: 900 } } });
  await ctx.route('**/api/v1/**', r => r.abort());
  await ctx.addInitScript(() => {
    addEventListener('DOMContentLoaded', () => {
      const c = document.createElement('div');
      c.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24"><path d="M4 2l15 9.5-6.5 1.6L9.5 20z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
      Object.assign(c.style, { position: 'fixed', left: '0', top: '0', zIndex: 2147483647, pointerEvents: 'none', transform: 'translate(800px,450px)', transition: 'transform 0s' });
      document.body.appendChild(c);
      const ring = document.createElement('div');
      Object.assign(ring.style, { position: 'fixed', left: '-14px', top: '-14px', width: '28px', height: '28px', borderRadius: '50%', border: '2px solid #2B3D9B', opacity: '0', zIndex: 2147483646, pointerEvents: 'none', transition: 'opacity .35s, transform .35s' });
      document.body.appendChild(ring);
      addEventListener('mousemove', e => { c.style.transform = `translate(${e.clientX - 3}px,${e.clientY - 2}px)`; }, true);
      addEventListener('mousedown', e => { ring.style.transition = 'none'; ring.style.opacity = '0.9'; ring.style.transform = `translate(${e.clientX}px,${e.clientY}px) scale(.5)`; requestAnimationFrame(() => { ring.style.transition = 'opacity .45s, transform .45s'; ring.style.opacity = '0'; ring.style.transform = `translate(${e.clientX}px,${e.clientY}px) scale(1.6)`; }); }, true);
    });
  });
  const p = await ctx.newPage();
  let pos = { x: 800, y: 450 };
  const ease = t => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t+2, 3)/2;
  const move = async (x, y, ms = 650) => { const n = Math.round(ms / 16); const s = { ...pos }; for (let i = 1; i <= n; i++) { const t = ease(i / n); await p.mouse.move(s.x + (x - s.x) * t, s.y + (y - s.y) * t); await p.waitForTimeout(16); } pos = { x, y }; };
  const box = async (sel) => { const r = await p.locator(sel).first().boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
  const clickAt = async (pt, ms) => { await move(pt.x, pt.y, ms); await p.waitForTimeout(120); await p.mouse.down(); await p.waitForTimeout(60); await p.mouse.up(); };
  const node = (id) => p.evaluate((id) => { const n = window.__cy.getElementById(id); const r = n.renderedPosition(); const c = window.__cy.container().getBoundingClientRect(); return { x: c.left + r.x, y: c.top + r.y }; }, id);
  const t0 = Date.now();
  await p.goto((process.env.BASE_URL || 'http://127.0.0.1:5174') + '/sample', { waitUntil: 'networkidle' });
  await p.mouse.move(pos.x, pos.y);
  await p.waitForTimeout(1400);
  const marks = { start: Date.now() - t0 };
  // 1. Pick the second saved question.
  await clickAt(await box('text=Does logging in make every PDF private?'), 800); await p.waitForTimeout(1700);
  // 2. Back to the prerequisite question.
  await clickAt(await box('text=What should I learn before HTTPS?'), 600); await p.waitForTimeout(1200);
  // 3. Trace the graph: select TLS, then follow to HTTP.
  await clickAt(await node('TLS'), 900); await p.waitForTimeout(1500);
  await clickAt(await node('HTTP'), 700); await p.waitForTimeout(1500);
  // 4. Hover evidence card 2, then return the cursor to rest and clear selection.
  await move(...Object.values(await box('#sample-source-2, [id$="source-2"]')), 800).catch(() => {}); await p.waitForTimeout(900);
  await clickAt(await box('[aria-label="Reset selection, search and filters"]'), 900); await p.waitForTimeout(700);
  await move(800, 450, 800); await p.waitForTimeout(700);
  marks.end = Date.now() - t0;
  const video = p.video(); await ctx.close(); const path = await video.path();
  console.log(JSON.stringify({ path, marks })); await b.close();
})();
