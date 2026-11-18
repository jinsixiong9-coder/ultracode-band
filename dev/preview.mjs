// node dev/preview.mjs  -> writes dev/preview.html showing the banner and every role.
import { writeFileSync } from 'node:fs'
import { ROLES } from '../hooks/art/roles/index.mjs'
let banner = ''
try { const b = await import('../hooks/art/banner.mjs'); banner = b.bannerSvg(720) } catch (e) { banner = `<pre>banner: ${e.message}</pre>` }
const cells = ROLES.map((r, i) => {
  try { return `<figure><div class="cell">${r.svg('p' + i)}</div><figcaption>${r.zh} · ${r.name}</figcaption></figure>` }
  catch (e) { return `<figure><pre>${r.name}: ${e.message}</pre></figure>` }
}).join('')
let stage = ''
try { const s = await import('../hooks/art/stage.mjs'); stage = s.stageSvg([0,1,2,3,4,5].map((r, i) => ({ id: 'a' + i, role: r, label: 'agent ' + i, done: i === 5 })), 'demo') } catch (e) { stage = `<pre>stage: ${e.message}</pre>` }
writeFileSync(new URL('./preview.html', import.meta.url), `<!doctype html><meta charset=utf-8><title>ultracode-band preview</title>
<style>body{background:#1c1c1e;color:#ccc;font:13px -apple-system,system-ui;padding:24px}figure{display:inline-block;margin:8px;text-align:center}.cell{background:#2a1d55;border-radius:8px;padding:6px}h2{font-weight:500}</style>
<h2>Banner</h2>${banner}<h2>Roles</h2>${cells}<h2>Stage (Workflow row)</h2>${stage}`)
console.log('wrote dev/preview.html')
