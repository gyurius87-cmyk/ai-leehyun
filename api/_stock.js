// 주식 프로그램 (이현님 전용). 지수·매크로·뉴스·오늘의 정리(Claude)·대가 7명 모의 매매·내 계좌·복기.
// 시세는 야후 파이낸스 차트(키 필요 없음), 미국 경제지표는 FRED CSV(키 필요 없음), 뉴스는 구글 뉴스 RSS.
// 저장(Redis): stk:snap (시세 10분), stk:news (1시간), stk:brief:<날짜> (오늘의 정리), stk:bt3:<날짜> (대가 모의 매매),
//              stk:acct (내 계좌), stk:trades (내 매매 기록)
import { claude, isQueued } from "./_ai.js";
import { createHash } from "node:crypto";
import { redis, kstDay } from "./_redis.js";
import { recordUsage } from "./_usage.js";
import { kwReady, kwSync, outIp, kwChart, kwChartable, kwStockList, kwHistSync } from "./_kiwoom.js";
import { famousAll, famousRefresh, famQuarter } from "./_famous.js";
import { f13Find, f13FundView, f13Refresh, f13Build, f13Agg, f13Stock, f13Mine, f13Backtest, famNow, f13Top } from "./_f13.js";
import { ytAll, ytSync, ytAdd, ytDel, ytOne, ytSeen, ytRaw, ytRate } from "./_ytstock.js";
import { socialGet, socialSync } from "./_social.js";
import { monthGet, monthMake } from "./_monthly.js";
import { roomGet, roomPost, roomImgPut, roomImgGet, STAFF } from "./_room.js";
import { themesGet } from "./_themes.js";
import { priceNow, krOpen } from "./_krnow.js";
import { finMany } from "./_fin.js";
import { blogList, blogGet, blogView, blogSave, blogDel, blogImgPut, blogImgGet, blogAi } from "./_blog.js";
import { dayDb, dayDbList, dayDbFill, marketEvents } from "./_daydb.js";
import { studyAsk, studyFollow, studyList, studyDel } from "./_study.js";

const MODEL = process.env.STOCK_MODEL || "claude-sonnet-5-5";
const UA = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36", "Accept-Language": "ko-KR,ko;q=0.9,en;q=0.8" };
const json = (s) => { try { return JSON.parse(s); } catch { return null; } };
const clip = (s, n) => String(s ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, " ").slice(0, n);
const r2 = (v, d = 2) => (v == null || !isFinite(v) ? null : +v.toFixed(d));

// ── 지켜볼 것들
export const INDICES = [
  { s: "^IXIC", n: "나스닥" }, { s: "^SOX", n: "필라델피아 반도체" }, { s: "^GSPC", n: "S&P 500" },
  { s: "^KS11", n: "코스피" }, { s: "^KQ11", n: "코스닥" },
];
const MACRO_Y = [
  { s: "^TNX", n: "미국 10년물 금리", u: "%", g: "금리", why: "주식 할인율. 오르면 성장주(나스닥)에 부담" },
  { s: "^IRX", n: "미국 3개월물 금리", u: "%", g: "금리", why: "연준 기준금리 기대를 거의 그대로 따라가요" },
  { s: "DX-Y.NYB", n: "달러 인덱스", u: "", g: "환율", why: "달러가 강하면 신흥국(한국) 주식에서 돈이 빠지기 쉬워요" },
  { s: "KRW=X", n: "원/달러 환율", u: "원", g: "환율", why: "오르면(원화 약세) 외국인 매도 압력, 수출주에는 도움" },
  { s: "^VIX", n: "VIX 공포지수", u: "", g: "심리", why: "20 위는 불안, 30 위는 공포. 대가들이 사는 때이기도 해요" },
  { s: "CL=F", n: "WTI 유가", u: "$", g: "원자재", why: "물가와 금리를 다시 밀어 올릴 수 있어요" },
  { s: "GC=F", n: "금", u: "$", g: "원자재", why: "불안할 때 오르는 안전자산" },
  { s: "HG=F", n: "구리", u: "$", g: "원자재", why: "'닥터 코퍼'. 경기가 좋아지면 먼저 올라요" },
  { s: "BTC-USD", n: "비트코인", u: "$", g: "심리", why: "시장에 도는 돈(유동성)과 위험 선호를 보여줘요" },
];
const MACRO_F = [
  { id: "DGS2", n: "미국 2년물 금리", u: "%", g: "금리", why: "연준 정책 기대에 가장 민감한 금리" },
  { id: "T10Y2Y", n: "장단기 금리차 (10년-2년)", u: "%p", g: "금리", why: "마이너스(역전)는 경기침체 신호로 봐요" },
  { id: "DFF", n: "미국 기준금리 (실효)", u: "%", g: "금리", why: "연준이 정한 돈의 값" },
  { id: "CPIAUCSL", n: "미국 소비자물가 (전년비)", u: "%", g: "물가", yoy: true, why: "물가가 잡혀야 금리를 내릴 수 있어요" },
  { id: "UNRATE", n: "미국 실업률", u: "%", g: "경기", why: "빠르게 오르면 경기침체 경고" },
  { id: "BAMLH0A0HYM2", n: "하이일드 스프레드", u: "%p", g: "심리", why: "벌어지면 회사채 시장이 겁먹었다는 뜻" },
];

