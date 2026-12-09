// 🎨 테마: 국장·미장 테마별 종목 묶음 → 기간별 등락률(1일·5일·1개월·3개월·YTD·1년), 테마 지수(같은 비중), 52주 신고가·신저가
// 미장 테마는 대표 ETF가 있으면 ETF 등락률을 테마 값으로 쓰고, 없으면 종목 평균. 국장 테마는 종목 평균.
import { chart } from "./_stock.js";
import { redis, kstDay } from "./_redis.js";

const S = (s, n) => ({ s, n });
export const THEMES = [
  // ── 미장
  { id: "us-sec", k: "sec", m: "us", n: "사이버보안", etf: "BUG", st: [S("CRWD", "크라우드스트라이크"), S("PANW", "팔로알토"), S("FTNT", "포티넷"), S("ZS", "지스케일러"), S("OKTA", "옥타"), S("NET", "클라우드플레어")] },
  { id: "us-cloud", k: "cloud", m: "us", n: "클라우드", etf: "SKYY", st: [S("MSFT", "마이크로소프트"), S("AMZN", "아마존"), S("GOOGL", "알파벳"), S("ORCL", "오라클"), S("SNOW", "스노우플레이크")] },
  { id: "us-sw", k: "sw", m: "us", n: "소프트웨어", etf: "IGV", st: [S("CRM", "세일즈포스"), S("ADBE", "어도비"), S("NOW", "서비스나우"), S("PLTR", "팔란티어"), S("INTU", "인튜이트")] },
  { id: "us-semi", k: "semi", m: "us", n: "반도체", etf: "SOXX", st: [S("NVDA", "엔비디아"), S("AVGO", "브로드컴"), S("AMD", "AMD"), S("MU", "마이크론"), S("TSM", "TSMC"), S("QCOM", "퀄컴")] },
  { id: "us-m7", k: "m7", m: "us", n: "빅테크 M7", etf: "MAGS", st: [S("AAPL", "애플"), S("MSFT", "마이크로소프트"), S("NVDA", "엔비디아"), S("AMZN", "아마존"), S("GOOGL", "알파벳"), S("META", "메타"), S("TSLA", "테슬라")] },
  { id: "us-robot", k: "robot", m: "us", n: "로봇·AI", etf: "BOTZ", st: [S("ISRG", "인튜이티브서지컬"), S("TER", "테라다인"), S("ROK", "로크웰"), S("SYM", "심보틱"), S("TSLA", "테슬라")] },
  { id: "us-quant", k: "quant", m: "us", n: "양자컴퓨터", etf: "QTUM", st: [S("IONQ", "아이온큐"), S("RGTI", "리게티"), S("QBTS", "디웨이브"), S("IBM", "IBM")] },
  { id: "us-space", k: "space", m: "us", n: "우주", etf: "UFO", st: [S("RKLB", "로켓랩"), S("ASTS", "AST스페이스모바일"), S("IRDM", "이리듐"), S("LUNR", "인튜이티브머신스")] },
  { id: "us-def", k: "def", m: "us", n: "방산·항공", etf: "ITA", st: [S("LMT", "록히드마틴"), S("RTX", "RTX"), S("NOC", "노스롭그루먼"), S("GD", "제너럴다이내믹스"), S("LHX", "L3해리스"), S("BA", "보잉")] },
  { id: "us-nuke", k: "nuke", m: "us", n: "원전·우라늄", etf: "URA", st: [S("CCJ", "카메코"), S("OKLO", "오클로"), S("SMR", "뉴스케일"), S("CEG", "컨스텔레이션"), S("VST", "비스트라")] },
  { id: "us-grid", k: "grid", m: "us", n: "전력망·전력기기", etf: "GRID", st: [S("ETN", "이튼"), S("PWR", "콴타서비스"), S("VRT", "버티브"), S("GEV", "GE버노바"), S("HUBB", "허벨")] },
  { id: "us-batt", k: "batt", m: "us", n: "리튬·배터리", etf: "LIT", st: [S("ALB", "앨버말"), S("SQM", "SQM"), S("TSLA", "테슬라")] },
  { id: "us-bio", k: "bio", m: "us", n: "바이오·제약", etf: "XBI", st: [S("LLY", "일라이릴리"), S("NVO", "노보노디스크"), S("REGN", "리제네론"), S("VRTX", "버텍스"), S("AMGN", "암젠")] },
  { id: "us-fin", k: "fin", m: "us", n: "금융·은행", etf: "XLF", st: [S("JPM", "JP모건"), S("BAC", "뱅크오브아메리카"), S("GS", "골드만삭스"), S("MS", "모건스탠리"), S("V", "비자"), S("MA", "마스터카드")] },
  { id: "us-crypto", k: "crypto", m: "us", n: "비트코인·가상자산", etf: "IBIT", st: [S("COIN", "코인베이스"), S("MSTR", "스트레티지"), S("HOOD", "로빈후드")] },
  { id: "us-energy", k: "energy", m: "us", n: "에너지·석유", etf: "XLE", st: [S("XOM", "엑슨모빌"), S("CVX", "셰브론"), S("COP", "코노코필립스"), S("SLB", "SLB")] },
  { id: "us-copper", k: "metal", m: "us", n: "구리·광산", etf: "COPX", st: [S("FCX", "프리포트맥모란"), S("SCCO", "서던코퍼"), S("TECK", "텍리소스")] },
  { id: "us-ind", k: "ind", m: "us", n: "산업재", etf: "XLI", st: [S("GE", "GE에어로스페이스"), S("CAT", "캐터필러"), S("HON", "하니웰"), S("UNP", "유니온퍼시픽"), S("DE", "디어")] },
  { id: "us-cons", k: "cons", m: "us", n: "소비·유통", etf: "XLY", st: [S("AMZN", "아마존"), S("COST", "코스트코"), S("WMT", "월마트"), S("HD", "홈디포"), S("MCD", "맥도날드")] },
  { id: "us-country", k: "country", m: "us", n: "나라별 ETF", etfOnly: true, st: [S("EWY", "MSCI 한국"), S("EWT", "MSCI 대만"), S("EWJ", "MSCI 일본"), S("EEM", "MSCI 신흥국"), S("FXI", "중국 대형주"), S("INDA", "MSCI 인도")] },
  // ── 국장
  { id: "kr-semi", k: "semi", m: "kr", n: "반도체", st: [S("005930.KS", "삼성전자"), S("000660.KS", "SK하이닉스"), S("042700.KS", "한미반도체"), S("058470.KQ", "리노공업"), S("039030.KQ", "이오테크닉스")] },
  { id: "kr-batt", k: "batt", m: "kr", n: "2차전지", st: [S("373220.KS", "LG에너지솔루션"), S("006400.KS", "삼성SDI"), S("247540.KQ", "에코프로비엠"), S("086520.KQ", "에코프로"), S("003670.KS", "포스코퓨처엠")] },
  { id: "kr-def", k: "def", m: "kr", n: "방산", st: [S("012450.KS", "한화에어로스페이스"), S("064350.KS", "현대로템"), S("079550.KS", "LIG넥스원"), S("047810.KS", "한국항공우주"), S("272210.KS", "한화시스템")] },
  { id: "kr-ship", k: "ship", m: "kr", n: "조선", st: [S("009540.KS", "HD한국조선해양"), S("329180.KS", "HD현대중공업"), S("042660.KS", "한화오션"), S("010140.KS", "삼성중공업"), S("071970.KS", "HD현대마린엔진")] },
  { id: "kr-nuke", k: "nuke", m: "kr", n: "원전", st: [S("034020.KS", "두산에너빌리티"), S("052690.KS", "한전기술"), S("051600.KS", "한전KPS"), S("000720.KS", "현대건설"), S("032820.KQ", "우리기술")] },
  { id: "kr-grid", k: "grid", m: "kr", n: "전력기기", st: [S("267260.KS", "HD현대일렉트릭"), S("010120.KS", "LS ELECTRIC"), S("298040.KS", "효성중공업"), S("103590.KS", "일진전기"), S("006260.KS", "LS")] },
  { id: "kr-sec", k: "sec", m: "kr", n: "보안", st: [S("053800.KQ", "안랩"), S("263860.KQ", "지니언스"), S("053300.KQ", "한국정보인증"), S("018260.KS", "삼성에스디에스"), S("042510.KQ", "라온시큐어")] },
  { id: "kr-robot", k: "robot", m: "kr", n: "로봇", st: [S("277810.KQ", "레인보우로보틱스"), S("454910.KS", "두산로보틱스"), S("108490.KQ", "로보티즈"), S("056080.KQ", "유진로봇")] },
  { id: "kr-bio", k: "bio", m: "kr", n: "바이오", st: [S("207940.KS", "삼성바이오로직스"), S("068270.KS", "셀트리온"), S("196170.KQ", "알테오젠"), S("000100.KS", "유한양행"), S("028300.KQ", "HLB")] },
  { id: "kr-net", k: "internet", m: "kr", n: "인터넷·플랫폼", st: [S("035420.KS", "NAVER"), S("035720.KS", "카카오"), S("323410.KS", "카카오뱅크"), S("377300.KS", "카카오페이")] },
  { id: "kr-game", k: "game", m: "kr", n: "게임", st: [S("259960.KS", "크래프톤"), S("036570.KS", "엔씨소프트"), S("251270.KS", "넷마블"), S("263750.KQ", "펄어비스")] },
  { id: "kr-auto", k: "auto", m: "kr", n: "자동차", st: [S("005380.KS", "현대차"), S("000270.KS", "기아"), S("012330.KS", "현대모비스"), S("204320.KS", "HL만도")] },
  { id: "kr-fin", k: "fin", m: "kr", n: "금융·밸류업", st: [S("105560.KS", "KB금융"), S("055550.KS", "신한지주"), S("086790.KS", "하나금융지주"), S("316140.KS", "우리금융지주"), S("138040.KS", "메리츠금융지주")] },
  { id: "kr-hold", k: "hold", m: "kr", n: "지주사", st: [S("034730.KS", "SK"), S("003550.KS", "LG"), S("028260.KS", "삼성물산"), S("267250.KS", "HD현대"), S("000880.KS", "한화")] },
  { id: "kr-beauty", k: "beauty", m: "kr", n: "화장품", st: [S("090430.KS", "아모레퍼시픽"), S("051900.KS", "LG생활건강"), S("278470.KS", "에이피알"), S("192820.KS", "코스맥스"), S("257720.KQ", "실리콘투")] },
  { id: "kr-ent", k: "ent", m: "kr", n: "엔터", st: [S("352820.KS", "하이브"), S("035900.KQ", "JYP Ent."), S("041510.KQ", "에스엠"), S("122870.KQ", "와이지엔터테인먼트")] },
];
export const KNAME = { sec: "보안", cloud: "클라우드", sw: "소프트웨어", semi: "반도체", m7: "빅테크", robot: "로봇", quant: "양자", space: "우주", def: "방산", nuke: "원전", grid: "전력기기", batt: "배터리", bio: "바이오", fin: "금융", crypto: "가상자산", energy: "에너지", metal: "구리·광산", ind: "산업재", cons: "소비", country: "나라별", ship: "조선", internet: "인터넷", game: "게임", auto: "자동차", hold: "지주사", beauty: "화장품", ent: "엔터" };

