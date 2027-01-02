// Drawings used by the posters: characters for 对号入座, parts for 拆解图, figures for 一图一理.
// Everything is flat geometry in the poster's own colours, so one drawing works in every palette.

const eyes = (x1, x2, y, r = 9) => `<circle cx="${x1}" cy="${y}" r="${r}" fill="var(--b)"/><circle cx="${x2}" cy="${y}" r="${r}" fill="var(--b)"/>`;
// On a 220 × 220 grid. --f = the figure, --b = what shows through (the cell's background).
export const CHARACTERS = {
  hamster: ['仓鼠，囤东西的', `<circle cx="78" cy="52" r="17" fill="var(--f)"/><circle cx="142" cy="52" r="17" fill="var(--f)"/><path d="M62 200V90A48 48 0 0 1 158 90V200Z" fill="var(--f)"/><circle cx="60" cy="136" r="38" fill="var(--f)"/><circle cx="160" cy="136" r="38" fill="var(--f)"/>${eyes(92, 128, 94)}<path d="M103 118H117V134H103Z" fill="var(--b)"/>`],
  book: ['一本打开的书，懂很多', `<path d="M22 62Q70 44 108 70V190Q70 166 22 182ZM198 62Q150 44 112 70V190Q150 166 198 182Z" fill="var(--f)"/>${eyes(82, 138, 112)}`],
  ghost: ['幽灵，来过就走', `<path d="M40 194V120A70 70 0 0 1 180 120V194L157 172L133 194L110 172L87 194L63 172Z" fill="var(--f)"/>${eyes(96, 140, 116)}`],
  nail: ['钉子，一下是一下', `<path d="M36 48H184V92H136V150L110 204L84 150V92H36Z" fill="var(--f)"/>${eyes(98, 122, 118, 8)}`],
  cat: ['猫，看心情', `<path d="M44 40L88 76H132L176 40V146A56 56 0 0 1 120 202H100A56 56 0 0 1 44 146Z" fill="var(--f)"/>${eyes(84, 136, 120)}<path d="M102 146H118L110 156Z" fill="var(--b)"/>`],
  robot: ['机器人，按流程来', `<path d="M104 30H116V58H104Z" fill="var(--f)"/><circle cx="110" cy="30" r="13" fill="var(--f)"/><path d="M42 58H178V166H42ZM66 178H154V202H66Z" fill="var(--f)"/><path d="M66 90H154V122H66Z" fill="var(--b)"/><circle cx="90" cy="106" r="9" fill="var(--f)"/><circle cx="130" cy="106" r="9" fill="var(--f)"/><path d="M84 140H136V148H84Z" fill="var(--b)"/>`],
  cloud: ['云，飘着的', `<path d="M58 176A40 40 0 0 1 52 97A56 56 0 0 1 158 82A48 48 0 0 1 166 176Z" fill="var(--f)"/>${eyes(90, 134, 124)}<path d="M98 146Q112 158 126 146" fill="none" stroke="var(--b)" stroke-width="7" stroke-linecap="round"/>`],
  rock: ['石头，不动', `<path d="M30 196L48 106L104 58L166 78L194 196Z" fill="var(--f)"/><path d="M80 126H104M126 126H150" stroke="var(--b)" stroke-width="10" stroke-linecap="round"/><path d="M98 160H132" stroke="var(--b)" stroke-width="8" stroke-linecap="round"/>`],
  rocket: ['火箭，说走就走', `<path d="M110 22Q162 70 154 158H66Q58 70 110 22Z" fill="var(--f)"/><path d="M62 112L34 168V190L66 170ZM158 112L186 168V190L154 170ZM84 166H136L110 208Z" fill="var(--f)"/>${eyes(94, 126, 100)}`],
  snail: ['蜗牛，慢慢来', `<circle cx="128" cy="114" r="66" fill="var(--f)"/><path d="M128 114m-34 0a34 34 0 1 1 34 34" fill="none" stroke="var(--b)" stroke-width="11" stroke-linecap="round"/><path d="M22 190V122A20 20 0 0 1 62 122V152H196Q206 190 180 190ZM26 104L18 78M50 100L58 76" fill="var(--f)" stroke="var(--f)" stroke-width="8" stroke-linecap="round"/><circle cx="42" cy="126" r="7" fill="var(--b)"/>`],
  battery: ['电池，靠充电', `<path d="M86 28H134V48H86Z" fill="var(--f)"/><path d="M60 48H160V202H60Z" fill="var(--f)"/>${eyes(90, 130, 104)}<path d="M76 160H144V186H76Z" fill="var(--b)"/>`],
  megaphone: ['喇叭，什么都说', `<path d="M34 88H78L172 38V182L78 132H34Z" fill="var(--f)"/><path d="M58 136H92L104 196H72Z" fill="var(--f)"/>${eyes(112, 144, 104)}<path d="M186 84Q202 110 186 136" fill="none" stroke="var(--f)" stroke-width="12" stroke-linecap="round"/>`],
};
export const character = (name, size, f, b) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="16 26 188 188" style="--f: ${f}; --b: ${b}">${CHARACTERS[name][1]}</svg>`;

// Parts are centred on 0,0 inside ±120 × ±52. Colour letters are filled in from the palette:
// {A} light, {B} tint, {C} accent, {D} ink, {E} second accent; {L} = the outline.
const slab = (fill, extra = '', h = 14) => `<path d="M-120 0L-40 -40H120L40 0Z" fill="${fill}" {L}/><path d="M-120 0H40V${h}H-120ZM40 0L120 -40V${h - 40}L40 ${h}Z" fill="${fill}" {L}/>${extra}`;
export const PARTS = {
  cap: ['梯形帽盖，键帽、瓶盖', '<path d="M-120 60L-88 -52Q0 -34 88 -52L120 60Z" fill="{A}" {L}/><path d="M-88 -52Q0 -78 88 -52Q0 -34 -88 -52Z" fill="{B}" {L}/>'],
  housing: ['带槽的外壳', '<path d="M-96 46L-78 -34H78L96 46Z" fill="{B}" {L}/><rect x="-34" y="-34" width="68" height="26" fill="{D}"/>'],
  stem: ['十字轴心、会动的零件', '<rect x="-58" y="-4" width="116" height="62" fill="{C}" {L}/><path d="M-14 -4V-56H14V-4M-34 -44H34V-20H-34Z" fill="{C}" {L}/><path d="M58 14L76 26L58 42" fill="{C}" {L}/>'],
  spring: ['弹簧', `<path d="${[0, 1, 2, 3, 4, 5].map((i) => `M-40 ${-62 + i * 22}C-40 ${-50 + i * 22} 40 ${-50 + i * 22} 40 ${-62 + i * 22}S-40 ${-52 + i * 22} -40 ${-40 + i * 22}`).join('')}" fill="none" {L}/>`],
  contact: ['一对金属触片', '<path d="M-54 44V-40H-20V44M20 44V-20Q48 -44 54 -14V44" fill="{E}" {L}/>'],
  base: ['带插脚的底座', '<path d="M-104 -40H104L88 44H-88Z" fill="{D}" {L}/><path d="M-46 46V84M34 46V84" fill="none" stroke="{E}" stroke-width="12"/>'],
  glass: ['一片玻璃，屏幕盖板', slab('{A}', '<path d="M-58 -10L-28 -30M-34 -8L6 -34" fill="none" stroke="{D}" stroke-width="4" stroke-linecap="round" opacity=".55"/>', 6)],
  sheet: ['一张薄片，膜、纸、布', slab('{B}', '', 6)],
  panel: ['发亮的面板，显示层', slab('{C}', '', 8)],
  frame: ['中空的框，中框、边框', '<path d="M-120 0L-40 -40H120L40 0ZM-78 -7H30L78 -33H-28Z" fill="{B}" fill-rule="evenodd" {L}/><path d="M-120 0H40V16H-120ZM40 0L120 -40V-24L40 16Z" fill="{B}" {L}/>'],
  board: ['电路板，带芯片', slab('{E}', '<path d="M-52 -8L-24 -22H16L-12 -8ZM30 -20L46 -28H76L60 -20ZM26 -8L34 -12H52L44 -8Z" fill="{D}"/>', 8)],
  battery: ['电池，一整块', slab('{D}', '<path d="M-20 -20H20M2 -27L-4 -13" stroke="{E}" stroke-width="6" stroke-linecap="round" fill="none"/>', 24)],
  plate: ['实心厚板，底板、后盖', slab('{D}', '', 14)],
  lens: ['镜片，圆而透', '<ellipse cx="0" cy="0" rx="96" ry="34" fill="{A}" {L}/><ellipse cx="0" cy="-4" rx="66" ry="21" fill="{B}" {L}/><path d="M-36 -8Q-14 -20 14 -18" fill="none" {L}/>'],
  ring: ['圆环、垫圈', '<path d="M-96 0A96 32 0 0 0 96 0V16A96 32 0 0 1 -96 16Z" fill="{C}" {L}/><path d="M-96 0A96 32 0 0 1 96 0A96 32 0 0 1 -96 0ZM-50 0A50 15 0 0 0 50 0A50 15 0 0 0 -50 0Z" fill="{C}" fill-rule="evenodd" {L}/>'],
  disc: ['圆柱、圆饼', '<path d="M-96 -14A96 30 0 0 1 96 -14V18A96 30 0 0 1 -96 18Z" fill="{B}" {L}/><ellipse cx="0" cy="-14" rx="96" ry="30" fill="{A}" {L}/>'],
  dome: ['半圆顶，面包盖、灯罩', '<path d="M-112 40Q-112 -52 0 -52Q112 -52 112 40Q112 50 100 50H-100Q-112 50 -112 40Z" fill="{E}" {L}/><path d="M-46 -20L-36 -14M-6 -30L6 -28M38 -16L48 -20M-16 2L-4 0" {L} fill="none"/>'],
  wave: ['波浪边的一层，菜叶、滤纸', '<path d="M-124 -8Q-104 -26 -84 -8T-42 -8T0 -8T42 -8T84 -8T124 -8Q118 22 92 14T44 18T-4 16T-52 18T-96 14Q-122 18 -124 -8Z" fill="{B}" {L}/>'],
  bar: ['圆角厚块，肉饼、把手', '<rect x="-112" y="-22" width="224" height="46" rx="22" fill="{D}" {L}/>'],
  tray: ['浅底，面包底、托盘', '<path d="M-112 -24H112V0Q108 30 76 30H-76Q-108 30 -112 0Z" fill="{E}" {L}/>'],
  box: ['方盒子，电机、模块', '<path d="M-70 -24L-30 -50H90L50 -24ZM-70 -24H50V50H-70ZM50 -24L90 -50V24L50 50Z" fill="{C}" {L}/>'],
  bolt: ['螺丝、长轴', '<path d="M-44 -52H44V-26H-44ZM-16 -26H16V44L0 60L-16 44Z" fill="{A}" {L}/><path d="M-16 -8L16 -16M-16 10L16 2M-16 28L16 20" {L} fill="none"/>'],
};
/** A part by name, or drawn by hand: [{ d, fill }] with fill one of A–E or none. */
export function part(p, c) {
  const line = `stroke="${c.line}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
  const g = p.draw ? p.draw.map((x) => `<path d="${x.d}" fill="${x.fill ? `{${x.fill}}` : 'none'}" {L}/>`).join('') : PARTS[p.shape][1];
  return g.replace(/\{L\}/g, line).replace(/\{([A-E])\}/g, (_, k) => c[k]);
}