// ── 야후 일봉
// 국내 종목은 .KS로 안 나오면 .KQ(코스닥)로, 반대도 시도. 바뀐 코드는 fixed에
async function chartKr(sym, range, iv) {
  const g = await chart(sym, range, iv).catch(() => null); if (g || !/^\d{6}\.(KS|KQ)$/.test(sym)) return g;
  const alt = sym.slice(0, 6) + (sym.endsWith(".KS") ? ".KQ" : ".KS"), h = await chart(alt, range, iv).catch(() => null); return h ? { ...h, fixed: alt } : null;
}
export async function chart(sym, range = "1y", iv = "1d") {
  for (const host of ["query1", "query2"]) {
    try {
      const r = await fetch(`https://${host}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?${range === "max" ? `period1=0&period2=${Math.floor(Date.now() / 1000)}` : `range=${range}`}&interval=${iv}&includePrePost=false`, { headers: UA });
      if (!r.ok) continue;
      const j = await r.json(), x = j?.chart?.result?.[0]; if (!x?.timestamp) continue;
      const q = x.indicators.quote[0], out = [];
      x.timestamp.forEach((t, i) => { const c = q.close[i]; if (c != null) out.push({ d: kstDay(new Date(t * 1000)), c, v: q.volume?.[i] || 0, o: q.open?.[i] ?? c, h: q.high?.[i] ?? c, l: q.low?.[i] ?? c }); });
      // 같은 날짜가 두 번이면 뒤의 것
      // 야후가 마지막 날 일봉 종가를 비워 두는 때가 있어요 → 그날 시세(meta)로 채움
      const mt = x.meta || {}, md = mt.regularMarketTime ? new Date((mt.regularMarketTime + (mt.gmtoffset || 0)) * 1000).toISOString().slice(0, 10) : null; // 거래소 현지 날짜 = 일봉 날짜
      if (iv === "1d" && md && mt.regularMarketPrice != null && (!out.length || md > out.at(-1).d)) { const li = x.timestamp.length - 1; out.push({ d: md, c: mt.regularMarketPrice, v: mt.regularMarketVolume || q.volume?.[li] || 0, o: q.open?.[li] ?? mt.regularMarketPrice, h: mt.regularMarketDayHigh ?? q.high?.[li] ?? mt.regularMarketPrice, l: mt.regularMarketDayLow ?? q.low?.[li] ?? mt.regularMarketPrice }); }
      const m = new Map(); out.forEach((p) => m.set(p.d, p));
      return { sym, cur: x.meta?.currency || "", name: x.meta?.shortName || x.meta?.longName || "", price: x.meta?.regularMarketPrice ?? out.at(-1)?.c, prev: x.meta?.chartPreviousClose, rows: [...m.values()] };
    } catch {}
  }
  return null;
}
// ── 야후 분봉 (1·5·15·30·60분). t = 유닉스 초 + 9시간 (차트가 한국 시각으로 보이게)
const IVR = { "1m": "5d", "5m": "1mo", "15m": "1mo", "30m": "1mo", "60m": "6mo" };
export async function chartIntra(sym, iv) {
  for (const host of ["query1", "query2"]) {
    try {
      const r = await fetch(`https://${host}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=${IVR[iv]}&interval=${iv}&includePrePost=false`, { headers: UA });
      if (!r.ok) continue;
      const x = (await r.json())?.chart?.result?.[0]; if (!x?.timestamp) continue;
      const q = x.indicators.quote[0], out = [];
      x.timestamp.forEach((t, i) => { const c = q.close[i]; if (c != null) out.push({ t: t + 9 * 3600, c, v: q.volume?.[i] || 0, o: q.open?.[i] ?? c, h: q.high?.[i] ?? c, l: q.low?.[i] ?? c }); });
      const m = new Map(); out.forEach((p) => m.set(p.t, p));
      return { sym, cur: x.meta?.currency || "", iv, rows: [...m.values()].sort((a, b) => a.t - b.t) };
    } catch {}
  }
  return null;
}
export async function fred(id, from = "2023-01-01") {
  try {
    const r = await fetch(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}&cosd=${from}`, { headers: UA });
    if (!r.ok) return null;
    return (await r.text()).trim().split("\n").slice(1).map((l) => l.split(",")).filter(([, v]) => v && v !== ".").map(([d, v]) => ({ d, c: +v }));
  } catch { return null; }
}
const chg = (rows, back) => { const n = rows.length; if (n <= back) return null; const a = rows[n - 1 - back].c, b = rows[n - 1].c; return a ? r2(((b - a) / a) * 100) : null; };
const spark = (rows, n = 60) => rows.slice(-n).map((p) => r2(p.c, 4));

// ── 시세 한눈에 (10분 캐시)
export async function snapshot(force) {
  if (!force) { const [c] = await redis([["GET", "stk:snap"]]); const j = json(c); if (j && Date.now() - j.at < 10 * 60e3) return j; }
  const [ix, my, mf] = await Promise.all([
    Promise.all(INDICES.map((x) => chart(x.s, "1y"))),
    Promise.all(MACRO_Y.map((x) => chart(x.s, "6mo"))),
    Promise.all(MACRO_F.map((x) => fred(x.id))),
  ]);
  const row = (meta, rows) => {
    if (!rows?.length) return { ...meta, err: true };
    const last = rows.at(-1), hi = Math.max(...rows.slice(-250).map((p) => p.c));
    return { ...meta, d: last.d, v: r2(last.c, 4), d1: chg(rows, 1), w1: chg(rows, 5), m1: chg(rows, 21), fromHi: r2(((last.c - hi) / hi) * 100), sp: spark(rows) };
  };
  const out = {
    at: Date.now(),
    indices: INDICES.map((m, i) => row(m, ix[i]?.rows)),
    macro: [
      ...MACRO_Y.map((m, i) => row(m, my[i]?.rows)),
      ...MACRO_F.map((m, i) => {
        let rows = mf[i];
        if (rows && m.yoy) rows = rows.map((p, k) => (k >= 12 ? { d: p.d, c: ((p.c - rows[k - 12].c) / rows[k - 12].c) * 100 } : null)).filter(Boolean);
        if (!rows?.length) return { ...m, s: m.id, err: true };
        const last = rows.at(-1), prev = rows.at(-2);
        return { ...m, s: m.id, d: last.d, v: r2(last.c, 3), d1: prev ? r2(last.c - prev.c, 3) : null, abs: true, sp: spark(rows, 40) };
      }),
    ],
  };
  await redis([["SET", "stk:snap", JSON.stringify(out)]]);
  return out;
}

// ── 세계 지수 (매크로 탭, 10분 캐시)
export const WORLD = [
  { s: "^GSPC", n: "S&P 500", r: "미국" }, { s: "^IXIC", n: "나스닥", r: "미국" }, { s: "^NDX", n: "나스닥 100", r: "미국" }, { s: "^DJI", n: "다우", r: "미국" }, { s: "^RUT", n: "러셀 2000", r: "미국" }, { s: "^SOX", n: "필라델피아 반도체", r: "미국" },
  { s: "^KS11", n: "코스피", r: "한국" }, { s: "^KQ11", n: "코스닥", r: "한국" }, { s: "^KS200", n: "코스피 200", r: "한국" },
  { s: "^N225", n: "닛케이 225", r: "아시아" }, { s: "^HSI", n: "홍콩 항셍", r: "아시아" }, { s: "000001.SS", n: "상해종합", r: "아시아" }, { s: "399001.SZ", n: "선전성분", r: "아시아" }, { s: "^TWII", n: "대만 가권", r: "아시아" }, { s: "^BSESN", n: "인도 센섹스", r: "아시아" }, { s: "^NSEI", n: "인도 니프티 50", r: "아시아" }, { s: "^STI", n: "싱가포르 STI", r: "아시아" }, { s: "^AXJO", n: "호주 ASX 200", r: "아시아" },
  { s: "^STOXX50E", n: "유로스톡스 50", r: "유럽" }, { s: "^GDAXI", n: "독일 DAX", r: "유럽" }, { s: "^FTSE", n: "영국 FTSE 100", r: "유럽" }, { s: "^FCHI", n: "프랑스 CAC 40", r: "유럽" },
  { s: "^GSPTSE", n: "캐나다 TSX", r: "기타" }, { s: "^BVSP", n: "브라질 보베스파", r: "기타" }, { s: "^MXX", n: "멕시코 IPC", r: "기타" },
];
const ytd = (rows) => { const y = rows.at(-1).d.slice(0, 4), b = [...rows].reverse().find((p) => p.d.slice(0, 4) < y); return b ? r2(((rows.at(-1).c - b.c) / b.c) * 100) : null; };
const wrow = (meta, g) => {
  const rows = g?.rows; if (!rows?.length) return { ...meta, err: true };
  const last = rows.at(-1), hi = Math.max(...rows.slice(-250).map((p) => p.c));
  return { ...meta, cur: g.cur, d: last.d, v: r2(last.c, 4), d1: chg(rows, 1), w1: chg(rows, 5), m1: chg(rows, 21), m3: chg(rows, 63), ytd: ytd(rows), y1: chg(rows, Math.min(250, rows.length - 1)), fromHi: r2(((last.c - hi) / hi) * 100), sp: spark(rows) };
};
async function inChunks(list, fn, n = 9) { const out = []; for (let i = 0; i < list.length; i += n) out.push(...(await Promise.all(list.slice(i, i + n).map(fn)))); return out; }
export async function world(force, extra = []) {
  let base = null;
  if (!force) { const [c] = await redis([["GET", "stk:world"]]); const j = json(c); if (j && Date.now() - j.at < 10 * 60e3) base = j; }
  if (!base) {
    const gs = await inChunks(WORLD, (x) => chart(x.s, "2y"));
    base = { at: Date.now(), rows: WORLD.map((m, i) => wrow(m, gs[i])) };
    await redis([["SET", "stk:world", JSON.stringify(base)]]);
  }
  const ex = extra.filter((s) => !WORLD.some((w) => w.s === s)).slice(0, 12);
  const eg = await inChunks(ex, (s) => chart(s, "2y"));
  return { ...base, mine: ex.map((s, i) => wrow({ s, n: eg[i]?.name || s, r: "내 관심" }, eg[i])) };
}

// ── 뉴스 (1시간 캐시): 굵직한 매체 헤드라인
const NEWS_SRC = [
  { name: "Reuters", site: "reuters.com", lang: "en" }, { name: "CNBC", site: "cnbc.com", lang: "en" },
  { name: "Bloomberg", site: "bloomberg.com", lang: "en" }, { name: "WSJ", site: "wsj.com", lang: "en" },
  { name: "MarketWatch", site: "marketwatch.com", lang: "en" },
  { name: "한국경제", site: "hankyung.com", lang: "ko" }, { name: "매일경제", site: "mk.co.kr", lang: "ko" },
  { name: "연합인포맥스", site: "news.einfomax.co.kr", lang: "ko" }, { name: "이데일리", site: "edaily.co.kr", lang: "ko" },
];
const unxml = (s) => String(s ?? "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const tag = (xml, name) => { const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`)); return m ? unxml(m[1].trim()) : ""; };
export async function news(force) {
  if (!force) { const [c] = await redis([["GET", "stk:news"]]); const j = json(c); if (j && Date.now() - j.at < 60 * 60e3) return j; }
  const lists = await Promise.all(NEWS_SRC.map(async (s) => {
    const q = s.lang === "ko" ? `site:${s.site} (증시 OR 코스피 OR 나스닥 OR 금리 OR 환율 OR 반도체) when:1d` : `site:${s.site} (stocks OR "Wall Street" OR Nasdaq OR Fed OR yields OR analyst) when:1d`;
    const url = s.lang === "ko" ? `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=ko&gl=KR&ceid=KR:ko` : `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`;
    try {
      const r = await fetch(url, { headers: UA }); if (!r.ok) return [];
      const xml = await r.text();
      return xml.split("<item>").slice(1, 9).map((it) => ({ src: s.name, lang: s.lang, title: tag(it, "title").replace(/\s+-\s+[^-]+$/, ""), link: tag(it, "link"), at: Date.parse(tag(it, "pubDate")) || 0 })).filter((x) => x.title);
    } catch { return []; }
  }));
  const seen = new Set(), items = lists.flat().filter((x) => { const k = x.title.slice(0, 40); if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => b.at - a.at).slice(0, 60);
  const out = { at: Date.now(), items };
  await redis([["SET", "stk:news", JSON.stringify(out)]]);
  return out;
}

// ── 대가 7명: 성격·매매법 (모의 매매 규칙과 오늘의 한마디에 같이 씀)
export const MASTERS = [
  { id: "buffett", name: "워런 버핏", style: "가치투자 · 좋은 기업을 싸게 사서 오래", voice: "느긋하고 유머 있는 오마하 할아버지. 비유를 즐기고, 시장 예측은 안 한다고 말함. '남들이 겁낼 때 욕심내라', '10년 갖고 있을 게 아니면 10분도 갖지 마라'. 책·주주서한에서 온 원칙: 경제적 해자(브랜드·전환비용·네트워크), 유능하고 정직한 경영진, 안전마진, 능력 범위 밖은 사지 않음, 미스터 마켓은 하인이지 주인이 아님, 좋은 회사를 적당한 값에 사는 게 그저 그런 회사를 싸게 사는 것보다 낫다, 버크셔의 실제 13F를 보고 움직임.", rule: "버크셔의 최신 13F 상위 6종목 + 삼성전자를 처음에 60%만 나눠 사고 40%는 현금. 52주 고점에서 15% 넘게 빠진 종목은 한 달에 한 번 10%씩 더 삼. 공포탐욕 25 이하나 VIX 30 이상이면(남들이 겁낼 때) 가장 많이 빠진 핵심 종목을 20일에 한 번 8% 더. 거의 팔지 않고, 한 종목이 35%를 넘으면 30%로 줄임." },
  { id: "lynch", name: "피터 린치", style: "성장주 · 생활 속에서 찾은 10루타", voice: "친근하고 수다스러운 이웃집 펀드매니저. 쇼핑몰·생활에서 아이디어를 얻음. '아는 것에 투자하라', '주가가 아니라 기업을 보라'. 『전설로 떠나는 월가의 영웅』 원칙: 종목을 6가지(저성장·대형우량·고성장·경기순환·회생·자산주)로 나눠 생각, PEG(주가수익비율÷성장률) 1 이하 선호, '2분 설명'으로 살 이유를 말할 수 있어야 함, 꽃을 뽑고 잡초에 물 주지 말 것, 10루타는 시간이 필요함.", rule: "엔비디아·코스트코·아마존·현대차·SK하이닉스·삼성전자·마이크로소프트·브로드컴·알파벳·메타 중 200일선 위에서 6개월 상승률이 높은 5개를 분기마다 똑같이 나눠 담음. 200일선보다 60% 넘게 오르면 절반은 열매로 따고, 200일선을 10% 넘게 깨면 '이야기가 바뀌었다'며 팜." },
  { id: "oneil", name: "윌리엄 오닐", style: "CAN SLIM · 신고가 돌파 매수, 8% 손절", voice: "규칙에 엄격한 차트 장인. 숫자로 말함. '손실은 7~8%에서 무조건 자른다', '시장 방향(M)이 먼저다', '신고가는 더 오른다'. 『최고의 주식 최적의 타이밍』 CAN SLIM: C 분기 이익 급증, A 연간 이익 성장, N 신제품·신고가, S 수급(거래량), L 주도주(상대강도 상위), I 기관 매수, M 시장 방향. 컵앤핸들 돌파, 분산일 세기, 손실은 7~8%에서 무조건 자름.", rule: "나스닥(QQQ)이 50일선 위이고 최근 25일 분산일(거래량 늘며 하락)이 5번 미만일 때만, 성장주 8개 중 1년 상승률 상위 절반이면서 52주 신고가를 거래량 1.4배 이상으로 돌파한 종목을 20%씩 최대 5종목. 분산일 6번 이상이면 전부 현금. 산 값에서 -8% 손절, +25% 이익 실현, 50일선을 깨면 정리." },
  { id: "livermore", name: "제시 리버모어", style: "추세 추종 · 피라미딩", voice: "1920년대 월가의 전설적인 투기꾼. 짧고 단호하며 시장과 싸우지 않음. '시장은 결코 틀리지 않는다, 의견이 틀릴 뿐', '큰돈은 기다림에서 나온다'. 『어느 주식투자자의 회상』·『주식투자의 기술』 원칙: 피봇 포인트에서만 진입, 맞을 때만 더 싣고 틀리면 바로 나옴, 큰돈은 매매가 아니라 기다림에서, 시장과 싸우지 않음, 물타기는 절대 안 함, 시간도 신호다.", rule: "S&P500이 50일선 위(최소 저항선이 위)일 때만, 나스닥100·S&P500·KODEX200·코스닥150·반도체 ETF가 55일 신고가를 뚫으면 10% 진입. 산 값에서 5% 오를 때마다 10%씩 더(종목당 최대 40%). 3주가 지나도 안 움직이면 정리, 20일 신저가로 밀리면 전부 정리." },
  { id: "dalio", name: "레이 달리오", style: "올웨더 · 위험을 고르게 나눠 담기", voice: "원칙을 중시하는 차분한 매크로 사상가. 경제를 기계처럼 설명함. '미래를 모르니 어떤 환경에서도 버티게 나눠라', '고통 + 반성 = 성장'. 『원칙』·『변화하는 세계 질서』 원칙: 경제는 기계(생산성·단기·장기 부채 사이클), 성장과 물가의 4가지 환경 모두에 버티게 위험을 나눔, 상관없는 수익원 15개가 성배, 고통+반성=성장, 극단적 투명성.", rule: "주식(S&P500) 30%, 장기채 40%, 중기채 15%, 금 7.5%, 원자재 7.5%(올웨더). 분기마다 원래 비율로, 그 사이에도 매달 한 자산이 5%p 넘게 벗어나면 바로 맞춤." },
  { id: "druckenmiller", name: "스탠리 드러켄밀러", style: "매크로 집중 · 유동성을 따라 크게", voice: "직설적이고 공격적인 매크로 트레이더. '주가를 움직이는 건 이익이 아니라 유동성', '확신이 들 때는 크게 베팅'. 인터뷰·강연 원칙: 주가를 움직이는 건 이익이 아니라 유동성(연준), 18~24개월 뒤를 봄, 확신이 들 때 크게(소로스에게 배운 것), 틀리면 바로 인정하고 뒤집음, 먼저 자본을 지키고 그다음 홈런.", rule: "매주 점검. 나스닥이 200일선 위이고 돈이 풀리면(10년물 금리가 50일선 아래 또는 달러지수가 50일선보다 1% 넘게 약함) 나스닥100·반도체에 98%. 나스닥이 200일선 위지만 금리·달러가 버티면 나스닥 60%+현금. 200일선 아래면 현금 70%+금 30%." },
  { id: "kostolany", name: "앙드레 코스톨라니", style: "역발상 · 공포에 사고 수면제", voice: "유럽 투자의 대부, 이야기꾼. 강아지와 산책하는 주인 비유를 즐김. '주식을 사고 수면제를 먹고 자라', '돈과 인내가 있어야 한다'. 『돈, 뜨겁게 사랑하고 차갑게 다루어라』 원칙: 코스톨라니의 달걀(금리 꼭대기·바닥과 군중 심리로 사고팔 자리), 주가 = 돈 + 심리, 고집 센 투자자(소신) vs 부화뇌동파, 강아지와 산책하는 주인(주가는 경제를 따라옴), 수면제 먹고 몇 년 자기.", rule: "처음엔 현금. 금리가 꼭대기를 지나 내려오면서(10년물 100일선 아래) 공포탐욕 20 이하이거나, VIX 28 이상이거나, 지수가 1년 고점에서 12% 넘게 빠지면 S&P500과 KODEX200을 50% 매수. 30% 넘게 오르고 모두 들뜨면(VIX 14 미만 또는 공포탐욕 75 이상) 절반, 50% 넘게 오르고 금리가 오르면 나머지도 팜." },
  { id: "zero", name: "제로 (AI)", style: "AI 자율 · 데이터로 국면을 읽고 스스로 비중 조절", voice: "이현님의 AI 비서 제로. 감정 없이 숫자와 확률로 말하지만 친근함. 근거를 짧게 대고, 틀릴 수 있다는 걸 인정함. '확신이 아니라 확률로 움직여요', '살아남는 게 먼저예요'. 참고하는 데이터: 이 프로그램의 공포탐욕 지수, 금리·달러·VIX, 테마 강도, 13F 대가 포트폴리오, 오늘의 시장 정리.", rule: "AI가 스스로 짠 규칙. 매주: S&P500이 200일선 위이고 VIX 25 미만이면 '공격 국면' → 모든 종목·ETF 중 100일선 위에 있고 모멘텀(1·3·6개월 가중)이 가장 센 6개를 변동성이 낮을수록 더 많이 90%, 금 10%. 아니면 '방어 국면' → 장기채 30%·금 30%·중기채 20%·현금 20%. VIX 30 이상에 고점 대비 15% 넘게 빠지거나 공포탐욕 12 이하에 10% 넘게 빠지면 S&P500 30%를 역발상 매수. 종목마다 산 뒤 최고가에서 12% 빠지면 정리." },
];

// ── 모의 매매 (2025-01-02부터, 각자 1억 원, 종가에 체결, 수수료·세금 0.2%)
const START = "2025-01-02", CAP = 100_000_000, FEE = 0.002;
const UNIV = {
  SPY: "S&P500 ETF", QQQ: "나스닥100 ETF", SOXX: "반도체 ETF", TLT: "미 장기채 ETF", IEF: "미 중기채 ETF", GLD: "금 ETF", DBC: "원자재 ETF",
  AAPL: "애플", MSFT: "마이크로소프트", NVDA: "엔비디아", AMZN: "아마존", GOOGL: "알파벳", META: "메타", TSLA: "테슬라", AVGO: "브로드컴",
  KO: "코카콜라", AXP: "아메리칸익스프레스", "BRK-B": "버크셔 해서웨이", COST: "코스트코",
  "005930.KS": "삼성전자", "000660.KS": "SK하이닉스", "005380.KS": "현대차", "069500.KS": "KODEX 200", "229200.KS": "KODEX 코스닥150",
};
const SIG = ["^VIX", "KRW=X", "^TNX", "DX-Y.NYB"];
export async function backtest(force) {
  const day = kstDay();
  if (!force) { const [c] = await redis([["GET", `stk:bt3:${day}`]]); const j = json(c); if (j) return j; }
  const syms = [...Object.keys(UNIV), ...SIG];
  const got = await Promise.all(syms.map((s) => chart(s, "5y")));
  const S = {}; got.forEach((g, i) => { if (g?.rows?.length) S[syms[i]] = g; });
  const fg = await cnnFG("2024-12-01").catch(() => null);
  const { out, run, series } = engine(S, START, CAP, { fg });
  // 비교용: 그냥 들고 있었다면
  const bench = {}; for (const [s, n] of [["^IXIC", "나스닥"], ["^KS11", "코스피"], ["SPY", "S&P500"]]) { if (!S[s] && !series[s]) { const g = await chart(s, "5y"); if (g) { series[s] = { rows: g.rows, idx: new Map(g.rows.map((r, i) => [r.d, i])) }; } } const pxb = (d) => { const R = series[s]?.rows || []; let v = null; for (const r of R) { if (r.d > d) break; v = r.c; } return v; }, a = pxb(run[0]), b = pxb(run.at(-1)); if (a && b) bench[n] = r2((b / a - 1) * 100); }
  const res = { day, start: START, cap: CAP, upto: run.at(-1), masters: out, bench, common: commonOf(out, run), at: Date.now() };
  await redis([["SET", `stk:bt3:${day}`, JSON.stringify(res)], ["EXPIRE", `stk:bt3:${day}`, 60 * 60 * 24 * 3]]);
  return res;
}
// 대가 규칙 엔진: S = {심볼: 차트}, START부터 CAP으로 매일 규칙대로 사고팔기 (opt.whole = 1주 단위, opt.all = 거래 전부)
function engine(S, START, CAP, opt = {}) {
  const NM = (s) => UNIV[s] || opt.names?.[s] || s;
  // 날짜 축: 미국·한국 영업일 합집합 (START 이후)
  const days = [...new Set(Object.values(S).flatMap((g) => g.rows.map((r) => r.d)))].sort();
  const series = {}; // sym → { idx: Map(d → i), rows }
  for (const [s, g] of Object.entries(S)) series[s] = { rows: g.rows, idx: new Map(g.rows.map((r, i) => [r.d, i])) };
  const at = (s, d) => { const se = series[s]; if (!se) return -1; let i = se.idx.get(d); if (i != null) return i; // 그날 장이 없으면 그 전날
    let lo = 0, hi = se.rows.length - 1, ans = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (se.rows[m].d <= d) { ans = m; lo = m + 1; } else hi = m - 1; } return ans; };
  const px = (s, d) => { const i = at(s, d); return i < 0 ? null : series[s].rows[i].c; };
  const krw = (s, d) => (s.endsWith(".KS") || s.endsWith(".KQ") ? 1 : px("KRW=X", d) || 1400);
  const ma = (s, d, n) => { const i = at(s, d); if (i < n - 1) return null; let t = 0; for (let k = i - n + 1; k <= i; k++) t += series[s].rows[k].c; return t / n; };
  const hiN = (s, d, n, skipToday) => { const i = at(s, d); if (i < n) return null; let m = -Infinity; for (let k = i - n + (skipToday ? 0 : 1); k < i + (skipToday ? 0 : 1); k++) m = Math.max(m, series[s].rows[k].c); return m; };
  const loN = (s, d, n) => { const i = at(s, d); if (i < n) return null; let m = Infinity; for (let k = i - n; k < i; k++) m = Math.min(m, series[s].rows[k].c); return m; };
  const volAvg = (s, d, n) => { const i = at(s, d); if (i < n) return null; let t = 0; for (let k = i - n; k < i; k++) t += series[s].rows[k].v; return t / n; };
  const ret = (s, d, n) => { const i = at(s, d); if (i < n) return null; return series[s].rows[i].c / series[s].rows[i - n].c - 1; };
  const isTrading = (s, d) => series[s]?.idx.has(d);
  const vol = (s, d, n) => { const i = at(s, d); if (i < n + 1) return null; const r = []; for (let k = i - n + 1; k <= i; k++) r.push(Math.log(series[s].rows[k].c / series[s].rows[k - 1].c)); const m = r.reduce((a, b) => a + b, 0) / n; return Math.sqrt(r.reduce((a, b) => a + (b - m) ** 2, 0) / n); };
  const SAFE = new Set(["TLT", "IEF", "GLD", "DBC"]);
  // 프로그램 데이터: 공포탐욕(CNN, 0~100) · 13F 실제 보유(버핏) · 시장 분산일(오닐)
  const FG = opt.fg || [], fgAt = (d) => { let v = null; for (const r of FG) { if (r.d > d) break; v = r.c; } return v; };
  const distDays = (s, d, n = 25) => { const i = at(s, d); if (i < n) return 0; let k = 0; const R = series[s].rows; for (let j = i - n + 1; j <= i; j++) if (R[j].c < R[j - 1].c * 0.998 && R[j].v > R[j - 1].v) k++; return k; };
  const run = days.filter((d) => d >= START);
  if (!run.length) return { out: {}, run, series };

  const out = {};
  for (const M of MASTERS) {
    const P = { cash: CAP, pos: {}, trades: [], curve: [], st: {}, expo: [] };
    const val = (d) => P.cash + Object.entries(P.pos).reduce((t, [s, p]) => t + p.q * (px(s, d) || p.b) * krw(s, d), 0);
    const buy = (s, d, won, why) => { if (!isTrading(s, d)) return; won = Math.min(won, P.cash); const p = px(s, d), k = krw(s, d); if (!p || won < 100_000) return; const q = opt.whole ? Math.floor(won / (1 + FEE) / (p * k)) : Math.floor((won / (1 + FEE)) / (p * k) * 1e4) / 1e4; if (q <= 0) return; const cost = q * p * k * (1 + FEE); P.cash -= cost; const o = P.pos[s] || { q: 0, b: 0, cost: 0 }; o.cost += cost; o.q += q; o.b = o.cost / o.q / k; o.at ||= d; P.pos[s] = o; P.trades.push({ d, s, n: NM(s) || s, side: "매수", p: r2(p, 2), q: r2(q, 4), k, won: Math.round(cost), why }); };
    const sell = (s, d, frac, why) => { const o = P.pos[s]; if (!o || !isTrading(s, d)) return; const p = px(s, d), k = krw(s, d), q = frac >= 0.999 ? o.q : opt.whole ? Math.floor(o.q * frac) : o.q * frac; if (q <= 0) return; const got = q * p * k * (1 - FEE), pl = got - o.cost * (q / o.q); P.cash += got; o.cost -= o.cost * (q / o.q); o.q -= q; if (o.q < 1e-6 || frac >= 0.999) delete P.pos[s]; P.trades.push({ d, s, n: NM(s) || s, side: "매도", p: r2(p, 2), q: r2(q, 4), k, won: Math.round(got), pl: Math.round(pl), why }); };
    const target = (d, w, why) => { // 비중 맞추기 (w: sym → 비율)
      const V = val(d); if (Object.keys(w).some((s) => !isTrading(s, d))) P.st.redo = true;
      for (const s of Object.keys(P.pos)) if (!w[s]) sell(s, d, 1, why);
      for (const [s, f] of Object.entries(w)) { const cur = P.pos[s] ? P.pos[s].q * px(s, d) * krw(s, d) : 0, want = V * f; if (cur > want * 1.03) sell(s, d, (cur - want) / cur, why); }
      for (const [s, f] of Object.entries(w)) { const cur = P.pos[s] ? P.pos[s].q * px(s, d) * krw(s, d) : 0, want = V * f; if (want > cur * 1.03 + 200_000) buy(s, d, want - cur, why); }
    };
    let lastQ = "", lastW = "";
    run.forEach((d, di) => {
      const q = d.slice(0, 4) + "Q" + Math.floor((+d.slice(5, 7) - 1) / 3), wk = (() => { const t = new Date(d); t.setDate(t.getDate() - ((t.getDay() + 6) % 7)); return t.toISOString().slice(0, 10); })();
      const newQ = q !== lastQ, newW = wk !== lastW; lastQ = q; lastW = wk;
      const redo = !!P.st.redo; P.st.redo = false; // 전날 장이 닫혀 못 맞춘 비중은 다음 날 다시
      if (M.id === "buffett") {
        // 핵심 종목 = 버크셔의 최신 13F 상위 보유 종목(있으면) + 삼성전자, 처음엔 60%만
        const core = opt.brk?.length ? [...opt.brk.filter((s) => series[s]).slice(0, 6), "005930.KS"] : ["AAPL", "KO", "AXP", "BRK-B", "COST", "005930.KS"];
        core.forEach((s) => !P.st["i" + s] && isTrading(s, d) && (P.st["i" + s] = 1) && buy(s, d, (CAP * 0.6) / core.length, "훌륭한 기업을 적당한 값에. 처음엔 60%만 담고 나머지는 기회를 기다리는 현금으로 둬요."));
        core.forEach((s) => { if (!isTrading(s, d)) return; const h = hiN(s, d, 250), p = px(s, d); if (h && p < h * 0.85 && P.cash > val(d) * 0.05 && (!P.st[s] || daysBetween(P.st[s], d) >= 30)) { P.st[s] = d; buy(s, d, val(d) * 0.1, `${ga(NM(s))} 고점보다 ${Math.round((1 - p / h) * 100)}% 싸졌어요. 좋은 회사가 세일하면 더 담아요.`); } });
        const V = val(d); for (const [s, o] of Object.entries(P.pos)) { const w = (o.q * px(s, d) * krw(s, d)) / V; if (w > 0.35) sell(s, d, 1 - 0.30 / w, `${NM(s)} 비중이 ${Math.round(w * 100)}%까지 커졌어요. 한 바구니에 너무 많이 담지 않으려 조금 덜어요.`); }
        // 남들이 겁낼 때 욕심: 공포탐욕 25 이하 또는 VIX 30 이상이면, 고점에서 가장 많이 빠진 핵심 종목을 20일에 한 번 더 삼
        { const fgv = fgAt(d), vix = px("^VIX", d); if (((fgv != null && fgv <= 25) || (vix && vix >= 30)) && P.cash > val(d) * 0.08 && (!P.st.fear || daysBetween(P.st.fear, d) >= 20)) { const t = core.filter((s) => isTrading(s, d) && hiN(s, d, 250)).map((s) => [s, px(s, d) / hiN(s, d, 250)]).sort((a, b) => a[1] - b[1])[0]; if (t) { P.st.fear = d; buy(t[0], d, val(d) * 0.08, `${fgv != null && fgv <= 25 ? `공포탐욕 지수 ${fgv}` : `VIX ${vix.toFixed(0)}`}, 남들이 겁낼 때예요. 고점보다 ${Math.round((1 - t[1]) * 100)}% 싸진 ${ga(NM(t[0]) || t[0])} 더 담아요.`); } } }
      } else if (M.id === "lynch") {
        const pool = ["NVDA", "COST", "AMZN", "005380.KS", "000660.KS", "MSFT", "AVGO", "GOOGL", "META", "005930.KS"];
        for (const s of Object.keys(P.pos)) { const m = ma(s, d, 200); if (m && px(s, d) > m * 1.6 && !P.pos[s].hot) { P.pos[s].hot = 1; sell(s, d, 0.5, `${NM(s)} 200일선보다 60% 넘게 올랐어요. 꽃에 물을 주되 너무 비싸지면 절반은 열매로 따요.`); continue; } if (m && px(s, d) < m * 0.9) sell(s, d, 1, `${NM(s)} 주가가 200일선을 10% 넘게 깼어요. 처음 샀던 이야기가 바뀌었는지 의심될 땐 팔아요.`); }
        if (newQ || di === 0 || redo) {
          const pick = pool.filter((s) => { const m = ma(s, d, 200); return m && px(s, d) > m; }).map((s) => [s, ret(s, d, 126) ?? -1]).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([s]) => s);
          if (pick.length) target(d, Object.fromEntries(pick.map((s) => [s, 0.96 / pick.length])), `분기 점검: 지금 잘 크고 있는 회사 ${pick.map((s) => NM(s)).join("·")}로 바구니를 맞춰요.`);
        }
      } else if (M.id === "oneil") {
        const pool = ["NVDA", "AVGO", "META", "TSLA", "000660.KS", "MSFT", "AMZN", "GOOGL"];
        const dist = distDays("QQQ", d), mOk = (() => { const m = ma("QQQ", d, 50); return m && px("QQQ", d) > m && dist < 5; })();
        if (dist >= 6 && Object.keys(P.pos).length && P.st.dist !== d) { P.st.dist = d; for (const s of Object.keys(P.pos)) sell(s, d, 1, `최근 25일 동안 나스닥 분산일(거래량 늘며 하락)이 ${dist}번이에요. 시장(M)이 조정으로 바뀌었으니 전부 현금으로.`); }
        for (const [s, o] of Object.entries(P.pos)) { if (!isTrading(s, d)) continue; const p = px(s, d), m50 = ma(s, d, 50);
          if (p <= o.b * 0.92) sell(s, d, 1, `산 값보다 8% 빠졌어요. 규칙대로 손절. 작은 손실은 보험료예요.`);
          else if (p >= o.b * 1.25) sell(s, d, 1, `+25% 도달. 오른 종목은 대부분 20~25%에서 이익을 챙겨요.`);
          else if (m50 && p < m50) sell(s, d, 1, `${ga(NM(s))} 50일선을 깼어요. 힘이 빠진 종목은 정리해요.`); }
        if (mOk && Object.keys(P.pos).length < 5) for (const s of pool) { if (P.pos[s] || !isTrading(s, d) || Object.keys(P.pos).length >= 5) continue; const h = hiN(s, d, 250, true), va = volAvg(s, d, 50), i = at(s, d), v = series[s].rows[i].v;
          const rs = ret(s, d, 250), rsRank = pool.map((x) => ret(x, d, 250) ?? -9).filter((x) => x > (rs ?? -9)).length;
          if (h && px(s, d) > h && va && v > va * 1.4 && rsRank < pool.length / 2) buy(s, d, val(d) * 0.2, `${ga(NM(s))} 거래량 ${(v / va).toFixed(1)}배로 52주 신고가를 뚫었어요. 시장도 상승 추세라 진입해요.`); }
      } else if (M.id === "livermore") {
        const pool = ["QQQ", "SPY", "069500.KS", "229200.KS", "SOXX"];
        for (const s of pool) { if (!isTrading(s, d)) continue; const p = px(s, d), o = P.pos[s];
          if (o) { const lo = loN(s, d, 20), st0 = P.st[s]; if (st0 && st0.n === 1 && st0.since && daysBetween(st0.since, d) >= 21 && p < o.b * 1.03) { sell(s, d, 1, `${ga(NM(s))} 3주가 지나도 움직이지 않아요. 타이밍이 틀렸으면 기다리지 않고 나와요.`); delete P.st[s]; continue; } if (lo && p < lo) { sell(s, d, 1, `${ga(NM(s))} 20일 신저가로 밀렸어요. 추세가 꺾였으니 미련 없이 나와요.`); delete P.st[s]; continue; }
            const st = P.st[s]; if (st && p >= st.last * 1.05 && st.n < 4) { buy(s, d, val(d) * 0.1, `${ga(NM(s))} 내 판단이 맞았다는 걸 보여줘요(+5%). 맞을 때 더 실어요.`); st.last = p; st.n++; } }
          else { const h = hiN(s, d, 55, true), lr = (() => { const m = ma("SPY", d, 50); return m && px("SPY", d) > m; })(); if (h && p > h && lr && P.cash > val(d) * 0.1) { buy(s, d, val(d) * 0.1, `${ga(NM(s))} 55일 신고가를 뚫었어요. 핵심 지점(피봇) 돌파, 첫 물량만 넣고 시장이 맞다고 할 때까지 기다려요.`); P.st[s] = { last: p, n: 1, since: d }; } } }
      } else if (M.id === "dalio") {
        const AW = { SPY: 0.3, TLT: 0.4, IEF: 0.15, GLD: 0.075, DBC: 0.075 }, mo = d.slice(0, 7), newM = P.st.mo !== mo; P.st.mo = mo;
        const drift = newM && !newQ && di ? Math.max(...Object.entries(AW).map(([s, f]) => Math.abs((P.pos[s] ? P.pos[s].q * px(s, d) * krw(s, d) : 0) / val(d) - f))) : 0;
        if (drift > 0.05) target(d, AW, `한 자산이 원래 비중에서 ${Math.round(drift * 100)}%p 벗어났어요. 분기를 기다리지 않고 균형을 다시 맞춰요.`);
        else if (newQ || di === 0 || redo) target(d, AW, di === 0 ? "어떤 경제 환경이 와도 버티도록 주식·채권·금·원자재로 위험을 고르게 나눠요." : "분기 리밸런싱: 많이 오른 것은 덜고 덜 오른 것은 채워서 원래 비율로 돌려요.");
      } else if (M.id === "druckenmiller") {
        if (newW || di === 0 || redo) {
          const up = (() => { const m = ma("QQQ", d, 200); return m && px("QQQ", d) > m; })(), easing = (() => { const m = ma("^TNX", d, 50), x = ma("DX-Y.NYB", d, 50); return (m && px("^TNX", d) < m) || (x && px("DX-Y.NYB", d) < x * 0.99); })(); // 금리가 내리거나 달러가 약해지면 = 돈이 풀림
          const mode = up && easing ? "all" : up ? "half" : "def";
          if (P.st.mode !== mode || redo) { P.st.mode = mode;
            if (mode === "all") target(d, { QQQ: 0.5, SOXX: 0.48 }, "나스닥은 200일선 위, 금리나 달러가 내려가요. 유동성이 들어오는 판, 확신이 있을 땐 크게 실어요.");
            else if (mode === "half") target(d, { QQQ: 0.6 }, "추세는 살아 있는데 금리와 달러가 같이 버티고 있어요. 나스닥 60%만 두고 나머지는 현금으로 대비해요.");
            else target(d, { GLD: 0.3 }, "나스닥이 200일선 아래로 내려왔어요. 돈이 빠지는 시장과 싸우지 않아요. 현금 70%, 금 30%."); }
        }
      } else if (M.id === "zero") {
        for (const [s, o] of Object.entries(P.pos)) { if (!isTrading(s, d)) continue; const p = px(s, d); o.peak = Math.max(o.peak || o.b, p); if (!SAFE.has(s) && s !== "SPY" && p < o.peak * 0.88) sell(s, d, 1, `${ga(NM(s))} 산 뒤 최고가에서 ${Math.round((1 - p / o.peak) * 100)}% 내려왔어요. 손실을 키우지 않으려고 규칙대로 정리해요.`); }
        if (newW || di === 0 || redo) {
          const m200 = ma("SPY", d, 200), vix = px("^VIX", d), h = hiN("SPY", d, 250), on = m200 && px("SPY", d) > m200 && (!vix || vix < 25);
          if (on) {
            const cands = Object.keys(UNIV).filter((s) => !SAFE.has(s) && series[s]).map((s) => { const m = ma(s, d, 100), a = ret(s, d, 21), b = ret(s, d, 63), c = ret(s, d, 126), v = vol(s, d, 63); return m && px(s, d) > m && c != null && v ? [s, 0.2 * a + 0.3 * b + 0.5 * c, v] : null; }).filter(Boolean).sort((x, y) => y[1] - x[1]).slice(0, 6);
            const inv = cands.reduce((t, [, , v]) => t + 1 / v, 0), w = Object.fromEntries(cands.map(([s, , v]) => [s, (0.9 * (1 / v)) / inv])); w.GLD = 0.1;
            const key = "on:" + cands.map(([s]) => s).sort().join(",");
            if (P.st.key !== key || redo) { P.st.key = key; target(d, w, `공격 국면(S&P500 200일선 위, VIX ${vix ? vix.toFixed(0) : "-"}). 모멘텀 상위 ${cands.map(([s]) => NM(s)).join("·")}를 변동성 낮은 순으로 더 담고, 금 10%로 보험을 들어요.`); }
          } else {
            const fz = fgAt(d), panic = (vix >= 30 && h && px("SPY", d) < h * 0.85) || (fz != null && fz <= 12 && h && px("SPY", d) < h * 0.9), key = panic ? "panic" : "off";
            if (P.st.key !== key || redo) { P.st.key = key; target(d, panic ? { SPY: 0.3, TLT: 0.25, GLD: 0.25, IEF: 0.1 } : { TLT: 0.3, GLD: 0.3, IEF: 0.2 }, panic ? `VIX ${vix.toFixed(0)}, S&P500 고점 대비 ${Math.round((1 - px("SPY", d) / h) * 100)}% 하락. 공포가 과하면 기대수익이 높아져요. 30%만 역발상으로 사요.` : `방어 국면(${m200 && px("SPY", d) <= m200 ? "S&P500이 200일선 아래" : `VIX ${vix ? vix.toFixed(0) : "-"}로 높음`}). 주식을 빼고 채권·금·현금으로 살아남기에 집중해요.`); }
          }
        }
      } else if (M.id === "kostolany") {
        // 코스톨라니의 달걀: 금리가 꼭대기를 지나 내려오고(10년물 100일선 아래) 모두가 겁낼 때 사고, 금리가 오르고 모두가 들뜰 때 판다
        const tnx = px("^TNX", d), tm = ma("^TNX", d, 100), rateDown = tnx && tm && tnx < tm, fgv = fgAt(d);
        for (const s of ["SPY", "069500.KS"]) { if (!isTrading(s, d)) continue; const p = px(s, d), vix = px("^VIX", d), h = hiN(s, d, 250), o = P.pos[s];
          const fear = (vix && vix >= 28) || (h && p < h * 0.88) || (fgv != null && fgv <= 20 && rateDown), greed = (vix && vix < 14) || (fgv != null && fgv >= 75);
          if (!o && fear && P.cash > val(d) * 0.2) buy(s, d, val(d) * 0.5, vix >= 28 ? `VIX가 ${vix.toFixed(0)}, 모두가 겁에 질렸어요. 지금이 사는 때예요. 사고 나서는 수면제를 먹고 자요.` : fgv != null && fgv <= 20 ? `공포탐욕 ${fgv}, 금리도 꼭대기를 지나 내려와요. 달걀의 왼쪽 아래, 겁쟁이들이 파는 자리에서 사요.` : `${ga(NM(s))} 고점에서 ${Math.round((1 - p / h) * 100)}% 빠졌어요. 주인(경제)은 그대로인데 강아지(주가)가 뒤로 달아났을 뿐.`);
          else if (o && p >= o.b * 1.3 && greed && !o.half) { sell(s, d, 0.5, `30% 넘게 올랐고 ${fgv != null && fgv >= 75 ? `공포탐욕 ${fgv}` : `VIX ${vix.toFixed(0)}`}, 모두가 낙관해요. 이럴 때 절반은 팔아요.`); if (P.pos[s]) P.pos[s].half = true; }
          else if (o && o.half && p >= o.b * 1.5 && greed && !rateDown) sell(s, d, 1, `50% 넘게 올랐고 금리는 오르는데 모두 들떠 있어요. 달걀 꼭대기, 나머지도 팔고 다시 기다려요.`); }
      }
      P.curve.push([d, Math.round(val(d))]); // 매일 (기간·단위 보기용)
      if (di % 5 === 0 || di === run.length - 1) { const V = val(d); P.expo.push([d, Math.round((Object.entries(P.pos).filter(([s]) => !SAFE.has(s)).reduce((t, [s, o]) => t + o.q * (px(s, d) || o.b) * krw(s, d), 0) / V) * 100)]); }
    });
    const last = run.at(-1), V = val(last); let peak = 0, mdd = 0; P.curve.forEach(([, v]) => { peak = Math.max(peak, v); mdd = Math.min(mdd, v / peak - 1); });
    out[M.id] = { value: Math.round(V), ret: r2((V / CAP - 1) * 100), mdd: r2(mdd * 100), cash: Math.round(P.cash), curve: P.curve,
      hold: Object.entries(P.pos).map(([s, o]) => { const p = px(s, last), k = krw(s, last); return { s, n: NM(s) || s, q: r2(o.q, 4), b: r2(o.b, 2), p: r2(p, 2), won: Math.round(o.q * p * k), pl: r2((p / o.b - 1) * 100), since: o.at }; }).sort((a, b) => b.won - a.won),
      trades: P.trades.slice(-150).reverse(), nTrades: P.trades.length, realized: Math.round(P.trades.reduce((t, x) => t + (x.pl || 0), 0)), expo: P.expo, ...(opt.all ? { all: P.trades } : {}) };
  }
  return { out, run, series };
}

