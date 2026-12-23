// 모의투자: 참가자마다 개인 링크(?p=id&k=열쇠)로 자기 포트폴리오를 고쳐요. 이현님(관리 키)은 전체를 보고 사람·금액을 정해요.
import { priceNow } from "./_krnow.js";
import { randomBytes } from "node:crypto";
import { redis } from "./_redis.js";
import { MASTERS, BOT_START, BOT_CAP, masterPaper, LAO_V, laoDesc } from "./_stock.js";

const J = (s) => { try { return JSON.parse(s); } catch { return null; } };
const tok = () => randomBytes(12).toString("base64url");
const day = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(String(s || "")) ? String(s) : "");
const str = (v, n) => String(v ?? "").slice(0, n);
async function ids() { const [l] = await redis([["GET", "stk:paper:list"]]); return J(l) || []; }
async function get(id) { if (!/^[A-Za-z0-9_-]{4,24}$/.test(id)) return null; const [v] = await redis([["GET", "stk:paper:" + id]]); return J(v); }
const put = (p) => redis([["SET", "stk:paper:" + p.id, JSON.stringify(p)]]);
const SEEK = ["rank", "line", "hold", "trades", "etf", "anon"];
const cleanSee = (o) => Object.fromEntries(SEEK.map((k) => [k, !!o?.[k]]));
const num = (v, lo, hi) => Math.min(hi, Math.max(lo, +v || 0));
const cleanRule = (o) => ({ kr: o?.kr !== false, us: o?.us !== false, res: o?.res !== false, sell: o?.sell !== false, maxPct: num(o?.maxPct, 0, 100), perDay: Math.round(num(o?.perDay, 0, 100)), fee: num(o?.fee, 0, 5), minCash: num(o?.minCash, 0, 100), ...Object.fromEntries(["fkb", "fks", "fub", "fus"].filter((k) => o?.[k] != null && o[k] !== "").map((k) => [k, num(o[k], 0, 5)])) });
const pub = (p, admin) => { const { tok: t, ...r } = p; return admin ? { ...r, tok: t } : r; };
function cleanTrades(a) {
  return (Array.isArray(a) ? a : []).slice(0, 400).map((t) => ({
    id: str(t.id || Date.now().toString(36), 20), d: day(t.d), sym: str(t.sym, 20).trim(), n: str(t.n, 60), m: t.m === "us" ? "us" : "kr",
    side: t.side === "sell" ? "sell" : "buy", amt: Math.max(0, +t.amt || 0), qty: Math.max(0, +t.qty || 0), all: !!t.all,
    at: str(t.at, 30), ...(+t.sl > 0 && +t.sh > 0 && day(t.pd) ? { sl: +t.sl, sh: +t.sh, pd: day(t.pd) } : {}), ...(+t.px > 0 ? { px: +t.px, src: str(t.src, 10), ...(+t.fx > 0 ? { fx: +t.fx } : {}), ...(day(t.pd) ? { pd: day(t.pd) } : {}) } : {}), ...(t.cond && +t.cond.p > 0 ? { cond: { op: t.cond.op === "ge" ? "ge" : "le", p: +t.cond.p } } : {}),
  })).filter((t) => t.d && t.sym);
}

// 장중 바로 주문(국장·미장) = 누른 순간 현재가를 서버가 받아 적어 둠 (키움 → 네이버 → 야후). 못 받으면 그날 시가로 계산돼요.
// 미국은 미국 장이 열려 있을 때만 (야후 실시간) + 그 순간 원/달러 환율도 같이 적음
async function stampLive(add) {
  return Promise.all(add.map(async (t) => {
    const g = await priceNow(t.sym).catch(() => null); if (!g?.p || !g.open) return t;
    // 예약: 걸 때 이미 그 가격에 닿아 있으면 지금 가격으로 바로 체결, 아니면 오늘 지금까지의 저가·고가를 적어 둠 (그 뒤에 새로 닿았는지 판단)
    if (t.cond) { const met = t.cond.op === "le" ? g.p <= t.cond.p : g.p >= t.cond.p; if (!met) return { ...t, pd: g.d, sl: g.l || g.p, sh: g.h || g.p }; }
    if (t.m !== "us") return { ...t, px: g.p, src: g.src, pd: g.d };
    const fx = await priceNow("KRW=X").catch(() => null);
    return fx?.p ? { ...t, px: g.p, src: g.src, pd: g.d, fx: fx.p } : t;
  }));
}
// 개인 열쇠 확인 (x-paper-id + x-paper-key)
export async function paperWho(req) {
  const id = String(req.headers["x-paper-id"] || ""), k = String(req.headers["x-paper-key"] || "");
  if (!id || !k) return null; const p = await get(id); return p && p.tok === k ? p : null;
}

