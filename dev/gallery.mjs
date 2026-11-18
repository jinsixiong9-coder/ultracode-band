import { writeFileSync } from 'node:fs'
import { ROLES, roleSvg } from '../hooks/art/roles/index.mjs'
import { bannerSvg } from '../hooks/art/banner.mjs'
import { stageSvg } from '../hooks/art/stage.mjs'
const big = (svg, s) => svg.replace(/width="(\d+)" height="(\d+)"/, (_, w, h) => `width="${w * s}" height="${h * s}"`)
const cells = ROLES.map((r, i) => `<figure><div class="cell">${big(roleSvg(r, 'g' + i), 3)}</div><figcaption>${i + 1}. ${r.zh}</figcaption></figure>`).join('')
const stage = stageSvg(ROLES.slice(0, 4).map((r, i) => ({ id: 'a' + i, role: i, label: '任务 ' + (i + 1), done: i === 3 })), 'gal')
writeFileSync(new URL('./gallery.html', import.meta.url), `<!doctype html><meta charset=utf-8><title>Clawd 乐队</title>
<style>body{background:#161618;color:#ddd;font:14px -apple-system,system-ui;padding:20px;margin:0}h2{font-weight:600;font-size:16px;margin:18px 0 10px}figure{display:inline-block;margin:6px;text-align:center}.cell{background:#2a1d55;border-radius:12px;line-height:0}figcaption{margin-top:6px;color:#cfc9ee}svg{max-width:100%;height:auto}</style>
<h2>Ultracode 横幅</h2>${bannerSvg(720)}
<h2>乐手（按子智能体顺序分配）</h2>${cells}
<h2>Workflow 行下的样子（第 4 个已完成）</h2>${big(stage, 2)}`)
console.log('ok')