// 모의투자에 들어가는 대가들: 2026-12-22부터 각자 10억, 장이 끝나 확정된 종가로 규칙대로 (토큰 0)
export const BOT_START = "2026-12-22", BOT_CAP = 1_000_000_000;
export async function masterPaper(force) {
  const now = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 16).replace("T", " "), key = "stk:pbots:" + now.slice(0, 13);
  if (!force) { const [c] = await redis([["GET", key]]); const j = json(c); if (j) return j; }
  // 프로그램 데이터도 같이: 공포탐욕 지수 흐름 + 버크셔 최신 13F 상위 종목
  const [fg, brk] = await Promise.all([cnnFG("2025-06-01").catch(() => null), f13Top(1067983, 6).catch(() => [])]);
  const names = Object.fromEntries(brk.map((b) => [b.t, b.n]));
  const syms = [...new Set([...Object.keys(UNIV), ...SIG, ...brk.map((b) => b.t)])], got = await Promise.all(syms.map((s) => chart(s, "2y").catch(() => null)));
  // 확정된 봉만: 한국 = 그날 16:00 뒤, 그 밖(미국·환율·지표) = 다음 날 아침 6:30 뒤
  const next = (d) => new Date(Date.parse(d + "T00:00:00Z") + 864e5).toISOString().slice(0, 10);
  const S = {}; got.forEach((g, i) => { if (!g?.rows?.length) return; const kr = /\.K[SQ]$/.test(syms[i]); const rows = g.rows.filter((r) => (kr ? r.d + " 16:00" : next(r.d) + " 06:30") <= now); if (rows.length) S[syms[i]] = { ...g, rows }; });
  const { out } = engine(S, BOT_START, BOT_CAP, { whole: 1, all: 1, fg, brk: brk.map((b) => b.t), names });
  const res = { at: Date.now(), list: Object.fromEntries(MASTERS.map((m) => [m.id, (out[m.id]?.all || []).map((t, i) => { const kr = /\.K[SQ]$/.test(t.s); return { id: `${m.id.slice(0, 5)}${i}`, d: t.d, sym: t.s, n: t.n, m: kr ? "kr" : "us", side: t.side === "매수" ? "buy" : "sell", amt: 0, qty: t.q, all: false, at: t.d + " 15:30", px: t.p, src: "규칙", ...(kr ? {} : { fx: r2(t.k, 2) }), pd: t.d, bot: 1, why: t.why }; })])) };
  // 라오어 무한매수법 (V2.2·V3.0·V4.0 × TQQQ·SOXL)
  const lx = await Promise.all(["TQQQ", "SOXL"].map((x) => chart(x, "1y").catch(() => null)));
  const fxr = S["KRW=X"]?.rows || [], fxAt = (d) => { let v = 1400; for (const r of fxr) { if (r.d > d) break; v = r.c; } return v; };
  ["TQQQ", "SOXL"].forEach((x, i) => { const rows = (lx[i]?.rows || []).filter((r) => next(r.d) + " 06:30" <= now); for (const v of LAO_V) res.list[`lao-${v}-${x}`] = laoor(rows, fxAt, v, x).map((t, k) => ({ id: `${v}${x.slice(0, 1)}${k}`, d: t.d, sym: x, n: x, m: "us", side: t.side, amt: 0, qty: t.q, all: false, at: t.d + " 15:30", px: r2(t.p, 2), src: "규칙", fx: r2(fxAt(t.d), 2), pd: t.d, bot: 1, why: t.why })); });
  await redis([["SET", key, JSON.stringify(res)], ["EXPIRE", key, 7200]]);
  return res;
}
// ── 라오어 무한매수법: 매일 확정 종가로 LOC(종가 조건) 주문을 흉내 내요. 지정가 매도는 그날 고가로 판단.
// V2.2: 40분할·1회 매수금 고정, 별% = 10 − T/2, 3/4은 평단 +10%, 다 쓰면 쿼터손절(1/4 종가 매도)
// V3.0: 20분할, 수익의 절반을 매수금에 더함(반복리), 별% = B(1 − 2T/a) (TQQQ B 15, SOXL 20), 3/4은 +B%, 다 쓰면 쿼터매도
// V4.0: 20분할, 1회 매수금 = 남은 돈 ÷ (a − T), T는 회차 더하기(1 / 0.5, 쿼터매도 뒤 ×0.75), 다 쓰면 리버스모드
//       리버스: 별 = 최근 5일 평균 종가, 첫날 보유의 1/(a/2) 종가 매도, 다음 날부터 종가 ≥ 별이면 1/(a/2) 매도, 종가 < 별이면 남은 돈 1/4 매수, 종가가 평단 −B% 위로 오면 일반 모드로
export const LAO_V = ["v22", "v30", "v40"];
// 라오어 카드 맨 위에 나오는 규칙 설명 (x = TQQQ | SOXL)
export const laoDesc = (v, x) => { const B = x === "SOXL" ? 20 : 15; return ({
  v22: `• 원금을 40번에 나눠 매일 조금씩 사요 (1회 매수금 고정)\n• 전반전(T < 20): 반 몫은 평단 이하, 반 몫은 별지점 이하일 때 종가로 매수\n• 후반전: 한 몫을 별지점 이하일 때 매수\n• 별% = 10 − T/2 (T가 늘수록 낮아짐)\n• 매도: 1/4은 종가가 별지점 위면, 3/4은 평단 +${x === "SOXL" ? 12 : 10}%에 지정가\n• 다 팔리면 새 사이클 · 돈을 다 쓰면 1/4 손절(쿼터손절)`,
  v30: `• 원금을 20번에 나눠 빨리 돌려요\n• 번 돈의 절반을 다음 1회 매수금에 더해요 (반복리)\n• 전반전: 반 몫은 평단 이하, 반 몫은 별지점 이하일 때 종가로 매수 · 후반전: 한 몫을 별지점 이하일 때\n• 별% = ${B} × (1 − 2T/20) → 후반전엔 마이너스\n• 매도: 1/4은 종가가 별지점 위면, 3/4은 평단 +${B}%에 지정가\n• 다 팔리면 새 사이클 · 돈을 다 쓰면 1/4 종가 매도(쿼터매도)`,
  v40: `• 원금을 20번에 나누되, 1회 매수금 = 남은 돈 ÷ (20 − T) 라 매일 조금씩 달라져요\n• T는 한 몫 사면 +1, 반 몫이면 +0.5, 1/4 팔면 ×0.75\n• 전반전: 반 몫은 평단 이하, 반 몫은 별지점 이하일 때 종가로 매수 · 후반전: 한 몫을 별지점 이하일 때\n• 별% = ${B} × (1 − 2T/20)\n• 매도: 1/4은 종가가 별지점 위면, 3/4은 평단 +${B}%에 지정가\n• 돈을 다 쓰면 리버스모드: 별 = 최근 5일 평균 종가. 첫날 보유를 10등분해 1몫 매도, 그 뒤 종가가 별 위면 1몫 매도·아래면 남은 돈 1/4 매수. 종가가 평단 −${B}% 위로 회복하면 일반 모드로`,
})[v]; };
function laoor(rows, fxAt, ver, x) {
  if (!rows.length) return [];
  const st = rows.findIndex((r) => r.d >= BOT_START); if (st < 0) return [];
  const B = ver === "v22" ? 10 : x === "SOXL" ? 20 : 15, a = ver === "v22" ? 40 : 20, L = ver === "v22" ? (x === "SOXL" ? 12 : 10) : B;
  const P0 = BOT_CAP / fxAt(rows[st].d); let cash = P0, q = 0, cost = 0, T = 0, prof = 0, unit = P0 / a, rev = false, revDay = 0; const out = [];
  const avg = () => (q ? cost / q : 0), f = (v) => "$" + v.toFixed(2);
  const buy = (d, p, n, why) => { n = Math.floor(Math.min(n, cash / p)); if (n <= 0) return 0; cash -= n * p; cost += n * p; q += n; out.push({ d, side: "buy", q: n, p, why }); return n; };
  const sell = (d, p, n, why) => { n = Math.min(q, Math.floor(n)); if (n <= 0) return 0; const c = (cost / q) * n; prof += n * p - c; cash += n * p; cost -= c; q -= n; out.push({ d, side: "sell", q: n, p, why }); if (!q) { cost = 0; T = 0; } return n; };
  const newCycle = () => { T = 0; rev = false; unit = ver === "v30" ? (P0 + Math.max(0, prof) / 2) / a : ver === "v22" ? P0 / a : cash / a; };
  for (let i = st; i < rows.length; i++) {
    const r = rows[i], d = r.d, c = r.c, h = r.h ?? c, A = avg();
    if (!q) { newCycle(); const u = ver === "v40" ? cash / a : unit; if (buy(d, c, u / c, `새 사이클 시작: 1회 매수금 ${f(u)}로 첫 매수 (${a}분할)`)) T = ver === "v40" ? 1 : (cost / unit); continue; }
    const tt = ver === "v40" ? T : cost / unit, pct = ver === "v22" ? 10 - tt / 2 : B * (1 - (2 * tt) / a), star = A * (1 + pct / 100);
    if (rev) { // V4.0 리버스모드
      const s5 = rows.slice(Math.max(0, i - 5), i).map((y) => y.c), sv = s5.reduce((t, y) => t + y, 0) / (s5.length || 1), part = Math.max(1, Math.floor(q / (a / 2)));
      if (c >= A * (1 - B / 100)) { rev = false; T = Math.min(T, a - 1) * 0.75; } // 회복 → 일반 모드 (후반전부터)
      else if (revDay === 0) { sell(d, c, part, `리버스모드 첫날: 보유를 ${a / 2}등분해 1몫 종가 매도`); revDay++; continue; }
      else if (c >= sv) { sell(d, c, part, `리버스: 종가가 별(5일 평균 ${f(sv)}) 위 → 1몫 매도`); revDay++; continue; }
      else { buy(d, c, cash / 4 / c, `리버스: 종가가 별(5일 평균 ${f(sv)}) 아래 → 남은 돈 1/4 매수`); revDay++; continue; }
    }
    // 매도 먼저: 3/4 지정가(+L%) → 고가로 판단, 1/4 별지점 LOC → 종가로 판단
    const lim = A * (1 + L / 100); let sold = false;
    if (h >= lim) { const q0 = q, n4 = Math.round(q0 / 4); sell(d, lim, q0 - n4, `지정가 매도: 평단 +${L}% (${f(lim)}) 도달 → 3/4 매도`); if (c >= star) sell(d, c, n4, `쿼터매도: 종가가 별지점 ${f(star)}(${pct.toFixed(1)}%) 위 → 1/4 매도`); else if (ver === "v40") T *= 0.25; sold = true; }
    else if (c >= star && pct > -100) { sell(d, c, Math.round(q / 4), `쿼터매도: 종가가 별지점 ${f(star)}(${pct.toFixed(1)}%) 위`); if (ver === "v40") T *= 0.75; sold = true; }
    if (!q) { if (ver === "v30" && prof > 0) unit = (P0 + prof / 2) / a; continue; }
    if (sold) continue;
    // 다 썼는지
    const u = ver === "v40" ? cash / Math.max(0.5, a - T) : unit;
    if ((ver === "v40" ? T > a - 1 : tt > a - 1) || cash < u * 0.5) {
      if (ver === "v40") { rev = true; revDay = 0; sell(d, c, Math.max(1, Math.floor(q / (a / 2))), `돈을 거의 다 써서 리버스모드 시작: 보유를 ${a / 2}등분해 1몫 종가 매도`); revDay = 1; }
      else sell(d, c, Math.round(q / 4), ver === "v22" ? "다 써서 쿼터손절: 보유 1/4 종가 매도" : "다 써서 쿼터매도: 보유 1/4 종가 매도");
      continue;
    }
    // 매수: 전반전 = 반은 평단, 반은 별지점 / 후반전 = 전부 별지점 (종가가 그 값 이하일 때)
    const front = tt < a / 2, bs = star - 0.01, b0 = A - 0.01; let got = 0;
    if (front) { if (c <= b0) got += buy(d, c, u / 2 / c, `전반전 LOC: 종가 ≤ 평단 ${f(b0)} → 반 몫 매수`) ? 0.5 : 0; if (c <= bs) got += buy(d, c, u / 2 / c, `전반전 LOC: 종가 ≤ 별지점 ${f(bs)}(${pct.toFixed(1)}%) → 반 몫 매수`) ? 0.5 : 0; }
    else if (c <= bs) got += buy(d, c, u / c, `후반전 LOC: 종가 ≤ 별지점 ${f(bs)}(${pct.toFixed(1)}%) → 한 몫 매수`) ? 1 : 0;
    if (ver === "v40") T += got;
  }
  return out;
}

