// Line icons for the illustrated manual, on a 48 × 48 grid. The cards' doodles, plus a few signs they lack.
import { DOODLES } from '../cards/doodles.mjs';
const own = {
  spark: { zh: '星芒', d: ['M24 8V40', 'M8 24H40', 'M13 13L35 35', 'M35 13L13 35'] },
  check: { zh: '对勾', d: ['M10 26L20 36L39 13'] },
  cross: { zh: '叉', d: ['M12 12L36 36', 'M36 12L12 36'] },
  shield: { zh: '盾牌，关卡', d: ['M24 6L39 12V24C39 33 32 39 24 42C16 39 9 33 9 24V12Z', 'M24 16V31', 'M17 23H31'] },
  list: { zh: '列表', d: ['M10 13H38', 'M10 24H38', 'M10 35H38'] },
  layers: { zh: '分层', d: ['M24 8L41 17L24 26L7 17Z', 'M7 25L24 34L41 25', 'M7 33L24 42L41 33'] },
  image: { zh: '图片', d: ['M7 10H41V38H7Z', 'M7 33L18 22L27 31L33 25L41 33'] },
  bolt: { zh: '闪电', d: ['M27 5L11 27H23L20 43L37 20H25Z'] },
};
export const ICONS = { ...DOODLES, ...own };
export const icon = (name) => `<svg class="ic" viewBox="0 0 48 48">${(ICONS[name] || ICONS.spark).d.map((d) => `<path d="${d}"/>`).join('')}</svg>`;
