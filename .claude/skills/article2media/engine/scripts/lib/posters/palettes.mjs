// Three palettes per poster type; the first is the default. Each is made for its type — the ranking needs a ramp,
// the quiz one colour a cell, the map lines that stay apart — so palettes are not shared between types.
export const PALETTES = {
  tier: {
    heat: { zh: '火热', head: '#160500', on: '#FFFFFF', bands: [['#FF3D14', '#160500'], ['#FF9A1F', '#1A0D00'], ['#F5D565', '#1D1700'], ['#C5CCD3', '#1B2026'], ['#8A929B', '#0E1114']] },
    cobalt: { zh: '钴蓝', head: '#F4F1E8', on: '#0A1440', bands: [['#1B3BFF', '#FFFFFF'], ['#7C9BFF', '#050D33'], ['#BFD0FF', '#0A1440'], ['#DAD7CC', '#23221E'], ['#A9A698', '#1A1916']] },
    berry: { zh: '莓果', head: '#FFFFFF', on: '#3A0326', bands: [['#D9006C', '#FFFFFF'], ['#FF7DB6', '#3A0326'], ['#FFC2DC', '#3A0326'], ['#D8D3E6', '#2A2438'], ['#9C95B0', '#17121F']] },
  },
  data: {
    blue: { zh: '白底蓝柱', bg: '#FFFFFF', ink: '#0A0F1E', mut: '#4A5268', lead: '#1F3BFF', on: '#FFFFFF', bar: '#0A0F1E', hot: '#FF4D2E' },
    night: { zh: '黑底荧光', bg: '#0E1210', ink: '#F1F5EC', mut: '#A7B2A8', lead: '#C6FF3D', on: '#0E1210', bar: '#4C5A50', hot: '#FF7A59' },
    rose: { zh: '粉底正红', bg: '#FFD3DC', ink: '#3B0612', mut: '#7A2A3B', lead: '#D3002F', on: '#FFFFFF', bar: '#3B0612', hot: '#FFFFFF' },
  },
  quiz: {
    pop: { zh: '黑底撞色', bg: '#111111', on: '#FFFFFF', cells: [['#F7B500', '#1B1300'], ['#1E4FD8', '#FFFFFF'], ['#CFE3D4', '#10301C'], ['#F0502D', '#1E0500'], ['#E9B9F2', '#33063C'], ['#0B6B53', '#E8FFE9']] },
    soda: { zh: '白底汽水', bg: '#FFFFFF', on: '#14213D', cells: [['#FF8FB1', '#3D0015'], ['#7BDFF2', '#06303A'], ['#FFE45E', '#332B00'], ['#5B3DF5', '#FFFFFF'], ['#B9F18C', '#143300'], ['#FF6B35', '#2A0B00']] },
    forest: { zh: '墨绿暖色', bg: '#0C2B23', on: '#F6EBCF', cells: [['#F6EBCF', '#0C2B23'], ['#E4572E', '#1F0700'], ['#8FC1A9', '#07241B'], ['#F2B134', '#2B1C00'], ['#C9D8F0', '#0D2140'], ['#7A1E3A', '#FFE3EA']] },
  },
  redline: {
    red: { zh: '灰底红笔', bg: '#E3E5E8', ink: '#151515', paper: '#FFFFFF', gone: '#6B6B6B', pen: '#C40024', tag: '#B80022' },
    blue: { zh: '黄底蓝笔', bg: '#F7D13D', ink: '#17150A', paper: '#FFFDF4', gone: '#6E6A5C', pen: '#1437D1', tag: '#1430B8' },
    ink: { zh: '深蓝底红笔', bg: '#16233F', ink: '#1A1A1A', paper: '#FBFAF5', gone: '#6B6B6B', pen: '#D1261B', tag: '#FFB19F', out: '#FFFFFF' },
  },
  idea: {
    lilac: { zh: '浅紫黑圆', bg: '#C7BCF5', ink: '#15101F', shape: '#15101F', on: '#FFFFFF', dot: '#FF5B1F', onDot: '#1A0700', dotInk: '#7A1E00' },
    lemon: { zh: '明黄红点', bg: '#FFDD2D', ink: '#181400', shape: '#181400', on: '#FFFFFF', dot: '#E8112D', onDot: '#FFFFFF', dotInk: '#A30A1D' },
    cobalt: { zh: '冷灰钴蓝', bg: '#E8ECEF', ink: '#0B1238', shape: '#1233E0', on: '#FFFFFF', dot: '#FFC400', onDot: '#231A00', dotInk: '#6B4E00' },
  },
  receipt: {
    orange: { zh: '橙', bg: '#FF6A13', paper: '#FDFDFB', ink: '#141414' },
    blue: { zh: '湖蓝', bg: '#1E6BFF', paper: '#FFFFFF', ink: '#0B1020' },
    pink: { zh: '玫粉', bg: '#FF8DB4', paper: '#FFFDF8', ink: '#24060F' },
  },
  life: {
    yellow: { zh: '明黄', bg: '#FFD21F', ink: '#14110A', hot: '#D5200F' },
    mist: { zh: '雾蓝', bg: '#BFD7E6', ink: '#0B1E30', hot: '#E8420F' },
    wine: { zh: '酒红', bg: '#5A0F22', ink: '#FFE6D2', hot: '#FFB238' },
  },
  dialogue: {
    pine: { zh: '松绿', bg: '#0F3B2E', ink: '#E7F0D6', who: '#F2B84B', lead: '#FFFFFF' },
    paper: { zh: '素白朱红', bg: '#F1F1EE', ink: '#1A1A1A', who: '#B3261E', lead: '#B3261E' },
    indigo: { zh: '靛蓝', bg: '#1C2466', ink: '#DCE3FF', who: '#FF9E7A', lead: '#FFFFFF' },
  },
  atlas: {
    pink: { zh: '粉底酒红', bg: '#F6BFD0', ink: '#4B0B22' },
    mint: { zh: '薄荷墨绿', bg: '#BFE8D2', ink: '#063325' },
    cobalt: { zh: '钴蓝反白', bg: '#1A38C9', ink: '#FFFFFF' },
  },
  anatomy: {
    sky: { zh: '浅蓝', bg: '#BCD9E8', ink: '#0C2340', line: '#0C2340', A: '#FFFFFF', B: '#8FB9D0', C: '#FF4A2B', D: '#0C2340', E: '#F3C64B' },
    butter: { zh: '奶黄', bg: '#FFE08A', ink: '#2B1605', line: '#2B1605', A: '#FFFFFF', B: '#8CC084', C: '#E4452B', D: '#5B2E14', E: '#F29F3D' },
    night: { zh: '夜蓝线稿', bg: '#101B3B', ink: '#EAF0FF', line: '#EAF0FF', A: '#33488A', B: '#5C7BD6', C: '#FF6A4D', D: '#1D2C5E', E: '#F0B93A' },
  },
  metro: {
    day: { zh: '日间', bg: '#F3F5F2', ink: '#101418', stop: '#FFFFFF', lines: ['#E5202B', '#0067C5', '#FFB800', '#009B63'] },
    night: { zh: '夜间', bg: '#11161D', ink: '#F4F6F8', stop: '#11161D', lines: ['#FF5A5F', '#3FA9FF', '#FFD23F', '#3DDC97'] },
    pastel: { zh: '浅紫', bg: '#E4DCFA', ink: '#1D1236', stop: '#FFFFFF', lines: ['#6B2FE0', '#E8541E', '#0E8F7E', '#D61F78'] },
  },
  calendar: {
    wine: { zh: '酒红橙', bg: '#4A0A1C', ink: '#FFD9C7', off: '#FF8A5C', onOff: '#2A0710', soft: '#E59A8E' },
    ink: { zh: '墨蓝黄', bg: '#0C1B4D', ink: '#E8EDFF', off: '#FFD02E', onOff: '#1A1400', soft: '#98A8E0' },
    white: { zh: '白底正红', bg: '#FFFFFF', ink: '#1A1A1A', off: '#D8102A', onOff: '#FFFFFF', soft: '#8A5A5A' },
  },
  frontpage: {
    grey: { zh: '新闻纸灰', bg: '#DADCD6', ink: '#111111', box: '#111111', on: '#FFFFFF', card: '#F6F7F2', hot: '#111111' },
    salmon: { zh: '财经粉', bg: '#FFDCC5', ink: '#2A120B', box: '#8E1B2F', on: '#FFFFFF', card: '#FFF6EF', hot: '#8E1B2F' },
    white: { zh: '白底红框', bg: '#FFFFFF', ink: '#101010', box: '#E0151E', on: '#FFFFFF', card: '#FFFFFF', hot: '#C20D16' },
  },
  // Colours of the photo poster come out of the picture; a palette only says how.
  photo: {
    tint: { zh: '跟着底图的深浅字', tone: 'tint' },
    pure: { zh: '纯白或纯黑', tone: 'pure' },
    hot: { zh: '大字取底图里的第二种颜色', tone: 'hot' },
  },
};