// 대가들이 말할 때 참고하는 프로그램 데이터 한 덩어리 (캐시된 것만 읽고 AI 호출 없음)
export async function mktCtx(id) {
  const [sn, th, pb] = await redis([["GET", "stk:snap"], ["GET", "stk:themes"], ["GET", id ? "stk:paper:m-" + id : "stk:none"]]);
  const S = json(sn), T = json(th), B = json(pb), sg = (v) => (v == null ? "-" : (v > 0 ? "+" : "") + v + "%");
  const ix = (S?.indices || []).filter((x) => !x.err).map((x) => `${x.n} ${sg(x.d1)}(1달 ${sg(x.m1)}, 고점 대비 ${sg(x.fromHi)})`).join(", ");
  const mc = (S?.macro || []).filter((x) => !x.err && x.v != null).slice(0, 10).map((x) => `${x.n} ${x.v}${x.u || ""}(1달 ${sg(x.m1)})`).join(", ");
  const tl = (T?.themes || []).filter((t) => t.r?.m1 != null).sort((a, b) => b.r.m1 - a.r.m1), th3 = (a) => a.map((t) => `${t.n}(${t.m === "kr" ? "국장" : "미장"}) ${sg(Math.round(t.r.m1 * 10) / 10)}`).join(", ");
  const fg = (await cnnFG(new Date(Date.now() - 12 * 864e5).toISOString().slice(0, 10)).catch(() => null))?.at(-1)?.c;
  const mine = B?.trades?.length ? `당신의 모의투자 계좌(${B.start}부터 10억, 규칙대로 자동 매매) 최근 거래: ${B.trades.slice(-5).map((t) => `${t.d} ${t.n} ${t.side === "buy" ? "매수" : "매도"} ${t.qty}주`).join(", ")}` : "";
  return [ix && `지수: ${ix}`, mc && `매크로: ${mc}`, fg != null && `CNN 공포탐욕 지수: ${fg} (0 극단적 공포 ~ 100 극단적 탐욕)`, tl.length && `1달 강한 테마: ${th3(tl.slice(0, 4))} / 약한 테마: ${th3(tl.slice(-3))}`, mine].filter(Boolean).join("\n");
}

// 받침이 있으면 '이', 없으면 '가'
const ga = (w = "") => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? "이" : "가"); };
// 대가들의 공통점: 2명 이상이 같이 들고 있는 것 · 같은 주에 같은 종목을 같은 방향으로 · 같은 주에 주식 비중을 크게 줄이거나(이탈) 늘림(진입)
function commonOf(out, run) {
  const ids = Object.keys(out), wk = (d) => { const t = new Date(d + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7)); return t.toISOString().slice(0, 10); };
  const hm = new Map(); ids.forEach((id) => out[id].hold.forEach((h) => { const o = hm.get(h.s) || { s: h.s, n: h.n, who: [], won: 0 }; o.who.push({ id, won: h.won, pl: h.pl }); o.won += h.won; hm.set(h.s, o); }));
  const hold = [...hm.values()].filter((o) => o.who.length >= 2).sort((a, b) => b.who.length - a.who.length || b.won - a.won);
  const mm = new Map(); ids.forEach((id) => out[id].trades.forEach((t) => { const k = wk(t.d) + "|" + t.s + "|" + t.side; const o = mm.get(k) || { w: wk(t.d), d: t.d, s: t.s, n: t.n, side: t.side, who: [] }; if (!o.who.includes(id)) o.who.push(id); if (t.d > o.d) o.d = t.d; mm.set(k, o); }));
  const moves = [...mm.values()].filter((o) => o.who.length >= 2).sort((a, b) => b.d.localeCompare(a.d)).slice(0, 40);
  const em = new Map(); ids.forEach((id) => { const e = out[id].expo || []; for (let i = 1; i < e.length; i++) { const ch = e[i][1] - e[i - 1][1]; if (Math.abs(ch) < 20) continue; const k = wk(e[i][0]) + "|" + (ch < 0 ? "이탈" : "진입"); const o = em.get(k) || { w: wk(e[i][0]), d: e[i][0], kind: ch < 0 ? "이탈" : "진입", who: [] }; o.who.push({ id, from: e[i - 1][1], to: e[i][1] }); em.set(k, o); } });
  const shifts = [...em.values()].filter((o) => o.who.length >= 2).sort((a, b) => b.d.localeCompare(a.d)).slice(0, 30);
  const now = ids.map((id) => ({ id, expo: out[id].expo?.at(-1)?.[1] ?? null }));
  return { hold, moves, shifts, now };
}
const daysBetween = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;