// 대가들도 참가자: id m-<대가>, 10억, 2026-12-22 시작. 거래는 규칙 엔진이 확정 종가로 만든 것으로 30분마다 다시 맞춰요.
// 설정(see·rule)은 사람들과 똑같이(첫 사람 것 복사), 우리 ETF에 「대가들」 조합도 자동으로.
async function syncBots(force) {
  const [l, e, last] = await redis([["GET", "stk:paper:list"], ["GET", "stk:paper:etfs"], ["GET", "stk:pbots:sync"]]);
  if (!force && last && Date.now() - +last < 30 * 60e3) return;
  await redis([["SET", "stk:pbots:sync", String(Date.now())]]);
  const B = await masterPaper(force).catch(() => null); if (!B?.list) return;
  // 봇 목록: 대가 8명 + 라오어 무한매수법 6명 (V2.2·V3.0·V4.0 × TQQQ·SOXL)
  const VN = { v22: "V2.2", v30: "V3.0", v40: "V4.0" };
  const BOTS = [...MASTERS.map((m) => ({ id: "m-" + m.id, k: m.id, name: m.name, g: "masters", sty: ["🎓 대가", m.style], desc: `${m.style}\n${m.rule}` })), ...["TQQQ", "SOXL"].flatMap((x) => LAO_V.map((v) => ({ id: `l-${v}-${x.toLowerCase()}`, k: `lao-${v}-${x}`, name: `라오어 ${VN[v]} ${x}`, g: "etc", sty: ["♾️ 무한매수", { v22: `40분할·고정 매수금 · 별 10−T/2 · +${x === "SOXL" ? 12 : 10}% 익절 · 다 쓰면 쿼터손절`, v30: `20분할·반복리 · 별 ${x === "SOXL" ? 20 : 15}(1−T/10) · +${x === "SOXL" ? 20 : 15}% 익절 · 다 쓰면 쿼터매도`, v40: `20분할·남은 돈÷(20−T) · 별 ${x === "SOXL" ? 20 : 15}(1−T/10) · +${x === "SOXL" ? 20 : 15}% 익절 · 다 쓰면 리버스모드` }[v]], desc: `라오어 무한매수법 ${VN[v]} · ${x} · 10억(달러로 바꿔서) · 매일 확정 종가로 계산\n${laoDesc(v, x)}` })))];
  const L = J(l) || [], E = J(e) || [], bids = BOTS.map((b) => b.id);
  const hum = L.find((i) => !/^[ml]-/.test(i)), H = hum ? await get(hum) : null;
  const cur = await redis(bids.map((i) => ["GET", "stk:paper:" + i]));
  const P = BOTS.map((M, i) => {
    const p = J(cur[i]) || { id: bids[i], name: M.name, cash: BOT_CAP, start: BOT_START, tok: tok(), sex: "m", at: Date.now(), ...(H?.see ? { see: H.see } : {}), ...(H?.rule ? { rule: H.rule } : {}) };
    const T = B.list[M.k] || []; p.bot = M.k; p.desc = M.desc; p.sty = M.sty; p.cash = BOT_CAP; p.start = BOT_START;
    p.trades = T.map(({ why, ...t }) => t); p.notes = Object.fromEntries(T.map((t) => [t.id, { t: "🤖 " + t.why, at: Date.now() }])); p.up = Date.now();
    return p;
  });
  const nl = [...L, ...bids.filter((i) => !L.includes(i))]; let ne = E;
  for (const [gid, gname] of [["masters", "대가들"], ["etc", "기타"]]) { const ids = BOTS.filter((b) => b.g === gid).map((b) => b.id); ne = ne.some((x) => x.id === gid) ? ne.map((x) => (x.id === gid ? { ...x, ids } : x)) : [...ne, { id: gid, name: gname, ids }]; }
  await redis([...P.map((p) => ["SET", "stk:paper:" + p.id, JSON.stringify(p)]), ["SET", "stk:paper:list", JSON.stringify(nl)], ["SET", "stk:paper:etfs", JSON.stringify(ne)]]);
}