// One idea, one figure. Each returns { svg, labels: [[x, y, colour, align, text, width]] } on 1080 × 1010.
// c: bg, shape, dot, on (words on the shape), ink (words on the background).
const circle = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
export const IDEAS = {
  inside: ['大的里面只有一点点', 'a 是大圆，b 是圆里的小点', (c, a, b) => ({ svg: circle(450, 370, 620, c.shape) + circle(508, 598, 38, c.dot), labels: [[84, 96, c.on, 'left', a], [570, 572, c.on, 'left', b]] })],
  overlap: ['两样东西有交集', 'a、b 是两个圆，mid 是交集', (c, a, b, m) => ({ svg: `${circle(355, 540, 345, c.shape)}<circle cx="725" cy="540" r="345" fill="none" stroke="${c.shape}" stroke-width="10"/><path d="M540 248.8A345 345 0 0 1 540 831.2A345 345 0 0 1 540 248.8Z" fill="${c.dot}"/>`, labels: [[90, 516, c.on, 'left', a, 270], [720, 516, c.ink, 'right', b, 270], [420, 516, c.onDot, 'center', m || '', 240]] })],
  gap: ['两边够不着', 'a 在左，b 在右，中间是空的', (c, a, b) => ({ svg: circle(40, 500, 440, c.shape) + circle(1040, 500, 440, c.shape) + circle(540, 950, 38, c.dot), labels: [[84, 474, c.on, 'left', a, 340], [656, 474, c.on, 'right', b, 340]] })],
  iceberg: ['露出来的只是一小块', 'a 是水上的一角，b 是水下的部分', (c, a, b) => ({ svg: `<path d="M548 62L612 140L650 158L716 300H404L452 196L500 164Z" fill="${c.dot}"/><path d="M404 300H716L858 392L930 566L846 742L700 838L590 1000L452 900L286 806L176 610L236 418Z" fill="${c.shape}"/><path d="M716 300L640 520L846 742M640 520L700 838M640 520L404 300M176 610L640 520" fill="none" stroke="${c.on}" stroke-width="3" opacity=".28"/><path d="M0 300H404M716 300H1080" stroke="${c.shape}" stroke-width="8"/>`, labels: [[84, 222, c.ink, 'left', a, 300], [270, 600, c.on, 'center', b, 440, 92]] })],
  balance: ['小的反而更重', 'a 是翘起来的大块，b 是压下去的小块', (c, a, b) => ({ svg: `<path d="M540 640L690 940H390Z" fill="${c.shape}"/><path d="M60 480L1020 780" stroke="${c.shape}" stroke-width="22" stroke-linecap="round"/>${circle(262, 306, 224, c.shape)}${circle(948, 700, 52, c.dot)}`, labels: [[100, 280, c.on, 'center', a, 324], [560, 560, c.ink, 'right', b, 440]] })],
  odd: ['一堆里只有一个不一样', 'a 是其余的，b 是那一个', (c, a, b) => ({ svg: [...Array(42).keys()].map((i) => (i === 24 ? '' : circle(147 + (i % 7) * 131, 176 + Math.floor(i / 7) * 131, 46, c.shape))).join('') + circle(147 + 3 * 131, 176 + 3 * 131, 84, c.dot), labels: [[84, 42, c.ink, 'left', a, 440], [556, 42, c.dotInk, 'right', b, 440]] })],
  grow: ['从很小长到很大', 'a 是起点，b 是后来', (c, a, b) => ({ svg: circle(112, 860, 28, c.dot) + circle(232, 812, 62, c.shape) + circle(430, 690, 130, c.shape) + circle(860, 340, 400, c.shape), labels: [[84, 920, c.ink, 'left', a, 420], [640, 314, c.on, 'center', b, 400]] })],
  tangle: ['从一团乱到一条线', 'a 是乱的那头，b 是理顺的那头', (c, a, b) => ({ svg: `<path d="M150 330C40 520 330 760 420 520S120 180 250 280S560 640 330 720S30 420 240 420S520 280 420 250S140 560 300 600S560 520 690 520H1010" fill="none" stroke="${c.shape}" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>${circle(1000, 520, 38, c.dot)}`, labels: [[84, 820, c.ink, 'left', a, 420], [576, 590, c.ink, 'right', b, 460]] })],
};