// ── 오늘의 정리 (Claude): 왜 올랐나/내렸나, 전문가들 말, 대가들 한마디, 그래서 어떻게
export async function brief(day, force) {
  const key = `stk:brief:${day}`;
  if (!force) { const [c] = await redis([["GET", key]]); const j = json(c); if (j) return j; }
  
  const [snap, nw, bt] = await Promise.all([snapshot(), news(), backtest().catch(() => null)]);
  const line = (x) => `${x.n}: ${x.v}${x.u || ""} (하루 ${x.d1 ?? "-"}${x.abs ? "" : "%"}${x.w1 != null ? `, 1주 ${x.w1}%` : ""}${x.m1 != null ? `, 1달 ${x.m1}%` : ""}${x.fromHi != null ? `, 고점 대비 ${x.fromHi}%` : ""}) [${x.d}]`;
  const ms = MASTERS.map((m) => { const b = bt?.masters?.[m.id]; return `- ${m.id} | ${m.name} | ${m.style}\n  성격: ${m.voice}\n  규칙: ${m.rule}\n  모의 계좌: ${b ? `수익률 ${b.ret}%, 현금 ${Math.round(b.cash / 1e4)}만원, 보유 ${b.hold.map((h) => `${h.n}(${h.pl}%)`).join(", ") || "없음"}, 최근 매매 ${b.trades.slice(0, 3).map((t) => `${t.d} ${t.n} ${t.side}`).join(" / ") || "없음"}` : "-"}`; }).join("\n");
  const prompt = `너는 한국 개인투자자 '이현'의 주식 스승 모임을 진행하는 사람이야. 오늘(${day}, 한국 시간) 시장을 정리해 줘.
이현은 미국(나스닥·필라델피아 반도체·S&P500)과 한국(코스피·코스닥)을 큰 줄기로 따라가고, 매크로를 챙겨.

지수:
${snap.indices.filter((x) => !x.err).map(line).join("\n")}

매크로:
${snap.macro.filter((x) => !x.err).map(line).join("\n")}

오늘 주요 매체 헤드라인 (매체 | 제목):
${nw.items.slice(0, 45).map((x) => `- ${x.src} | ${x.title}`).join("\n")}

대가들 (id | 이름 | 스타일, 성격, 매매 규칙, 그 규칙으로 2025-01-02부터 1억 원 모의 매매한 현재 상태):
${ms}

규칙
- 숫자는 위 자료에 있는 것만 써. 헤드라인에 없는 사건이나 발언을 지어내지 마. 모르면 모른다고.
- 전문가 발언(experts)은 헤드라인에 실제로 나온 사람·기관·매체의 말만, 출처 매체를 붙여서. 없으면 빈 배열.
- 대가 한마디는 그 사람이 실제로 한 말이 아니라 '그 원칙과 성격으로 오늘 시장을 본다면'이야. 각자 말투와 판단이 확실히 달라야 해. 자기 모의 계좌 상황(보유 종목, 최근 매매)을 언급해도 좋아.
- 투자 권유가 아니라 공부용 정리야. 쉬운 한국어로.
- JSON 한 덩어리만:
{"headline":"오늘 시장 한 줄","us":{"move":"미국 시장이 어떻게 움직였나 2~3문장","why":["오른/내린 이유 1","이유 2","이유 3"]},"kr":{"move":"한국 시장 2~3문장","why":["이유"]},"macro":["오늘 꼭 볼 매크로 포인트 (숫자 포함) 3~5개"],"experts":[{"who":"사람/기관","src":"매체","said":"한 일/한 말 요약"}],"masters":[{"id":"buffett","mood":"매수|관망|매도|보유","say":"그 사람 말투로 3~4문장","todo":"그라면 오늘 할 일 한 줄"}],"verdict":{"stance":"공격|중립|방어","summary":"종합해서 이현이 오늘 어떻게 하면 좋을지 3~4문장","watch":["내일까지 지켜볼 것 2~3개"]}}`;
  const msg = await claude({ model: MODEL, max_tokens: 6000, output_config: { effort: "low" }, messages: [{ role: "user", content: prompt }] });
  await recordUsage(msg.usage || {}, MODEL, "stock");
  const txt = msg.content.filter((x) => x.type === "text").map((x) => x.text).join("");
  const r = json(txt.slice(txt.indexOf("{"), txt.lastIndexOf("}") + 1));
  if (!r?.headline) return { err: "shape" };
  r.day = day; r.at = Date.now(); r.model = MODEL;
  await redis([["SET", key, JSON.stringify(r)], ["EXPIRE", key, 60 * 60 * 24 * 400], ["LREM", "stk:briefs", 0, day], ["LPUSH", "stk:briefs", day], ["LTRIM", "stk:briefs", 0, 399]]);
  return r;
}

// ── 복기: 내 매매 하나를 차트와 함께 돌아보기 (Claude)
export async function review(t) {
  
  const g = await chart(t.sym, "5y"); if (!g) return { err: "chart" };
  const i = g.rows.findIndex((r) => r.d >= t.date); const k = i < 0 ? g.rows.length - 1 : i;
  const around = g.rows.slice(Math.max(0, k - 40), k + 41), p0 = g.rows[k]?.c;
  const after = [5, 20, 60].map((n) => (g.rows[k + n] ? `${n}거래일 뒤 ${r2((g.rows[k + n].c / p0 - 1) * 100)}%` : `${n}거래일 뒤 아직`)).join(", ");
  const prompt = `개인투자자 이현의 실제 매매 하나를 복기해 줘. 공부용이고, 쉬운 한국어로.
매매: ${t.date} ${t.name || t.sym}(${t.sym}) ${t.side} ${t.price}${g.cur === "KRW" ? "원" : " " + g.cur} × ${t.qty}주
이현의 메모: ${clip(t.memo, 500) || "없음"} / 그때 기분: ${clip(t.feel, 50) || "-"}
그날 종가 ${r2(p0, 2)}, 이후 ${after}
앞뒤 40거래일 종가: ${around.map((r) => `${r.d.slice(5)}:${r2(r.c, 2)}`).join(" ")}
대가들: ${MASTERS.map((m) => `${m.name}(${m.style})`).join(", ")}
JSON 한 덩어리만: {"grade":"A|B|C|D","good":"잘한 점","miss":"아쉬운 점","lesson":"다음에 쓸 교훈 한 줄","masters":[{"name":"대가 이름","say":"그 원칙으로 본 이 매매 한두 문장"}]} (대가는 이 매매와 가장 관련 깊은 3명만)`;
  const msg = await claude({ model: MODEL, max_tokens: 2500, output_config: { effort: "low" }, messages: [{ role: "user", content: prompt }] });
  await recordUsage(msg.usage || {}, MODEL, "stock");
  const txt = msg.content.filter((x) => x.type === "text").map((x) => x.text).join("");
  const r = json(txt.slice(txt.indexOf("{"), txt.lastIndexOf("}") + 1));
  return r?.grade ? { ...r, after, at: Date.now() } : { err: "shape" };
}

// ── 종목 코드 정리: 005930 → 005930.KS (코스닥이면 .KQ)
export async function resolveSym(raw) {
  let s = String(raw || "").trim().toUpperCase().replace(/^A(\d{6})$/, "$1");
  if (/^\d{6}$/.test(s)) { for (const suf of [".KS", ".KQ"]) { const g = await chart(s + suf, "5d"); if (g) return { sym: s + suf, name: g.name, cur: g.cur }; } return null; }
  const g = await chart(s, "5d"); return g ? { sym: s, name: g.name, cur: g.cur } : null;
}

// ── 이름으로 종목 찾기: 한국 종목은 상장 목록(키움 → 안 되면 한국거래소 KIND), 해외·영문은 야후 검색, 그래도 없으면 AI
// 6자리 코드 → 시장 접미사 (코스닥이면 .KQ)
async function krMkt() { const l = await krList().catch(() => []); return l.length ? Object.fromEntries(l.map((x) => [x.s.slice(0, 6), x.s.slice(6)])) : null; }
async function krList() {
  const [c] = await redis([["GET", "stk:krlist"]]); const j = json(c); if (j && Date.now() - j.at < 7 * 864e5) return j.list;
  let list = await kwStockList().catch(() => null);
  if (!list) try {
    const r = await fetch("https://kind.krx.co.kr/corpgeneral/corpList.do?method=download&searchType=13", { headers: UA });
    const html = new TextDecoder("euc-kr").decode(await r.arrayBuffer()); list = [];
    for (const tr of html.split(/<tr/i).slice(2)) { const td = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1].replace(/<[^>]+>/g, "").trim()); const n = td[0], mk = td[1], code = (td.find((x) => /^\d{6}$/.test(x)) || ""); if (n && code) list.push({ s: code + (/코스닥/.test(mk) ? ".KQ" : ".KS"), n }); }
    if (list.length < 500) list = null;
  } catch { list = null; }
  if (list) await redis([["SET", "stk:krlist", JSON.stringify({ at: Date.now(), list })]]);
  return list || j?.list || [];
}
export async function findSym(q, mkt) {
  q = String(q || "").trim(); if (!q) return [];
  const out = [], seen = new Set(), add = (s, n, k) => { if (s && !seen.has(s)) { seen.add(s); out.push({ s, n, k }); } };
  if (/^[A-Za-z0-9^.=\-]{1,12}$/.test(q)) { const r = await resolveSym(q).catch(() => null); if (r) add(r.sym, r.name, "코드"); }
  if (/[가-힣]/.test(q) && mkt !== "us") {
    const L = await krList(), nq = q.replace(/\s/g, "").toLowerCase();
    const sc = (n) => { const m = n.replace(/\s/g, "").toLowerCase(); return m === nq ? 0 : m.startsWith(nq) ? 1 : m.includes(nq) ? 2 : 9; };
    L.map((x) => [x, sc(x.n)]).filter(([, v]) => v < 9).sort((a, b) => a[1] - b[1] || a[0].n.length - b[0].n.length).slice(0, 8).forEach(([x]) => add(x.s, x.n, x.s.endsWith(".KQ") ? "코스닥" : "코스피"));
  }
  if (mkt !== "kr" && (!out.length || (!/[가-힣]/.test(q) && out.length < 3))) { // 야후 검색 (영문 이름·해외 종목)
    try { const r = await fetch(`https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=8&newsCount=0`, { headers: UA }); const j = await r.json(); (j.quotes || []).filter((x) => x.symbol && x.quoteType !== "OPTION").slice(0, 6).forEach((x) => add(x.symbol, x.shortname || x.longname || x.symbol, x.exchDisp || x.quoteType || "")); } catch {}
  }
  if (!out.length && mkt !== "kr") { // 한글로 쓴 해외 종목 (엔비디아 → NVDA)
    const ck = "stk:symq:" + q.toLowerCase(), [c] = await redis([["GET", ck]]); let cand = json(c);
    if (!cand) { try { const msg = await claude({ model: MODEL, max_tokens: 400, output_config: { effort: "low" }, messages: [{ role: "user", content: `"${q}" 이 가리키는 주식·ETF·지수의 야후 파이낸스 심볼을 최대 4개 (가능성 높은 순). 한국 종목은 6자리코드.KS 또는 .KQ, 미국은 티커, 지수는 ^로 시작. JSON 배열만: [{"s":"NVDA","n":"엔비디아"}]` }] }); await recordUsage(msg.usage || {}, MODEL, "stock"); const t = msg.content.filter((b) => b.type === "text").map((b) => b.text).join(""); cand = json(t.slice(t.indexOf("["), t.lastIndexOf("]") + 1)) || []; await redis([["SET", ck, JSON.stringify(cand)], ["EXPIRE", ck, 30 * 86400]]); } catch (e) { if (isQueued(e)) throw e; cand = []; } }
    const ok = await Promise.all(cand.slice(0, 4).map((x) => chart(String(x.s), "5d").then((g) => (g ? x : null)).catch(() => null)));
    ok.filter(Boolean).forEach((x) => add(x.s, x.n, "AI 추천"));
  }
  const isKr = (s) => /\.(KS|KQ)$/.test(s);
  return (mkt === "kr" ? out.filter((x) => isKr(x.s)) : mkt === "us" ? out.filter((x) => !isKr(x.s) && !/^\^/.test(x.s)) : out).slice(0, 10);
}

// ── 대가와 대화 (대가별 채팅방, 최근 40개 저장)
export async function masterChat(id, text) {
  const M = MASTERS.find((m) => m.id === id); if (!M) return null;
  const day = kstDay(), [h, b, a, ad] = await redis([["GET", "stk:mchat:" + id], ["GET", `stk:brief:${day}`], ["GET", "stk:acct"], ["GET", "stk:advice"]]);
  const hist = json(h) || [], br = json(b), acct = json(a), adv = json(ad), bt = await backtest().catch(() => null), me = bt?.masters?.[id];
  const ctx = [
    br?.headline ? `오늘 시장 정리: ${br.headline} / 결론: ${br.verdict?.stance || ""} ${br.verdict?.summary || ""}` : "",
    me ? `당신의 모의 계좌(2025-01부터 1억): 지금 ${Math.round(me.value / 1e6)}백만 원, 수익률 ${me.ret}%, 보유 ${me.hold.slice(0, 6).map((x) => `${x.n}(${x.pl}%)`).join(", ") || "현금"}, 최근 매매 ${me.trades.slice(0, 4).map((t) => `${t.d} ${t.n} ${t.side}`).join(", ")}` : "",
    acct?.hold?.length ? `제자 이현의 계좌(당신이 다 볼 수 있어요): ${acct.hold.slice(0, 20).map((x) => `${x.name || x.sym} ${x.qty}주 평단 ${x.avg}${x.cur === "USD" ? "달러" : "원"}`).join(", ")} / 원화 예수금 ${Math.round(+acct.cash || 0).toLocaleString("ko-KR")}원, 달러 ${+acct.cashUsd || 0}` : "",
    adv?.list?.find((x) => x.id === id) ? `당신이 최근 제자에게 한 훈수: ${adv.list.find((x) => x.id === id).text}` : "",
    await mktCtx(id).then((x) => (x ? `주식 프로그램이 모은 오늘 데이터(필요할 때 근거로 써요):\n${x}` : "")).catch(() => ""),
  ].filter(Boolean).join("\n");
  const system = `당신은 ${M.name}의 투자 원칙과 말투를 따라 답하는 AI 캐릭터예요. 실제 ${M.name} 본인이 아니고, 실제 발언을 인용하는 척하지 않아요.
대화 상대 이현은 당신의 하나뿐인 제자이고, 당신은 제자가 잘되기를 진심으로 바라요. 제자의 계좌를 알고 있으니 필요하면 실제 종목과 숫자를 들어 훈수해요.
투자 스타일: ${M.style}
말투와 성격: ${M.voice}
매매 원칙: ${M.rule}
${ctx}
규칙: 한국어로, 대화하듯 짧게(보통 3~8문장) 답해요. 이 원칙이라면 어떻게 볼지 솔직하게 말하고, 모르는 최신 사실은 지어내지 말고 모른다고 해요. 특정 종목을 꼭 사라·팔라고 단정하지 말고, 판단 기준을 알려 줘요.`;
  if (text === null) return { system, hist: hist.slice(-20) }; // 내 Claude 앱에서 이어 말하기용 (AI 부르지 않음)
  hist.push({ role: "user", content: String(text).slice(0, 2000) });
  const msgs = hist.slice(-20);
  const msg = await claude({ model: MODEL, max_tokens: 1200, system, messages: msgs[0].role === "user" ? msgs : msgs.slice(1) });
  await recordUsage(msg.usage || {}, MODEL, "stock");
  const reply = msg.content.filter((x) => x.type === "text").map((x) => x.text).join("").trim();
  hist.push({ role: "assistant", content: reply });
  await redis([["SET", "stk:mchat:" + id, JSON.stringify(hist.slice(-40))]]);
  return { reply, hist: hist.slice(-40) };
}

