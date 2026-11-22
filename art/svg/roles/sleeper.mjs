// 睡觉的 Clawd：身体逐像素照搬官方 sprite（Claude.app 内 clawd-quest 的
// LookingAroundEyesOnly，24x16）：16x12 直角矩形 + 左右 4x4 手臂 + 四条 2x4 腿，
// 单一橙色 #d97757，眼睛 #141413。在此之上：闭眼、紫色月亮星星睡帽、睡衣。

const O = '#d97757' // 官方身体橙
const K = '#141413' // 官方眼睛黑

const CAP = '#5b4a9e'   // 睡帽深紫
const CAP_HI = '#7d6bd0' // 睡帽亮面
const BAND = '#f1ecff'  // 帽檐毛边（白）
const MOON = '#f6d36b'  // 月牙
const STAR = '#fff6c2'  // 星星
const POM = '#f1ecff'   // 绒球
const PJ = '#8f7fe0'    // 睡衣淡紫
const PJ_DK = '#6c5cc2' // 睡衣门襟/领边
const BTN = '#f1ecff'   // 扣子
const Z = '#8e87dc'     // ZZZ

// 身体 + 睡衣，24x16。
//  1=橙 0=闭眼 J=睡衣 D=睡衣深色(领口/门襟/袖口) W=扣子
// 头部（第 0-3 行）保持官方橙色和眼位，只把 2x2 睁眼改成第 3 行的闭眼线。
// 第 4 行起是睡衣：手臂变成袖子，袖口一格橙色露出"手"；腿保持橙色。
const BODY = [
  '....1111111111111111....',
  '....1111111111111111....',
  '....1111111111111111....',
  '....1100011111100011....',
  'JJJJDJJJJJJDDJJJJJJDJJJJ',
  'JJJJDJJJJJJDWJJJJJJDJJJJ',
  'JJJJDJJJJJJDDJJJJJJDJJJJ',
  '11DDDJJJJJJDWJJJJJJDDD11',
  '....JJJJJJJDDJJJJJJJ....',
  '....JJJJJJJDWJJJJJJJ....',
  '....JJJJJJJDDJJJJJJJ....',
  '....DDDDDDDDDDDDDDDD....',
  '....11..11....11..11....',
  '....11..11....11..11....',
  '....11..11....11..11....',
  '....11..11....11..11....',
]
const BODY_COLORS = { '1': O, '0': K, J: PJ, D: PJ_DK, W: BTN }

// 睡帽，26 宽。帽檐（最后两行）正好坐在头顶上方，不压住脸。
// 帽身向右上鼓起后向右下垂，尖端挂绒球。
//  C=帽身 H=亮面 B=帽檐 M=月牙 S=星星 P=绒球
const HAT = [
  '..........CCCCCC..........',
  '.......CCCCCCCCCCC........',
  '.....CCCHHCCCCCCCCCC......',
  '....CCHHCCCCCSCCCCCCCC....',
  '...CCHHCCMMCCCCCCCCCCCC...',
  '...CHHCCMMCCCCCCCC..CCCC..',
  '..CCHCCCMMCCCSCCCC...CCC..',
  '..CCCCCCCMMMCCCCCC....CP..',
  '..CCCCSCCCCCCCCCCC...PPPP.',
  '..BBBBBBBBBBBBBBBBBB..PP..',
  '..BBBBBBBBBBBBBBBBBB......',
]
const HAT_COLORS = { C: CAP, H: CAP_HI, B: BAND, M: MOON, S: STAR, P: POM }

const Z_ROWS = ['ZZZZ', '...Z', '..Z.', '.Z..', 'ZZZZ']

/** 把字符网格转成合并过的 <rect>。 */
function grid(rows, colors, px, ox, oy) {
  let out = ''
  rows.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const col = colors[row[x]]
      if (!col) { x++; continue }
      let w = 1
      while (x + w < row.length && row[x + w] === row[x]) w++
      out += `<rect x="${ox + x * px}" y="${oy + y * px}" width="${w * px}" height="${px}" fill="${col}"/>`
      x += w
    }
  })
  return out
}

export default {
  name: 'sleeper',
  zh: '睡觉',
  art(uid) {
    const c = (n) => `${uid}-${n}`
    const PX = 2
    // 身体 24x16 @2 = 48x32，放在 80x64 底部居中
    const BX = 14, BY = 30
    // 帽檐在帽子网格第 2-19 列（18 格），头在身体网格第 4-19 列（16 格）：
    // 帽檐第 2 列对齐身体第 3 列，左右各多出 1 格。底边落在头顶正上方。
    const HX = BX + 1 * PX, HY = BY - 11 * PX

    const css =
      `@keyframes ${c('breathe')}{0%,100%{transform:translateY(0)}50%{transform:translateY(-1px)}}` +
      `.${c('breathe')}{animation:${c('breathe')} 3s ease-in-out infinite}` +
      `@keyframes ${c('pom')}{0%,100%{transform:translateY(0)}50%{transform:translateY(1px)}}` +
      `.${c('pom')}{animation:${c('pom')} 3s ease-in-out infinite}` +
      // 一个 Z 从脸边出发，3s 内往左上飘并变大淡出；三个错开 1s，
      // 同一时刻它们落在路径的不同位置，不会叠在一起
      `@keyframes ${c('z')}{0%{opacity:0;transform:translate(0,0) scale(.7)}12%{opacity:1}75%{opacity:.8}100%{opacity:0;transform:translate(-10px,-22px) scale(1.3)}}` +
      `.${c('z1')},.${c('z2')},.${c('z3')}{animation:${c('z')} 3s linear infinite;opacity:0;transform-box:fill-box;transform-origin:center}` +
      `.${c('z2')}{animation-delay:-1s}.${c('z3')}{animation-delay:-2s}`

    const body = grid(BODY, BODY_COLORS, PX, BX, BY)
    const hatMain = grid(HAT.map((r) => r.replace(/P/g, '.')), HAT_COLORS, PX, HX, HY)
    const hatPom = grid(HAT.map((r) => r.replace(/[^P]/g, '.')), HAT_COLORS, PX, HX, HY)

    // 三个 Z 同一起点（脸的左上方），靠动画错开相位
    const zs = [c('z1'), c('z2'), c('z3')]
      .map((cls) => `<g class="${cls}">${grid(Z_ROWS, { Z }, 1.5, 10, 28)}</g>`).join('')

    return {
      css,
      body:
        `<g class="${c('breathe')}">${body}${hatMain}<g class="${c('pom')}">${hatPom}</g></g>` +
        zs,
    }
  },
}