const json = (s) => { try { return JSON.parse(s); } catch { return null; } };
const r2 = (x) => (x == null || !isFinite(x) ? null : Math.round(x * 100) / 100);

async function rowsOf(sym) {
  let g = await chart(sym, "2y").catch(() => null);
  if ((!g || !g.rows?.length) && /\.(KS|KQ)$/.test(sym)) { const alt = sym.endsWith(".KS") ? sym.replace(/\.KS$/, ".KQ") : sym.replace(/\.KQ$/, ".KS"); g = await chart(alt, "2y").catch(() => null); }
  return (g?.rows || []).filter((r) => r.c > 0).map((r) => ({ d: r.d, c: r.c, h: r.h, l: r.l }));
}
function stat(R) {
  if (R.length < 2) return null;
  const n = R.length, last = R[n - 1], back = (k) => (n > k ? (last.c / R[n - 1 - k].c - 1) * 100 : null);
  const yStart = R.filter((r) => r.d < last.d.slice(0, 4) + "-01-01").at(-1);
  const y1 = R.filter((r) => r.d <= String(+last.d.slice(0, 4) - 1) + last.d.slice(4)).at(-1);
  const w = R.slice(-252), hi = Math.max(...w.slice(0, -1).map((r) => r.h || r.c)), lo = Math.min(...w.slice(0, -1).map((r) => r.l || r.c));
  return { d: last.d, c: last.c, r: { d1: r2(back(1)), d5: r2(back(5)), m1: r2(back(21)), m3: r2(back(63)), ytd: yStart ? r2((last.c / yStart.c - 1) * 100) : null, y1: y1 ? r2((last.c / y1.c - 1) * 100) : null }, hi52: r2(hi), lo52: r2(lo), fromHi: r2((last.c / Math.max(hi, last.c) - 1) * 100), newHi: (last.h || last.c) >= hi, newLo: (last.l || last.c) <= lo };
}