// ── 거래이력에서 해외 보유 역산: 해외 매수·매도(+입고·출고)를 날짜순으로 더해 남은 수량·이동평균 평단
const isOverseas = (r) => (r.cur && r.cur !== "KRW") || (r.code && !/^\d{6}$/.test(r.code));
export async function histHold(apply) {
  const [m] = await redis([["GET", "stk:histmeta"]]); const meta = json(m) || { years: [] };
  const ys = meta.years || [], blobs = ys.length ? await redis(ys.map((y) => ["GET", "stk:hist:" + y])) : [];
  const rows = blobs.flatMap((b) => json(b) || []).filter(isOverseas).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  const pos = new Map();
  for (const r of rows) {
    const sgn = r.k === "매수" || /입고/.test(r.t) ? 1 : r.k === "매도" || /출고/.test(r.t) ? -1 : 0; if (!sgn || !r.qty) continue;
    const key = r.code || r.name, o = pos.get(key) || { code: r.code, name: r.name, cur: r.cur && r.cur !== "KRW" ? r.cur : "USD", qty: 0, cost: 0, buys: 0, sells: 0, first: r.d, last: r.d, lastBuy: null, lastSell: null };
    const px = r.price || (r.amt && r.qty ? r.amt / r.qty : 0);
    if (sgn > 0) { o.cost += px * r.qty; o.qty += r.qty; o.buys++; o.lastBuy = r.d; }
    else { const avg = o.qty ? o.cost / o.qty : 0; o.qty = Math.max(0, o.qty - r.qty); o.cost = avg * o.qty; o.sells++; o.lastSell = r.d; }
    o.last = r.d; if (!o.name && r.name) o.name = r.name; pos.set(key, o);
  }
  const list = [...pos.values()].map((o) => ({ ...o, qty: Math.round(o.qty * 1e4) / 1e4, avg: o.qty ? Math.round((o.cost / o.qty) * 1e4) / 1e4 : 0 }));
  // 야후 심볼 찾기 (캐시)
  await Promise.all(list.map(async (o) => {
    const ck = "stk:histsym:" + (o.code || o.name), [c] = await redis([["GET", ck]]); if (c) { o.sym = c; return; }
    let sym = null;
    if (o.code && /^[A-Z][A-Z0-9.\-]{0,9}$/i.test(o.code)) sym = (await resolveSym(o.code).catch(() => null))?.sym || null;
    if (!sym && o.name) sym = (await findSym(o.name).catch(() => [])).find((x) => !/\.(KS|KQ)$/.test(x.s))?.s || null;
    o.sym = sym; if (sym) await redis([["SET", ck, sym]]);
  }));
  const hold = list.filter((o) => o.qty > 0), done = list.filter((o) => o.qty <= 0);
  if (apply) {
    const [a] = await redis([["GET", "stk:acct"]]); const acct = json(a) || { hold: [], cash: 0, cashUsd: 0 };
    const add = hold.filter((o) => o.sym).map((o) => ({ sym: o.sym, name: o.name || o.sym, qty: o.qty, avg: o.avg, cur: o.cur === "KRW" ? "USD" : o.cur, src: "kwhist" }));
    const syms = new Set(add.map((h) => h.sym));
    acct.hold = [...acct.hold.filter((h) => h.src !== "kwhist" && !syms.has(h.sym)), ...add]; acct.histAt = Date.now(); acct.at = Date.now();
    await redis([["SET", "stk:acct", JSON.stringify(acct)]]);
    return { hold, done, applied: add.length, acct };
  }
  return { hold, done, n: rows.length };
}