export async function paperHandler(req, res, admin) {
  const me = admin ? null : await paperWho(req);
  if (!admin && !me) return res.status(401).json({ error: "auth" });
  if (req.method === "GET") {
    await syncBots(admin && req.query?.bots === "1").catch(() => {});
    if (admin) { const L = await ids(), vs = L.length ? await redis(L.map((i) => ["GET", "stk:paper:" + i])) : []; const [e] = await redis([["GET", "stk:paper:etfs"]]); return res.json({ admin: true, list: vs.map(J).filter(Boolean).map((p) => pub(p, true)), etfs: J(e) || [] }); }
    // 사람마다 이현님이 정한 만큼만: rank 순위표 · hold 남의 보유 종목 · etf 우리 ETF 조합
    const see = me.see || {}, out = [pub(me, false)]; let etfs = [];
    if (see.rank || see.hold || see.etf) { const L = (await ids()).filter((i) => i !== me.id), vs = L.length ? await redis(L.map((i) => ["GET", "stk:paper:" + i])) : []; out.push(...vs.map(J).filter(Boolean).map((p) => pub(p, false))); }
    if (see.etf) { const [e] = await redis([["GET", "stk:paper:etfs"]]); etfs = J(e) || []; }
    return res.json({ admin: false, see, list: out.map((p, i) => (i ? { ...p, name: see.anon ? `참가자 ${i}` : p.name, memo: undefined, notes: p.bot ? p.notes : undefined, see: undefined } : p)), etfs });
  }
  const b = req.body || {}, act = b.act;
  if (act === "etfs") { // 참가자 조합 = 우리만의 ETF (똑같은 비중), 여러 개
    if (!admin) return res.status(403).json({ error: "admin" });
    const E = (Array.isArray(b.etfs) ? b.etfs : []).slice(0, 50).map((x) => ({ id: str(x.id || tok().slice(0, 8), 20), name: str(x.name, 40).trim() || "우리 ETF", ids: (Array.isArray(x.ids) ? x.ids : []).map((i) => str(i, 24)).slice(0, 100) }));
    await redis([["SET", "stk:paper:etfs", JSON.stringify(E)]]); return res.json({ etfs: E });
  }
  if (act === "new") {
    if (!admin) return res.status(403).json({ error: "admin" });
    const p = { id: tok().slice(0, 10), name: str(b.name, 40).trim() || "이름 없음", cash: Math.max(0, Math.round(+b.cash || 0)) || 10000000, start: day(b.start) || new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10), tok: tok(), trades: [], at: Date.now() };
    await put(p); await redis([["SET", "stk:paper:list", JSON.stringify([...(await ids()), p.id])]]); return res.json({ p: pub(p, true) });
  }
  if (act === "setall") {
    if (!admin) return res.status(403).json({ error: "admin" });
    const L = await ids(), vs = L.length ? await redis(L.map((i) => ["GET", "stk:paper:" + i])) : [];
    // ids = 고른 사람만 (없으면 모두) · seeP/ruleP = 바꾼 항목만 덮어쓰기
    const only = Array.isArray(b.ids) ? new Set(b.ids.map(String)) : null;
    const P = vs.map(J).filter(Boolean).filter((x) => !only || only.has(x.id)).map((x) => ({ ...x, ...(b.see ? { see: cleanSee(b.see) } : {}), ...(b.rule ? { rule: cleanRule(b.rule) } : {}), ...(b.seeP ? { see: cleanSee({ ...(x.see || {}), ...b.seeP }) } : {}), ...(b.ruleP ? { rule: cleanRule({ ...(x.rule || {}), ...b.ruleP }) } : {}), up: Date.now() }));
    if (P.length) await redis(P.map((x) => ["SET", "stk:paper:" + x.id, JSON.stringify(x)]));
    return res.json({ n: P.length });
  }
  const p = admin ? await get(String(b.id || "")) : me; if (!p || (!admin && b.id && b.id !== me.id)) return res.status(404).json({ error: "none" });
  if (act === "del") { if (!admin) return res.status(403).json({ error: "admin" }); await redis([["DEL", "stk:paper:" + p.id], ["SET", "stk:paper:list", JSON.stringify((await ids()).filter((i) => i !== p.id))]]); return res.json({ ok: true }); }
  if (act === "tok") { if (!admin) return res.status(403).json({ error: "admin" }); p.tok = tok(); await put(p); return res.json({ p: pub(p, true) }); }
  if (act === "set") {
    if (admin) { if (b.name != null) p.name = str(b.name, 40).trim() || p.name; if (b.cash != null && +b.cash > 0) p.cash = Math.round(+b.cash); }
    if (admin && b.see && typeof b.see === "object") p.see = cleanSee(b.see);
    if (admin && b.rule && typeof b.rule === "object") p.rule = cleanRule(b.rule);
    if (admin && (b.sex === "m" || b.sex === "f")) p.sex = b.sex;
    if (admin && b.start != null && day(b.start)) p.start = day(b.start);
    if (b.trades && admin) { const oldIds = new Set((p.trades || []).map((t) => t.id)), all = cleanTrades(b.trades), now = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 16).replace("T", " "); const fresh = await stampLive(all.filter((t) => !oldIds.has(t.id) && !t.px && (t.at || "") >= now.slice(0, 15))); const F = new Map(fresh.map((t) => [t.id, t])); p.trades = all.map((t) => F.get(t.id) || t); }
    else if (b.trades) {
      // 참가자는 실시간만: 이미 한 거래는 못 고치고(서버 기록 그대로), 예약만 취소할 수 있고, 새 주문은 오늘 날짜·지금 시각으로만 들어가요.
      const now = new Date(Date.now() + 9 * 36e5).toISOString(), td = now.slice(0, 10), at = now.slice(0, 16).replace("T", " ");
      const old = p.trades || [], oldIds = new Set(old.map((t) => t.id)), keepIds = new Set(cleanTrades(b.trades).map((t) => t.id));
      const kept = old.filter((t) => keepIds.has(t.id) || !t.cond);
      const R = cleanRule(p.rule), nToday = old.filter((t) => (t.at || "").startsWith(td)).length;
      let add = cleanTrades(b.trades).filter((t) => !oldIds.has(t.id)).slice(0, 5).map(({ px, src, ...t }) => ({ ...t, d: td, at }));
      add = await stampLive(add);
      const bad = add.find((t) => (t.m === "kr" && !R.kr) || (t.m === "us" && !R.us) || (t.cond && !R.res) || (t.side === "sell" && !R.sell));
      if (bad) return res.status(403).json({ error: "rule", msg: "이 주문은 설정에서 막혀 있어요" });
      if (R.perDay && nToday + add.length > R.perDay) return res.status(403).json({ error: "rule", msg: `하루 주문은 ${R.perDay}번까지예요` });
      p.trades = cleanTrades([...kept, ...add]);
    }
    if (Array.isArray(b.watch)) p.watch = b.watch.slice(0, 20).map((f) => ({ f: str(f?.f, 30).trim() || "관심종목", items: (Array.isArray(f?.items) ? f.items : []).slice(0, 100).map((x) => ({ s: str(x?.s, 20).trim(), n: str(x?.n, 60), m: x?.m === "us" ? "us" : "kr" })).filter((x) => x.s) }));
    if (b.memo != null) p.memo = str(b.memo, 300);
    // 복기·메모: 거래마다 왜 사고 팔았는지 (거래 기록과 따로 보관, 참가자도 자기 것은 언제든 고침)
    if (b.note && typeof b.note === "object") { const tid = str(b.note.id, 20), t = str(b.note.t, 1000).trim(); p.notes = p.notes && typeof p.notes === "object" ? p.notes : {}; if (tid) { if (t) p.notes[tid] = { t, at: Date.now() }; else delete p.notes[tid]; } const ks = Object.keys(p.notes); if (ks.length > 500) for (const k of ks.slice(0, ks.length - 500)) delete p.notes[k]; }
    p.up = Date.now(); await put(p); return res.json({ p: pub(p, admin) });
  }
  return res.status(400).json({ error: "act" });
}