export async function themesGet(force) {
  if (!force) { const [c] = await redis([["GET", "stk:themes"]]); const j = json(c); if (j && Date.now() - j.at < 20 * 60e3) return j; }
  const syms = [...new Set(THEMES.flatMap((t) => [...(t.etf ? [t.etf] : []), ...t.st.map((x) => x.s)]))];
  const R = {};
  for (let i = 0; i < syms.length; i += 24) { const part = syms.slice(i, i + 24); const got = await Promise.all(part.map(rowsOf)); part.forEach((s, k) => (R[s] = got[k])); }
  const one = Object.fromEntries(syms.map((s) => [s, stat(R[s])]).filter(([, v]) => v));
  const avg = (arr) => { const v = arr.filter((x) => x != null); return v.length ? r2(v.reduce((a, b) => a + b, 0) / v.length) : null; };
  const since = kstDay(new Date(Date.now() - 400 * 864e5));
  const themes = THEMES.map((t) => {
    const mem = t.st.filter((x) => one[x.s]);
    const ravg = Object.fromEntries(["d1", "d5", "m1", "m3", "ytd", "y1"].map((k) => [k, avg(mem.map((x) => one[x.s].r[k]))]));
    const base = t.etf && one[t.etf] ? one[t.etf].r : ravg;
    // 테마 지수: 같은 비중으로 400일 전부터 산 값(1.0 시작), 종목마다 빠진 날은 앞날 값으로 채움
    const days = [...new Set(mem.flatMap((x) => R[x.s].filter((r) => r.d >= since).map((r) => r.d)))].sort();
    const idx = []; const pos = mem.map(() => 0), lastC = mem.map(() => null), c0 = mem.map(() => null);
    for (const d of days) {
      let sum = 0, cnt = 0;
      mem.forEach((x, i) => { const rr = R[x.s]; while (pos[i] < rr.length && rr[pos[i]].d <= d) { lastC[i] = rr[pos[i]].c; pos[i]++; } if (lastC[i] != null) { if (c0[i] == null) c0[i] = lastC[i]; sum += lastC[i] / c0[i]; cnt++; } });
      if (cnt) idx.push([d, Math.round((sum / cnt) * 1e4) / 1e4]);
    }
    const etfS = t.etf && R[t.etf]?.length ? R[t.etf].filter((r) => r.d >= since).map((r) => [r.d, Math.round(r.c * 1e4) / 1e4]) : null;
    return { id: t.id, k: t.k, m: t.m, n: t.n, etf: t.etf || "", etfOnly: !!t.etfOnly, r: base, ravg, st: t.st.map((x) => ({ ...x, ...(one[x.s] || { none: true }) })), idx, etfS };
  });
  const out = { at: Date.now(), themes, knames: KNAME };
  await redis([["SET", "stk:themes", JSON.stringify(out)]]);
  return out;
}