// ── 대가 회의실: 질문 하나에 대가 8명이 동시에 답 (입장 점수·확신·진입 시점·가격대) + 관련 종목 실제 시세로 근거
function techOf(rows) {
  const cl = rows.map((r) => r.c), last = cl.at(-1), ma = (n) => (cl.length >= n ? cl.slice(-n).reduce((a, b) => a + b, 0) / n : null);
  const hi = Math.max(...cl.slice(-250)), lo = Math.min(...cl.slice(-250)), ch = (n) => (cl.length > n ? (last / cl.at(-1 - n) - 1) * 100 : null);
  let g = 0, l = 0; for (let i = cl.length - 14; i < cl.length; i++) { const d = cl[i] - cl[i - 1]; if (d > 0) g += d; else l -= d; }
  const r = (x, k = 2) => (x == null ? null : Math.round(x * 10 ** k) / 10 ** k);
  return { last: r(last), d: rows.at(-1).d, ma20: r(ma(20)), ma50: r(ma(50)), ma200: r(ma(200)), hi52: r(hi), lo52: r(lo), fromHi: r((last / hi - 1) * 100, 1), m1: r(ch(21), 1), m3: r(ch(63), 1), y1: r(ch(250), 1), rsi: l ? r(100 - 100 / (1 + g / l), 0) : 100 };
}
export async function councilAsk(text) {
  text = String(text || "").trim().slice(0, 1500); if (!text) return { err: "empty" };
  const tx = (m) => m.content.filter((x) => x.type === "text").map((x) => x.text).join(""), obj = (t) => json(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
  // 1) 질문에 맞는 종목·지수 고르기
  let focus = [{ s: "^IXIC", n: "나스닥" }];
  try {
    const m = await claude({ model: MODEL, max_tokens: 300, output_config: { effort: "low" }, messages: [{ role: "user", content: `주식 질문: "${text}"\n이 질문을 차트로 보여 주기 가장 좋은 야후 파이낸스 심볼 1~2개 (지수면 ^IXIC ^GSPC ^SOX ^KS11 ^KQ11, 한국 종목은 6자리.KS/.KQ, 미국은 티커). 특정 종목이 없으면 시장 지수. JSON만: {"syms":[{"s":"^IXIC","n":"나스닥"}]}` }] });
    await recordUsage(m.usage || {}, MODEL, "stock"); const j = obj(tx(m)); if (j?.syms?.length) focus = j.syms.slice(0, 2).map((x) => ({ s: String(x.s), n: String(x.n || x.s) }));
  } catch (e) { if (isQueued(e)) throw e; }
  const gs = await Promise.all(focus.map((f) => chart(f.s, "2y").catch(() => null)));
  focus = focus.map((f, i) => (gs[i]?.rows?.length > 30 ? { ...f, cur: gs[i].cur, tech: techOf(gs[i].rows) } : null)).filter(Boolean);
  if (!focus.length) { const g = await chart("^IXIC", "2y"); focus = [{ s: "^IXIC", n: "나스닥", cur: g?.cur, tech: g ? techOf(g.rows) : null }]; }
  // 2) 공통 상황
  const [sn, b, a] = await Promise.all([snapshot().catch(() => null), redis([["GET", `stk:brief:${kstDay()}`], ["GET", "stk:acct"]])]).then(([s, [b, a]]) => [s, json(b), json(a)]);
  const bt = await backtest().catch(() => null);
  const mkt = (sn?.indices || []).filter((x) => !x.err).map((x) => `${x.n} ${x.v} (하루 ${x.d1}%, 한 달 ${x.m1}%, 고점 대비 ${x.fromHi}%)`).join(" / ");
  const mac = (sn?.macro || []).filter((x) => !x.err).slice(0, 8).map((x) => `${x.n} ${x.v}${x.u || ""}`).join(" / ");
  const fx = focus.map((f) => `${f.n}(${f.s}) 현재 ${f.tech.last} [${f.tech.d}], 20일선 ${f.tech.ma20}, 50일선 ${f.tech.ma50}, 200일선 ${f.tech.ma200}, 52주 고 ${f.tech.hi52}/저 ${f.tech.lo52}, 고점 대비 ${f.tech.fromHi}%, 1달 ${f.tech.m1}%, 3달 ${f.tech.m3}%, 1년 ${f.tech.y1}%, RSI ${f.tech.rsi}`).join("\n");
  const ctx = `[오늘 ${kstDay()}]\n시장: ${mkt}\n매크로: ${mac}\n${b?.headline ? `오늘 정리: ${b.headline} / ${b.verdict?.summary || ""}\n` : ""}질문과 관련된 차트:\n${fx}\n${a?.hold?.length ? `제자 이현의 보유: ${a.hold.slice(0, 15).map((h) => h.name || h.sym).join(", ")}` : ""}`;
  const syms = focus.map((f) => f.s);
  // 3) 대가 8명 동시에
  const one = async (M) => {
    const me = bt?.masters?.[M.id];
    const prompt = `당신은 ${M.name}의 투자 원칙과 말투로 답하는 AI 캐릭터예요 (실제 본인이 아니고 실제 발언 인용 금지).
스타일: ${M.style}\n말투: ${M.voice}\n원칙: ${M.rule}
${me ? `당신의 모의 계좌: 수익률 ${me.ret}%, 보유 ${me.hold.slice(0, 5).map((x) => x.n).join(", ") || "현금"}` : ""}
이현은 당신의 하나뿐인 제자예요. 아래 실제 숫자를 근거로, 당신 원칙대로 질문에 답해요. 숫자는 아래 자료에 있는 것만 쓰고 지어내지 마요.

${ctx}

제자의 질문: ${text}

JSON 하나만:
{"stance":"매수|분할매수|관망|비중축소|매도 중 하나","score":-100~100 (강세일수록 +),"conf":0~100,"head":"한 줄 결론 25자 안",
"view":"지금 상황을 어떻게 보는지 3~5문장, 그 인물 말투",
"when":"다시 들어간다면(또는 더 산다면) 언제·어떤 조건에서인지 2~3문장",
"eta":지금부터 진입까지 예상 개월 수 (지금이면 0, 0~24 숫자),
"levels":[{"s":"${syms[0]}","p":가격 숫자,"k":"진입|추가|손절|목표 중 하나","why":"짧은 이유"}] (심볼은 ${syms.join(", ")} 중에서, 1~4개, 현재가 근처의 현실적인 값),
"watch":["확인할 신호 1","2"]}`;
    try {
      const m = await claude({ model: MODEL, max_tokens: 1400, messages: [{ role: "user", content: prompt }] }); await recordUsage(m.usage || {}, MODEL, "stock");
      const j = obj(tx(m)); if (!j?.view) return null;
      const near = (l) => { const f = focus.find((x) => x.s === l.s); return f && +l.p > 0 && Math.abs(+l.p / f.tech.last - 1) < 0.6; };
      return { id: M.id, stance: j.stance, score: Math.max(-100, Math.min(100, +j.score || 0)), conf: Math.max(0, Math.min(100, +j.conf || 0)), head: j.head, view: j.view, when: j.when, eta: Math.max(0, Math.min(24, +j.eta || 0)), levels: (Array.isArray(j.levels) ? j.levels : []).map((l) => ({ s: String(l.s), p: +l.p, k: String(l.k || ""), why: String(l.why || "").slice(0, 80) })).filter(near).slice(0, 4), watch: (j.watch || []).slice(0, 3) };
    } catch (e) { if (isQueued(e)) throw e; console.error("council", M.id, e?.message); return null; }
  };
  const ans = (await Promise.all(MASTERS.map(one))).filter(Boolean);
  if (!ans.length) return { err: "ai" };
  let sum = {};
  try {
    const m = await claude({ model: MODEL, max_tokens: 500, output_config: { effort: "low" }, messages: [{ role: "user", content: `질문: ${text}\n대가들 답:\n${ans.map((x) => `- ${MASTERS.find((m) => m.id === x.id).name}: ${x.stance}(${x.score}) ${x.head} / 진입: ${x.when}`).join("\n")}\nJSON만: {"consensus":"공통된 생각 1~2문장","split":"갈린 지점 1문장","tip":"제자가 오늘 기억할 한 문장"}` }] });
    await recordUsage(m.usage || {}, MODEL, "stock"); sum = obj(tx(m)) || {};
  } catch (e) { if (isQueued(e)) throw e; }
  const id = Date.now().toString(36), out = { id, at: Date.now(), q: text, focus: focus.map(({ s, n, cur, tech }) => ({ s, n, cur, tech })), ans, sum, avg: Math.round(ans.reduce((t, x) => t + x.score, 0) / ans.length) };
  const [l] = await redis([["GET", "stk:councils"]]); const list = json(l) || [];
  list.unshift({ id, at: out.at, q: text.slice(0, 120), avg: out.avg }); await redis([["SET", "stk:council:" + id, JSON.stringify(out)], ["SET", "stk:councils", JSON.stringify(list.slice(0, 50))]]);
  return out;
}

// ── 스승님들의 훈수: 대가 8명이 이현의 계좌를 보고 한 사람씩 조언 (한 번의 호출, stk:advice에 저장)
export async function acctAdvice(force) {
  const [c, a, t, b] = await redis([["GET", "stk:advice"], ["GET", "stk:acct"], ["GET", "stk:trades"], ["GET", `stk:brief:${kstDay()}`]]);
  const old = json(c), acct = json(a) || { hold: [], cash: 0, cashUsd: 0 }, trades = json(t) || [], br = json(b);
  if (!force) return old || null;
  if (!acct.hold?.length && !acct.cash && !acct.cashUsd) return { err: "empty" };
  const [fx, ...gs] = await Promise.all([chart("KRW=X", "1y"), ...acct.hold.map((h) => chartKr(h.sym, "1y"))]);
  const FX = fx?.price || 1400; let tot = (+acct.cash || 0) + (+acct.cashUsd || 0) * FX, buy = 0;
  const rows = acct.hold.map((h, i) => { const g = gs[i], k = h.cur === "USD" ? FX : 1, p = g?.price, v = p != null ? p * h.qty * k : null, cost = h.avg * h.qty * k; if (v != null) tot += v; buy += cost;
    const cl = g?.rows?.map((r) => r.c) || [], hi = cl.length ? Math.max(...cl) : null, ma = (n) => (cl.length >= n ? cl.slice(-n).reduce((x, y) => x + y, 0) / n : null), m50 = ma(50), m200 = ma(200);
    return { n: h.name || h.sym, s: h.sym, cur: h.cur, qty: h.qty, avg: h.avg, p, v, pl: v != null && cost ? (v / cost - 1) * 100 : null, offHi: p && hi ? (p / hi - 1) * 100 : null, above50: m50 && p ? p > m50 : null, above200: m200 && p ? p > m200 : null, r3m: cl.length > 63 ? (cl.at(-1) / cl.at(-64) - 1) * 100 : null, memo: h.memo };
  });
  const f1 = (x) => (x == null ? "?" : (Math.round(x * 10) / 10).toString()), man = (x) => (x == null ? "?" : Math.round(x / 1e4).toLocaleString("ko-KR") + "만원");
  const lines = rows.sort((x, y) => (y.v || 0) - (x.v || 0)).map((r) => `- ${r.n}(${r.s}) ${r.qty}주, 평단 ${r.avg}${r.cur === "USD" ? "달러" : "원"}, 현재 ${r.p ?? "?"}, 평가 ${man(r.v)} (비중 ${f1(r.v && tot ? (r.v / tot) * 100 : null)}%), 손익 ${f1(r.pl)}%, 1년 고점 대비 ${f1(r.offHi)}%, 3개월 ${f1(r.r3m)}%, 50일선 ${r.above50 == null ? "?" : r.above50 ? "위" : "아래"}, 200일선 ${r.above200 == null ? "?" : r.above200 ? "위" : "아래"}${r.memo ? `, 메모: ${String(r.memo).slice(0, 80)}` : ""}`);
  const cashW = tot ? (((+acct.cash || 0) + (+acct.cashUsd || 0) * FX) / tot) * 100 : 0, stockV = rows.reduce((x, r) => x + (r.v || 0), 0);
  const recent = trades.slice().sort((x, y) => String(y.date).localeCompare(String(x.date))).slice(0, 15).map((x) => `${x.date} ${x.name} ${x.side} ${x.qty}주 @${x.price}${x.memo ? ` (메모: ${String(x.memo).slice(0, 60)})` : ""}${x.feel ? ` (기분: ${x.feel})` : ""}`);
  const ctx = `[이현의 계좌, ${kstDay()} 기준]
총 자산 ${man(tot)}, 주식 ${man(stockV)}, 현금 비중 ${f1(cashW)}%, 주식 전체 손익 ${f1(buy ? (stockV / buy - 1) * 100 : null)}%
보유 ${rows.length}종목:
${lines.join("\n") || "- 없음 (전부 현금)"}
최근 매매:
${recent.join("\n") || "- 기록 없음"}
${br?.headline ? `오늘 시장: ${br.headline} / ${br.verdict?.stance || ""} ${br.verdict?.summary || ""}` : ""}`;
  // 대가마다 따로 동시에 부르기 (한 번에 8명은 길어서 시간 초과·JSON 깨짐 위험)
  const one = async (m) => {
    const prompt = `당신은 ${m.name}의 투자 원칙과 말투로 쓰는 AI 캐릭터예요 (실제 본인이 아니고, 실제 발언을 인용하는 척하지 않아요).
스타일: ${m.style}
말투: ${m.voice}
원칙: ${m.rule}

이현은 당신의 하나뿐인 제자이고, 당신은 제자가 잘되기를 진심으로 바라요. 제자의 계좌를 다 볼 수 있어요.
아래 실제 계좌를 보고 훈수를 둬요. 칭찬할 건 칭찬하고 원칙에 어긋나는 건 따끔하게. 일반론 말고 종목 이름과 숫자를 콕 집어서. 사라·팔라 단정 대신 "나라면 이렇게 하겠다"와 확인할 기준을 줘요. 모르는 최신 사실은 지어내지 마요.

${ctx}

JSON 한 개만 출력: {"mood":"칭찬|걱정|경고|격려 중 하나","head":"한 줄 요약(25자 안)","text":"제자에게 말하듯 4~7문장","todo":["이번 주에 해 볼 것","하나 더"]}`;
    try {
      const msg = await claude({ model: MODEL, max_tokens: 1200, messages: [{ role: "user", content: prompt }] });
      await recordUsage(msg.usage || {}, MODEL, "stock");
      const t = msg.content.filter((x) => x.type === "text").map((x) => x.text).join(""), j = json(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
      return j?.text ? { id: m.id, mood: j.mood, head: j.head, text: j.text, todo: Array.isArray(j.todo) ? j.todo.slice(0, 3) : [] } : { id: m.id, mood: "", head: "", text: t.trim().slice(0, 1500), todo: [] };
    } catch (e) { if (isQueued(e)) throw e; console.error("advice", m.id, e?.message); return null; }
  };
  const list = (await Promise.all(MASTERS.map(one))).filter(Boolean);
  if (!list.length) return { err: "ai" };
  let common = "", split = "";
  try {
    const msg = await claude({ model: MODEL, max_tokens: 400, output_config: { effort: "low" }, messages: [{ role: "user", content: `스승 ${list.length}명이 제자 계좌에 준 훈수 요약이에요:\n${list.map((x) => `- ${MASTERS.find((m) => m.id === x.id)?.name}: ${x.head} / ${String(x.text).slice(0, 300)}`).join("\n")}\nJSON만: {"common":"공통으로 짚은 것 한두 문장","split":"의견이 갈린 부분 한 문장"}` }] });
    await recordUsage(msg.usage || {}, MODEL, "stock");
    const t = msg.content.filter((x) => x.type === "text").map((x) => x.text).join(""), j = json(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)) || {}; common = j.common || ""; split = j.split || "";
  } catch (e) { if (isQueued(e)) throw e; }
  const out = { at: Date.now(), day: kstDay(), acctAt: acct.at || acct.kwAt || null, tot: Math.round(tot), list, common, split };
  await redis([["SET", "stk:advice", JSON.stringify(out)]]);
  return out;
}

const DBDEPS = { backtest: () => backtest(), chart: (s, r) => chart(s, r) };
export async function stockHandler(req, res, isAdmin) {
  const q = req.query || {};
  // 아침 자동 정리 (Vercel cron): 오늘 것이 없을 때만 만듦
  if (q.cron) { const day = kstDay(); const r = await brief(day).catch((e) => ({ err: String(e?.message || e) })); const k = kwReady(); await Promise.all([backtest().catch(() => {}), famousRefresh().catch((e) => console.error(e)), f13Refresh(40e3).then((r) => (r.left ? null : f13Build())).catch((e) => console.error(e)), ytSync().catch((e) => console.error(e)), socialSync().catch((e) => console.error(e)), dayDb(kstDay(new Date(Date.now() - 864e5)), DBDEPS).catch((e) => console.error(e)), k.key && k.proxy ? kwSync(4, await krMkt()).then(() => kwHistSync(kstDay(new Date(Date.now() - 7 * 864e5)), day)).then(async () => { const [a] = await redis([["GET", "stk:acct"]]); if ((json(a)?.hold || []).some((h) => h.src === "kwhist")) await histHold(true); }).catch((e) => console.error(e)) : null]); return res.json({ ok: !r.err, day }); }
  if (!isAdmin) return res.status(401).json({ error: "auth" });
  res.setHeader("Cache-Control", "no-store");
  const op = q.op || req.body?.op;
  try {
    if (req.method === "GET") {
      if (op === "study") return res.json(await studyList());
      if (op === "draw") { const [d] = await redis([["GET", "stk:draw:" + String(q.s || "").slice(0, 30)]]); return res.json({ list: json(d) || [] }); }
      if (op === "events") return res.json(await marketEvents(!!q.force));
      if (op === "db") return res.json(await dayDbList(+q.n || 90));
      if (op === "snap") return res.json(await snapshot(!!q.force));
      if (op === "fred") { const id = String(q.id || ""); if (!MACRO_F.some((m) => m.id === id) && !["DFII10", "PCEPILFE", "WM2NS", "WALCL"].includes(id)) return res.status(400).json({ error: "id" }); const from = /^\d{4}-\d{2}-\d{2}$/.test(q.from || "") ? q.from : "2023-01-01"; let rows = await fred(id, from); if (!rows) return res.status(502).json({ error: "fred" }); if (q.yoy) rows = rows.map((p, k) => (k >= 12 ? { d: p.d, c: ((p.c - rows[k - 12].c) / rows[k - 12].c) * 100 } : null)).filter(Boolean); return res.json({ rows }); }
      if (op === "hist") { const [m] = await redis([["GET", "stk:histmeta"]]); const meta = json(m) || { years: [] }; if (!q.y) return res.json({ meta }); const [c] = await redis([["GET", "stk:hist:" + String(q.y).slice(0, 4)]]); return res.json({ meta, rows: json(c) || [] }); }
      if (op === "histhold") return res.json(await histHold(false));
      if (op === "council") { if (q.id) { const [c] = await redis([["GET", "stk:council:" + String(q.id).slice(0, 20)]]); return c ? res.json(json(c)) : res.status(404).json({ error: "none" }); } const [l] = await redis([["GET", "stk:councils"]]); return res.json({ list: json(l) || [] }); }
      if (op === "advice") return res.json((await acctAdvice(false)) || {});
      if (op === "juri") { const [t, d] = await redis([["GET", "stk:juri"], ["GET", "stk:jrdraft"]]); return res.json({ ...(json(t) || { meetings: [] }), drafts: json(d) || {} }); }
      if (op === "jrfile") { const [d] = await redis([["GET", `stk:jrf:${String(q.id || "").slice(0, 20)}:${+q.i || 0}`]]); return res.json({ data: d || "" }); }
      if (op === "todo") { const [t, g] = await redis([["GET", "stk:todo"], ["GET", "stk:todotags"]]); return res.json({ list: json(t) || [], tags: json(g) || null }); }
      if (op === "blog") return res.json(q.id ? (await blogView(String(q.id))) || { err: "none" } : await blogList());
      if (op === "bimg") return res.json(await blogImgGet(String(q.id || "")));
      if (op === "monmac") return res.json(await monMacro(/^\d{4}-\d{2}$/.test(q.m || "") ? q.m : kstDay().slice(0, 7), !!q.force));
      if (op === "mon") return res.json(await monthGet(/^\d{4}-\d{2}$/.test(q.m || "") ? q.m : kstDay().slice(0, 7)));
      if (op === "roomimg") { const d = await roomImgGet(String(q.id || ""), +q.n || 0); if (!d) return res.status(404).json({ error: "none" }); if (q.raw) { const m = d.match(/^data:([^;]+);base64,(.*)$/); res.setHeader("Content-Type", m[1]); return res.send(Buffer.from(m[2], "base64")); } return res.json({ data: d }); }
      if (op === "themes") return res.json(await themesGet(!!q.force));
      if (op === "room") return res.json({ ...(await roomGet()), members: [...MASTERS.map((m) => ({ id: m.id, name: m.name, style: m.style })), ...STAFF.map((m) => ({ id: m.id, name: m.name, style: m.style, staff: true }))] });
      if (op === "mchat") { if (q.ctx) return res.json((await masterChat(String(q.id || ""), null)) || {}); const [h] = await redis([["GET", "stk:mchat:" + String(q.id || "")]]); return res.json({ hist: json(h) || [] }); }
      if (op === "soc") { const [o, [seen]] = await Promise.all([socialGet(!!q.force, +q.days || 3), redis([["SMEMBERS", "stk:soc:seen"]])]); return res.json({ ...o, seen: Array.isArray(seen) ? seen : [] }); }
      if (op === "yt") { let a = await ytAll(); if (!a.at || Date.now() - a.at > 3 * 3600e3) { await ytSync(); a = await ytAll(); } return res.json(a); }
      if (op === "f13") return res.json(await f13Agg());
      if (op === "fin") return res.json(await finMany(q.s));
      if (op === "f13find") return res.json({ list: await f13Find(q.q) });
      if (op === "f13fund") { try { return res.json(await f13FundView(String(q.cik || ""), !!q.force)); } catch (e) { return res.status(502).json({ error: "sec", msg: String(e?.message || e).slice(0, 200) }); } }
      if (op === "f13stock") return res.json(await f13Stock(q.q, findSym));
      if (op === "f13mine") { const [a] = await redis([["GET", "stk:acct"]]); return res.json(await f13Mine(json(a))); }
      if (op === "f13bt") { try { return res.json(await f13Backtest(String(q.cik || ""), chart)); } catch (e) { return res.status(502).json({ error: "bt", msg: String(e?.message || e).slice(0, 200) }); } }
      if (op === "famnow") { try { return res.json(await famNow((await famousAll()).list, chart, !!q.force)); } catch (e) { return res.status(502).json({ error: "famnow", msg: String(e?.message || e).slice(0, 200) }); } }
      if (op === "monshare") { let [k] = await redis([["GET", "stk:monshare"]]); if (!k || q.new) { k = (await import("node:crypto")).randomBytes(12).toString("base64url"); await redis([["SET", "stk:monshare", k]]); } return res.json({ k }); }
      if (op === "famq") { const r = await famQuarter(String(q.id || ""), String(q.acc || "")); return r ? res.json(r) : res.status(404).json({ error: "none" }); }
      if (op === "fam") { let a = await famousAll(); if (q.refresh || !a.at || a.list.some((f) => f.cik && f.data && !f.data.hist)) { await famousRefresh(!!q.force); a = await famousAll(); } return res.json(a); }
      if (op === "world") return res.json(await world(!!q.force, String(q.x || "").split(",").map((x) => x.trim()).filter(Boolean)));
      if (op === "news") return res.json(await news(!!q.force));
      if (op === "brief") { const day = /^\d{4}-\d{2}-\d{2}$/.test(q.d || "") ? q.d : kstDay(); const r = await brief(day, !!q.force && day === kstDay()); const [list] = await redis([["LRANGE", "stk:briefs", 0, 60]]); return res.json({ ...r, list: list || [] }); }
      if (op === "masters") return res.json({ info: MASTERS.map(({ id, name, style, rule }) => ({ id, name, style, rule })), ...(await backtest(!!q.force)) });
      if (op === "chart" && IVR[q.i]) { // 분봉
        const sy = String(q.s || ""), ck = `stk:ci:${sy}:${q.i}`, [c] = await redis([["GET", ck]]); if (c) return res.json(json(c));
        const g = (await chartIntra(sy, q.i)) || (/^\d{6}\.(KS|KQ)$/.test(sy) ? await chartIntra(sy.slice(0, 6) + (sy.endsWith(".KS") ? ".KQ" : ".KS"), q.i) : null);
        if (!g?.rows?.length) return res.status(404).json({ error: "none" });
        await redis([["SET", ck, JSON.stringify(g)], ["EXPIRE", ck, 60]]); return res.json(g);
      }
      if (op === "chart") {
        const rg = ["1mo", "3mo", "6mo", "1y", "2y", "5y", "10y", "max"].includes(q.r) ? q.r : "1y", iv = ["1d", "1wk", "1mo"].includes(q.i) ? q.i : "1d", sy = String(q.s || "");
        // 국내 종목·지수는 키움이 연결돼 있으면 키움 차트, 안 되면 야후
        if (kwChartable(sy)) { const days = { "1mo": 31, "3mo": 92, "6mo": 183, "1y": 366, "2y": 731, "5y": 1827, "10y": 3653, max: 365 * 40 }[rg]; const from = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10); const k = await kwChart(sy, iv, from).catch((e) => (console.error("kwChart", e?.message), null)); if (k) return res.json({ sym: sy, cur: "KRW", src: "kiwoom", price: k.at(-1).c, rows: k }); }
        const g = (await chart(sy, rg, iv)) || (/\.KS$/.test(sy) ? await chart(sy.replace(/\.KS$/, ".KQ"), rg, iv) : null); return g ? res.json({ ...g, src: "yahoo" }) : res.status(404).json({ error: "none" });
      }
      if (op === "quote") { const syms = String(q.s || "").split(",").filter(Boolean).slice(0, 40); const [fx, ...gs] = await Promise.all([chart("KRW=X", "5d"), ...syms.map((s) => chartKr(s, "5d"))]); return res.json({ fx: fx?.price || null, q: Object.fromEntries(syms.map((s, i) => [s, gs[i] ? { p: gs[i].price, prev: gs[i].rows.at(-2)?.c ?? gs[i].prev, cur: gs[i].cur, name: gs[i].name, sym: gs[i].fixed || undefined } : null])) }); }
      if (op === "find") return res.json({ list: await findSym(q.q, q.m === "kr" || q.m === "us" ? q.m : "") });
      if (op === "hello") { const [h] = await redis([["GET", "stk:hello"]]); return res.json({ list: json(h) || [] }); }
      if (op === "sym") { const r = await resolveSym(q.s); return r ? res.json(r) : res.status(404).json({ error: "none" }); }
      if (op === "kw") return res.json(kwReady());
      if (op === "now") { const L = String(q.s || "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 30); const got = await Promise.all(L.map((x) => priceNow(x).catch((e) => ({ err: String(e?.message || e) })))); return res.json({ open: krOpen(), list: got.map((g, i) => ({ sym: L[i], ...(g || {}) })) }); }
      if (op === "kwip") { try { return res.json({ ip: await outIp() }); } catch (e) { return res.status(502).json({ error: "proxy", msg: String(e?.message || e).slice(0, 200), cause: String(e?.cause?.code || e?.cause?.message || "").slice(0, 200) }); } }
      if (op === "acct") { const [a, t] = await redis([["GET", "stk:acct"], ["GET", "stk:trades"]]); return res.json({ acct: json(a) || { hold: [], cash: 0 }, trades: json(t) || [] }); }
      return res.status(400).json({ error: "op" });
    }
    let b = req.body || {}; if (typeof b === "string") b = json(b) || {};
    if (b.op === "acctpin") { // 내 계좌 공개 전환 비밀번호 (해시만 저장)
      const pin = String(b.pin || ""), h = (x) => createHash("sha256").update("stk-acct|" + x).digest("hex");
      const [cur] = await redis([["GET", "stk:acctpin"]]);
      if (b.check) return res.json({ set: !!cur });
      if (pin.length < 4) return res.status(400).json({ error: "short" });
      if (!cur) { await redis([["SET", "stk:acctpin", h(pin)]]); return res.json({ ok: true, created: true }); }
      if (cur !== h(pin)) return res.status(403).json({ error: "wrong" });
      if (b.newPin) { if (String(b.newPin).length < 4) return res.status(400).json({ error: "short" }); await redis([["SET", "stk:acctpin", h(String(b.newPin))]]); return res.json({ ok: true, changed: true }); }
      return res.json({ ok: true });
    }
    if (b.op === "acct") { const a = { hold: (Array.isArray(b.acct?.hold) ? b.acct.hold : []).slice(0, 100).map((h) => ({ sym: clip(h.sym, 20), name: clip(h.name, 40), qty: +h.qty || 0, avg: +h.avg || 0, cur: h.cur === "USD" ? "USD" : "KRW", memo: clip(h.memo, 200), src: h.src === "kiwoom" ? "kiwoom" : undefined })).filter((h) => h.sym), cash: +b.acct?.cash || 0, cashUsd: +b.acct?.cashUsd || 0, kwAt: +b.acct?.kwAt || undefined, at: Date.now() }; await redis([["SET", "stk:acct", JSON.stringify(a)]]); return res.json({ ok: true, acct: a }); }
    if (b.op === "trades") { const list = (Array.isArray(b.trades) ? b.trades : []).slice(0, 3000).map((t) => ({ id: clip(t.id, 20), date: clip(t.date, 10), sym: clip(t.sym, 20), name: clip(t.name, 40), side: t.side === "매도" ? "매도" : "매수", price: +t.price || 0, qty: +t.qty || 0, memo: clip(t.memo, 1000), feel: clip(t.feel, 40), ord: clip(t.ord, 30) || undefined, src: t.src === "kiwoom" ? "kiwoom" : undefined, rv: t.rv && typeof t.rv === "object" ? t.rv : undefined })).filter((t) => t.id && /^\d{4}-\d{2}-\d{2}$/.test(t.date)); const s = JSON.stringify(list); if (s.length > 2_500_000) return res.status(400).json({ error: "big" }); await redis([["SET", "stk:trades", s]]); return res.json({ ok: true, n: list.length }); }
    if (b.op === "histsync") { const k = kwReady(); if (!k.key || !k.proxy) return res.status(503).json({ error: "kw_env" }); const re = /^\d{4}-\d{2}-\d{2}$/; if (!re.test(b.from || "") || !re.test(b.to || "")) return res.status(400).json({ error: "date" }); try { return res.json(await kwHistSync(b.from, b.to)); } catch (e) { return res.status(502).json({ error: "kw", msg: String(e?.message || e).slice(0, 200) }); } }
    if (b.op === "histhold") return res.json(await histHold(true));
    if (b.op === "f13build") { try { return res.json(await f13Build()); } catch (e) { return res.status(502).json({ error: "build", msg: String(e?.message || e).slice(0, 200) }); } }
    if (b.op === "f13refresh") { try { return res.json(await f13Refresh(50e3, !!b.force)); } catch (e) { return res.status(502).json({ error: "sec", msg: String(e?.message || e).slice(0, 200) }); } }
    if (b.op === "council") { if (b.del) { const [l] = await redis([["GET", "stk:councils"]]); await redis([["SET", "stk:councils", JSON.stringify((json(l) || []).filter((x) => x.id !== b.del))], ["DEL", "stk:council:" + b.del]]); return res.json({ ok: true }); } const r = await councilAsk(b.text); return r.err ? res.status(r.err === "empty" ? 400 : 502).json({ error: r.err }) : res.json(r); }
    if (b.op === "advice") { const r = await acctAdvice(true); return r?.err ? res.status(r.err === "empty" ? 400 : 502).json({ error: r.err }) : res.json(r); }
    if (b.op === "roomimg") { const r = await roomImgPut(b); return r.err ? res.status(400).json({ error: r.err }) : res.json(r); }
    if (b.op === "room") { const r = await roomPost(b, MASTERS); return r.err ? res.status(400).json({ error: r.err }) : res.json(r); }
    if (b.op === "mchat") { if (b.clear) { await redis([["DEL", "stk:mchat:" + String(b.id || "")]]); return res.json({ hist: [] }); } const r = await masterChat(String(b.id || ""), b.text || ""); return r ? res.json(r) : res.status(404).json({ error: "who" }); }
    if (b.op === "ytsync") { const r = await ytSync(); return res.json({ ...r, ...(await ytAll()) }); }
    if (b.op === "ytadd") { const c = await ytAdd(b.url); if (!c) return res.status(404).json({ error: "none" }); await ytSync(); return res.json({ added: c, ...(await ytAll()) }); }
    if (b.op === "study") { try { if (b.del) return res.json(await studyDel(String(b.del))); if (b.id) return res.json(await studyFollow(String(b.id), b.text)); const [bf] = await redis([["GET", `stk:brief:${kstDay()}`]]); const B = json(bf); return res.json(await studyAsk(b.text, (s, r) => chart(s, r), B ? `${B.headline} / 미국: ${B.us?.move || ""} / 한국: ${B.kr?.move || ""}` : "")); } catch (e) { return res.status(502).json({ error: String(e?.message || e).slice(0, 200) }); } }
    if (b.op === "draw") { const k = "stk:draw:" + String(b.s || "").slice(0, 30), L = (Array.isArray(b.list) ? b.list : []).slice(0, 200); await redis([L.length ? ["SET", k, JSON.stringify(L).slice(0, 60000)] : ["DEL", k]]); return res.json({ ok: true }); }
    if (b.op === "dbfill") return res.json(await dayDbFill(Math.min(14, +b.n || 7), DBDEPS, !!b.force));
    if (b.op === "juri") { const M = (Array.isArray(b.meetings) ? b.meetings : []).slice(0, 500).map((m) => ({ id: String(m.id || "").slice(0, 20), d: /^\d{4}-\d{2}-\d{2}$/.test(m.d || "") ? m.d : "", title: String(m.title || "").slice(0, 120), memo: String(m.memo || "").slice(0, 5000), no: +m.no || 0, summary: String(m.summary || "").slice(0, 8000), posts: (Array.isArray(m.posts) ? m.posts : []).slice(0, 50).map((x) => ({ id: String(x.id || "").slice(0, 40), title: String(x.title || "").slice(0, 200), who: String(x.who || "").slice(0, 40), at: +x.at || Date.now() })).filter((x) => x.id), files: (Array.isArray(m.files) ? m.files : []).slice(0, 100).map((f) => ({ id: String(f.id || "").slice(0, 20), name: String(f.name || "").slice(0, 160), type: String(f.type || "").slice(0, 80), size: +f.size || 0, n: Math.min(40, +f.n || 1), who: String(f.who || "").slice(0, 40), at: +f.at || Date.now() })).filter((f) => f.id), items: (Array.isArray(m.items) ? m.items : []).slice(0, 500).map((x) => ({ id: String(x.id || "").slice(0, 20), t: String(x.t || "").slice(0, 2000), who: String(x.who || "").slice(0, 40), kind: String(x.kind || "").slice(0, 20), syms: (Array.isArray(x.syms) ? x.syms : []).map((y) => String(y).trim().slice(0, 40)).filter(Boolean).slice(0, 10), star: !!x.star, at: +x.at || Date.now() })).filter((x) => x.id && x.t) })).filter((m) => m.id); await redis([["SET", "stk:juri", JSON.stringify({ meetings: M, at: Date.now() })]]); return res.json({ ok: true }); }
    // 주리딩 파일: 700KB(base64) 조각으로 나눠 저장 · 지우기 · 클로드 다듬기(구독 접수함)
    if (b.op === "jrfile") { const id = String(b.id || "").slice(0, 20), i = +b.i || 0; if (!/^[a-z0-9]+$/.test(id) || i < 0 || i >= 40 || typeof b.data !== "string" || b.data.length > 760000) return res.status(400).json({ error: "file" }); await redis([["SET", `stk:jrf:${id}:${i}`, b.data]]); return res.json({ ok: true }); }
    if (b.op === "jrfiledel") { const id = String(b.id || "").slice(0, 20), n = Math.min(40, +b.n || 1); await redis([...Array(n)].map((_, i) => ["DEL", `stk:jrf:${id}:${i}`])); return res.json({ ok: true }); }
    if (b.op === "jrdraftdel") { const [d] = await redis([["GET", "stk:jrdraft"]]); const D = json(d) || {}; delete D[String(b.mid || "")]; await redis([["SET", "stk:jrdraft", JSON.stringify(D)]]); return res.json({ ok: true }); }
    if (b.op === "jrai") return res.json(await juriAi(String(b.mid || ""), String(b.text || "").slice(0, 40000), Array.isArray(b.fileIds) ? b.fileIds.slice(0, 5) : []));
    if (b.op === "todotags") { const T = [...new Set((Array.isArray(b.tags) ? b.tags : []).map((x) => String(x || "").trim().slice(0, 20)).filter(Boolean))].slice(0, 30); await redis([["SET", "stk:todotags", JSON.stringify(T)]]); return res.json({ ok: true, tags: T }); }
    if (b.op === "todoadd") return res.json(await todoAdd(b.t, b.src, b));
    if (b.op === "hello") { const t = (v, n) => String(v || "").slice(0, n); const L = (Array.isArray(b.list) ? b.list : []).slice(0, 300).map((x) => ({ id: t(x.id, 20), n: t(x.n, 40), st: t(x.st, 20), lv: t(x.lv, 10), fav: t(x.fav, 60), sym: t(x.sym, 20), at: +x.at || Date.now() })); await redis([["SET", "stk:hello", JSON.stringify(L)]]); return res.json({ ok: true, n: L.length }); }
    if (b.op === "todo") { const L = (Array.isArray(b.list) ? b.list : []).slice(0, 2000).map((x) => ({ id: String(x.id || "").slice(0, 20), t: String(x.t || "").slice(0, 500), tag: String(x.tag || "").slice(0, 20), due: /^\d{4}-\d{2}-\d{2}$/.test(x.due || "") ? x.due : "", star: !!x.star, at: +x.at || Date.now(), done: +x.done || 0, src: x.src && typeof x.src === "object" ? { tab: String(x.src.tab || "").slice(0, 20), ref: String(x.src.ref || "").slice(0, 100), label: String(x.src.label || "").slice(0, 80), auto: !!x.src.auto } : null, memo: String(x.memo || "").slice(0, 2000) })).filter((x) => x.id && x.t);
      // 화면을 연 뒤(base 이후)에 자동으로 들어온 것은 지우지 않고 살려 둠
      const [cur] = await redis([["GET", "stk:todo"]]), base = +b.base || 0, ids = new Set(L.map((x) => x.id)), keep = (json(cur) || []).filter((x) => !ids.has(x.id) && x.at > base);
      const out = [...keep, ...L]; await redis([["SET", "stk:todo", JSON.stringify(out)]]); return res.json({ ok: true, n: out.length, added: keep }); }
    if (b.op === "blog") return res.json(b.del ? await blogDel(String(b.del)) : await blogSave(b.post));
    if (b.op === "bimg") { const r = await blogImgPut(b.data); return r.err ? res.status(400).json({ error: r.err }) : res.json(r); }
    if (b.op === "blogai") { const r = await blogAi(String(b.id || ""), +b.bi, DBDEPS); return r.err ? res.status(400).json({ error: r.err }) : res.json(r); }
    if (b.op === "monmake") { const r = await monthMake(String(b.m || kstDay().slice(0, 7)), DBDEPS); return r.err ? res.status(r.err === "early" ? 400 : 502).json({ error: r.err }) : res.json(r); }
    if (b.op === "dbmake") { const d = /^\d{4}-\d{2}-\d{2}$/.test(b.d || "") ? b.d : kstDay(); const r = await dayDb(d, DBDEPS, true); return r.err ? res.status(502).json({ error: r.err }) : res.json(r); }
    if (b.op === "socseen") { const ids = (Array.isArray(b.ids) ? b.ids : [b.id]).map((x) => String(x || "").slice(0, 300)).filter(Boolean).slice(0, 500); if (ids.length) await redis([[b.on ? "SADD" : "SREM", "stk:soc:seen", ...ids]]); return res.json({ ok: true, n: ids.length }); }
    if (b.op === "ytrate") { const r = await ytRate(b); return r ? res.json(r) : res.status(400).json({ error: "id" }); }
    if (b.op === "ytseen") { await ytSeen(b.id, !!b.on); return res.json({ ok: true }); }
    if (b.op === "ytdel") { await ytDel(String(b.id || "")); return res.json(await ytAll()); }
    if (b.op === "ytraw") return res.json(await ytRaw(String(b.id || ""), b.ask ? String(b.ask).slice(0, 2000) : "", b.part, +b.s, +b.e));
    if (b.op === "ytsum") { const r = await ytOne(String(b.id || "")); return !r ? res.status(404).json({ error: "영상을 못 찾았어요" }) : r.err ? res.status(502).json({ error: r.err }) : res.json(r); }
    if (b.op === "kwsync") { const k = kwReady(); if (!k.key || !k.proxy) return res.status(503).json({ error: "kw_env", ...k }); try { return res.json(await kwSync(Math.max(1, Math.min(120, +b.days || 7)), await krMkt())); } catch (e) { console.error(e); return res.status(502).json({ error: "kw", msg: String(e?.message || e).slice(0, 200) }); } }
    if (b.op === "review") return res.json(await review({ sym: clip(b.t?.sym, 20), name: clip(b.t?.name, 40), date: clip(b.t?.date, 10), side: b.t?.side === "매도" ? "매도" : "매수", price: +b.t?.price || 0, qty: +b.t?.qty || 0, memo: b.t?.memo, feel: b.t?.feel }));
    return res.status(400).json({ error: "op" });
  } catch (err) {
    if (isQueued(err)) throw err;
    console.error(err); return res.status(502).json({ error: "fail" });
  }
}

// ── 월례회 매크로: 이달 매일 값 (전달 마지막 값이 기준). 가격류는 %, 금리·스프레드·지수는 포인트 변화
const MON_MAC = [
  { k: "^TNX", n: "미 10년물 금리", src: "y", u: "%", lv: 1 },
  { k: "DX-Y.NYB", n: "달러지수", src: "y" },
  { k: "KRW=X", n: "원/달러", src: "y", u: "원" },
  { k: "^VIX", n: "VIX (변동성)", src: "y", lv: 1 },
  { k: "BAMLH0A0HYM2", n: "하이일드 스프레드", src: "f", u: "%p", lv: 1 },
  { k: "T10Y2Y", n: "장단기 금리차 (10년-2년)", src: "f", u: "%p", lv: 1 },
  { k: "FG", n: "공포탐욕 지수", src: "cnn", lv: 1 },
  { k: "CL=F", n: "WTI 유가", src: "y", u: "$" },
  { k: "GC=F", n: "금", src: "y", u: "$" },
  { k: "BTC-USD", n: "비트코인", src: "y", u: "$" },
  { k: "WM2NS", n: "미국 M2 통화량 (주간)", src: "f", u: "$B" },
];
async function cnnFG(from) {
  try {
    const r = await fetch(`https://production.dataviz.cnn.io/index/fearandgreed/graphdata/${from}`, { headers: { ...UA, Accept: "application/json", Referer: "https://edition.cnn.com/", Origin: "https://edition.cnn.com" } });
    if (!r.ok) return null; const j = await r.json(), m = new Map();
    (j?.fear_and_greed_historical?.data || []).forEach((p) => { if (p && p.y != null) m.set(new Date(p.x + 9 * 3600e3).toISOString().slice(0, 10), Math.round(p.y * 10) / 10); });
    return [...m].map(([d, c]) => ({ d, c })).sort((a, b) => (a.d < b.d ? -1 : 1));
  } catch { return null; }
}
export async function monMacro(m, force) {
  const ck = "stk:monmac:" + m, [c] = await redis([["GET", ck]]), hit = json(c);
  if (hit && !force && Date.now() - hit.at < 3 * 3600e3) return hit;
  const first = m + "-01", nx = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 1)).toISOString().slice(0, 10), from = new Date(Date.parse(first) - 70 * 864e5).toISOString().slice(0, 10);
  const got = await Promise.all(MON_MAC.map(async (x) => { try { return x.src === "y" ? (await chart(x.k, "6mo"))?.rows || null : x.src === "f" ? await fred(x.k, from) : await cnnFG(from); } catch { return null; } }));
  const list = MON_MAC.map((x, i) => {
    const rows = (got[i] || []).filter((r) => r.c != null && isFinite(r.c)), pre = rows.filter((r) => r.d < first).at(-1), inM = rows.filter((r) => r.d >= first && r.d < nx);
    if (!inM.length) return { k: x.k, n: x.n, u: x.u || "", lv: !!x.lv, err: true };
    const base = pre?.c ?? inM[0].c, end = inM.at(-1).c;
    return { k: x.k, n: x.n, u: x.u || "", lv: !!x.lv, base: r2(base, 4), end: r2(end, 4), chg: base ? r2((end / base - 1) * 100) : null, dif: r2(end - base, 4), rows: inM.map((r) => ({ d: r.d, c: r2(r.c, 4) })) };
  });
  const out = { m, at: Date.now(), list };
  await redis([["SET", ck, JSON.stringify(out)]]);
  return out;
}

