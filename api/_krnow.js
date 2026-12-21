// 국장 현재가 (토큰 0): 키움 → 네이버 실시간 → 야후 1분봉 순서. 5초 캐시.
// 키움 프록시가 안 되면 5분 동안은 키움을 건너뛰어서 느려지지 않게 해요.
import { redis } from "./_redis.js";
import { kwPrice } from "./_kiwoom.js";

const J = (s) => { try { return JSON.parse(s); } catch { return null; } };
const kst = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 19).replace("T", " ");
const UA = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36" };
const n = (v) => Number(String(v ?? "").replace(/[^\d.]/g, "")) || 0;

async function naver(code) {
  const r = await fetch(`https://polling.finance.naver.com/api/realtime/domestic/stock/${code}`, { headers: UA, signal: AbortSignal.timeout(4000) });
  if (!r.ok) throw new Error("naver " + r.status);
  const d = (await r.json())?.datas?.[0]; const p = n(d?.closePrice); if (!p) throw new Error("naver empty");
  return { p, o: n(d.openPrice), h: n(d.highPrice), l: n(d.lowPrice), st: d.marketStatus || "", t: String(d.localTradedAt || "").slice(0, 19).replace("T", " ") };
}
// 야후: 미국은 실시간. 장 시간(currentTradingPeriod.regular)으로 열려 있는지, 그 거래소 날짜(d)도 같이
async function yahoo(sym) {
  const alt = /\.KS$/.test(sym) ? sym.replace(".KS", ".KQ") : /\.KQ$/.test(sym) ? sym.replace(".KQ", ".KS") : null;
  for (const s of [sym, alt].filter(Boolean)) {
    for (const host of ["query1", "query2"]) {
      const r = await fetch(`https://${host}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?range=1d&interval=1m`, { headers: UA, signal: AbortSignal.timeout(4000) }).catch(() => null);
      const x = r?.ok ? (await r.json().catch(() => null))?.chart?.result?.[0] : null, m = x?.meta;
      if (!m?.regularMarketPrice) continue;
      const now = Date.now() / 1000, g = m.currentTradingPeriod?.regular, q = x.indicators?.quote?.[0] || {};
      const o = (q.open || []).find((v) => v != null), off = m.gmtoffset || 0;
      return { p: m.regularMarketPrice, o: o || 0, h: m.regularMarketDayHigh || 0, l: m.regularMarketDayLow || 0, open: !!g && now >= g.start && now < g.end, d: new Date((m.regularMarketTime + off) * 1000).toISOString().slice(0, 10), t: new Date((m.regularMarketTime + 9 * 3600) * 1000).toISOString().slice(0, 19).replace("T", " ") };
    }
  }
  throw new Error("yahoo empty");
}

// 아무 종목 현재가: 국장 = 키움→네이버→야후, 그 밖(미국·환율·지수) = 야후
export async function priceNow(sym) {
  if (/^\d{6}\.(KS|KQ)$/.test(sym)) { const g = await krNow(sym); return g && !g.err ? { ...g, open: krOpen(), d: kst().slice(0, 10) } : g; }
  if (!/^[\^A-Z0-9.=\-]{1,20}$/i.test(sym)) return null;
  const ck = "stk:now:" + sym, [c] = await redis([["GET", ck]]); const hit = J(c); if (hit) return hit;
  let out; try { out = { sym, ...(await yahoo(sym)), src: "야후", at: kst() }; } catch (e) { return { err: String(e?.message || e).slice(0, 80) }; }
  await redis([["SET", ck, JSON.stringify(out)], ["EXPIRE", ck, 5]]);
  return out;
}
export async function krNow(sym) {
  if (!/^\d{6}\.(KS|KQ)$/.test(sym)) return null;
  const ck = "stk:now:" + sym, [c, down] = await redis([["GET", ck], ["GET", "stk:kwdown"]]); const hit = J(c); if (hit) return hit;
  let out = null, why = [];
  if (!down) { try { const k = await kwPrice(sym); if (k) out = { ...k, src: "키움", t: kst() }; } catch (e) { why.push("kw:" + String(e?.cause?.code || e?.message || e).slice(0, 60)); await redis([["SET", "stk:kwdown", "1"], ["EXPIRE", "stk:kwdown", 300]]); } }
  if (!out) try { out = { ...(await naver(sym.slice(0, 6))), src: "네이버" }; } catch (e) { why.push(String(e?.message || e).slice(0, 60)); }
  if (!out) try { out = { ...(await yahoo(sym)), src: "야후" }; } catch (e) { why.push(String(e?.message || e).slice(0, 60)); }
  if (!out) return { err: why.join(" / ") };
  out = { sym, ...out, at: kst() };
  await redis([["SET", ck, JSON.stringify(out)], ["EXPIRE", ck, 5]]);
  return out;
}
// 지금이 국장 정규장(평일 09:00~15:30, KST)인가
export function krOpen(d = new Date()) { const k = new Date(d.getTime() + 9 * 36e5), w = k.getUTCDay(), hm = k.toISOString().slice(11, 16); return w > 0 && w < 6 && hm >= "09:00" && hm < "15:30"; }
