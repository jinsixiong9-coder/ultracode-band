// node dev/preview.mjs -> writes dev/preview.html showing every role.
import { writeFileSync } from 'node:fs'
import { ROLES } from '../hooks/art/roles/index.mjs'
const cells = ROLES.map((r, i) => {
  try { return `<figure><div class="cell">${r.svg('p' + i)}</div><figcaption>${r.zh} · ${r.name}</figcaption></figure>` }
  catch (e) { return `<figure><pre>${r.name}: ${e.message}</pre></figure>` }
}).join('')
writeFileSync(new URL('./preview.html', import.meta.url), `<!doctype html><meta charset=utf-8><title>ultracode-band roles</title>
<style>body{background:#1c1c1e;color:#ccc;font:13px -apple-system,system-ui;padding:24px}figure{display:inline-block;margin:8px;text-align:center}.cell{background:#2a1d55;border-radius:8px;padding:6px}h2{font-weight:500}</style>
<h2>Roles</h2>${cells}`)
console.log('wrote dev/preview.html')