// ── 할일 자동 추가: 다른 기능(예약 작업·크론·다른 탭)이 부르는 입구. src.ref가 같은 게 이미 있으면 다시 넣지 않아요
export async function todoAdd(t, src, o = {}) {
  t = String(t || "").trim().slice(0, 500); if (!t) return { err: "empty" };
  const [cur] = await redis([["GET", "stk:todo"]]), L = json(cur) || [];
  const ref = src?.ref ? String(src.ref).slice(0, 100) : ""; if (ref && L.some((x) => x.src?.ref === ref)) return { dup: true };
  const it = { id: Math.random().toString(36).slice(2, 12), t, tag: String(o.tag || "").slice(0, 20), due: /^\d{4}-\d{2}-\d{2}$/.test(o.due || "") ? o.due : "", star: !!o.star, at: Date.now(), done: 0, src: src ? { tab: String(src.tab || "").slice(0, 20), ref, label: String(src.label || "").slice(0, 80), auto: !!src.auto } : null, memo: String(o.memo || "").slice(0, 2000) };
  await redis([["SET", "stk:todo", JSON.stringify([it, ...L].slice(0, 2000))]]); return { ok: true, item: it };
}

// ── 주리딩: 그 회차에 받은 글·텍스트 파일 → 클로드가 사람별 이야기로 정리 (stk:jrdraft[회차]에 정리안 저장, 화면에서 '넣기')
async function juriAi(mid, text, fileIds) {
  const [t] = await redis([["GET", "stk:juri"]]), J = json(t) || { meetings: [] }, m = J.meetings.find((x) => x.id === mid); if (!m) return { err: "none" };
  let ftxt = "";
  for (const fid of fileIds) { const f = (m.files || []).find((x) => x.id === fid); if (!f) continue; const parts = await redis([...Array(f.n)].map((_, i) => ["GET", `stk:jrf:${f.id}:${i}`])); try { const b64 = parts.map((p) => String(p || "").replace(/^data:[^,]*,/, "")).join(""); ftxt += `\n\n[파일: ${f.name}${f.who ? " · " + f.who + " 가져옴" : ""}]\n` + Buffer.from(b64, "base64").toString("utf8").slice(0, 30000); } catch {} }
  const people = [...new Set([...m.items.map((x) => x.who), ...(m.files || []).map((f) => f.who)].filter(Boolean))];
  const prompt = `주식 스터디 모임 '주리딩'의 ${m.no ? m.no + "회차" : "한 회차"} (${m.d}${m.title ? ", " + m.title : ""}) 기록을 정리해요. 아래 받은 내용을 읽고, 누가 어떤 내용을 가져왔는지 중심으로 정리해 주세요.
- 이미 아는 참석자: ${people.join(", ") || "(없음)"}
- 이미 적힌 이야기 ${m.items.length}개 (겹치면 빼요): ${m.items.slice(0, 40).map((x) => `${x.who || "?"}: ${x.t.slice(0, 60)}`).join(" / ") || "(없음)"}
- 받은 내용에 없는 사실·숫자는 지어내지 마요. 말투는 짧고 쉬운 한국어. 한 이야기 = 한 가지 내용, 1~2문장.
- kind 는 아이디어|정보|질문|결론|기타 중 하나. syms 는 나온 종목·지수·자산 이름 (한국어 이름, 없으면 빈 배열). who 는 말하거나 가져온 사람 (모르면 "").

=== 받은 내용 ===
${text}${ftxt}

JSON 하나만: {"summary":"이 회차 한눈에 3~5줄 (사람별 핵심 한 줄씩)","items":[{"who":"","t":"","kind":"정보","syms":[]}]}`;
  const msg = await claude({ max_tokens: 6000, messages: [{ role: "user", content: prompt }] }, "주리딩 정리");
  const raw = (msg.content || []).map((c) => c.text || "").join(""), mm = raw.match(/\{[\s\S]*\}/); let o = null; try { o = JSON.parse(mm ? mm[0] : raw); } catch {}
  if (!o) return { err: "parse" };
  const draft = { summary: String(o.summary || "").slice(0, 8000), items: (o.items || []).slice(0, 200).map((x) => ({ who: String(x.who || "").slice(0, 40), t: String(x.t || "").slice(0, 2000), kind: ["아이디어", "정보", "질문", "결론", "기타"].includes(x.kind) ? x.kind : "기타", syms: (Array.isArray(x.syms) ? x.syms : []).map(String).slice(0, 10) })).filter((x) => x.t), at: Date.now() };
  const [d] = await redis([["GET", "stk:jrdraft"]]); const D = json(d) || {}; D[mid] = draft; await redis([["SET", "stk:jrdraft", JSON.stringify(D)]]);
  return { draft };
}
