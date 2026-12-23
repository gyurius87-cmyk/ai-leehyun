import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
// 시장·뉴스 묶음 (Vercel 무료 요금제 함수 12개 제한 때문에 한 파일에서 나눔)
// /api/market?ainews=1 → AI 백과사전 'AI 새 소식' (예전 /api/ai-news)
// /api/market?op=... → 주식 프로그램 (이현님 전용, x-admin-key)
// 주식의 AI는 API 키를 쓰지 않아요: _ai.js 의 접수함 → 이현님 구독 Claude 예약 작업이 처리
import ainews from "./_ainews.js";
import { stockHandler } from "./_stock.js";
import { hasRedis, redis } from "./_redis.js";
import { paperHandler, paperWho } from "./_paper.js";
import { aiRun, newRid, aiMissed, isQueued, aiReq, aiSaveRes, aiList, aiPut, aiStat, aiReady, capRes } from "./_ai.js";

// 요청 하나를 접수함 방식으로 실행: AI 답이 아직 없으면 202 {queued, rid}
async function runStock(rid, req, admin) {
  const cap = capRes(); let missed = 0, err = null;
  await aiRun(rid, { method: req.method, query: req.query || {}, body: req.body || null }, async () => {
    try { await stockHandler(req, cap, admin); } catch (e) { if (!isQueued(e)) err = e; }
    missed = aiMissed();
  });
  if (err) throw err;
  return { cap, missed };
}

export default async function handler(req, res) {
  if (req.query?.ainews) return ainews(req, res);
  if (!hasRedis()) return res.status(503).json({ error: "no_redis" });
  if (req.query?.og === "paper") return paperOg(req, res);
  const admin = !!process.env.ADMIN_KEY && req.headers["x-admin-key"] === process.env.ADMIN_KEY;
  const op = req.query?.op || req.body?.op;
  // 접수함 처리 전용 열쇠 (이현님 승인 2026-11-14): aiq·aiput·aireplay 만. 코드에는 해시만 둬요.
  const wk = req.headers["x-ai-worker"], worker = !!wk && createHash("sha256").update(String(wk)).digest("hex") === "c7faa263525dcf70e2f16c133926407f6e918d188c926e54acd1053e7d62e816";
  if (op && op.startsWith("ai") && op !== "aistat" && !admin && !(worker && ["aiq", "aiput", "aireplay"].includes(op))) return res.status(401).json({ error: "auth" });
  res.setHeader("Cache-Control", "no-store");
  // ── 접수함 (예약 작업·화면용)
  if (op === "aistat") { if (!admin) return res.status(401).json({ error: "auth" }); return res.json(await aiStat(String(req.query.rid || ""))); }
  if (op === "aiq") { await redis([["SET", "stk:ai:seen", String(Date.now())]]); const r = await aiReady(); return res.json({ ...r, list: await aiList(+req.query.n || 20) }); }
  if (op === "aiput") return res.json(await aiPut(req.body?.items || (req.body?.key ? [req.body] : [])));
  if (op === "aireplay") {
    const rid = String(req.body?.rid || req.query.rid || ""); const r0 = await aiReq(rid);
    if (!r0) { await aiSaveRes(rid, 410, { error: "gone" }); return res.json({ rid, gone: true }); }
    const fake = { method: r0.method, query: r0.query || {}, body: r0.body, headers: {} };
    const { cap, missed } = await runStock(rid, fake, true).catch((e) => ({ cap: { code: 502, body: { error: String(e?.message || e).slice(0, 120) } }, missed: 0 }));
    if (missed) return res.json({ rid, queued: missed });
    await aiSaveRes(rid, cap.code, cap.body); return res.json({ rid, done: true, status: cap.code });
  }
  // 월례회 공유 링크 (?k=): 보기 전용 — 월례회 자료와 그 안의 3개월 차트만
  let viaShare = false; const sk = String(req.headers["x-share-key"] || "");
  if (!admin && sk && req.method === "GET" && (op === "mon" || op === "monmac" || op === "hello" || (op === "chart" && ["1mo", "3mo", "6mo", "1y", "2y", "5y", "10y", "max"].includes(String(req.query.r || ""))))) { const [cur] = await redis([["GET", "stk:monshare"]]); viaShare = !!cur && cur === sk; }
  // 모의투자 (2026-12-08): 참가자 개인 링크 열쇠로 자기 포트폴리오 + 차트·종목 검색만
  if (op === "paper") return paperHandler(req, res, admin);
  if (!admin && !viaShare && req.method === "GET" && (op === "find" || op === "now" || (op === "chart" && (req.query.r === "max" || ["1m", "5m", "15m", "30m", "60m"].includes(String(req.query.i || ""))))) && (await paperWho(req))) viaShare = true;
  // 제로 열쇠 읽기 확장 (이현님 승인 2026-11-17): 스터디 글·13F 읽기 + 13F 새 공시 받기만. 쓰기·삭제는 안 돼요
  const viaWorker = !admin && worker && ((req.method === "GET" && ["blog", "f13", "f13fund", "f13stock", "f13find", "famnow"].includes(op)) || (req.method === "POST" && ["f13refresh", "f13build", "monmake"].includes(op)) || (req.method === "GET" && op === "mon"));
  const rid = newRid();
  const { cap, missed } = await runStock(rid, req, admin || viaShare || viaWorker).catch((e) => { console.error(e); return { cap: { code: 502, body: { error: "fail" }, headers: {}, sent: true }, missed: 0 }; });
  // AI 답을 기다려야 끝나는 요청이면 접수 번호를 돌려줘요 (화면이 op=aistat 으로 기다림)
  if (missed && (cap.code >= 300 || !cap.sent)) return res.status(202).json({ queued: true, rid, n: missed });
  for (const [k, v] of Object.entries(cap.headers || {})) res.setHeader(k, v);
  if (missed) res.setHeader("x-ai-queued", rid);
  if (Buffer.isBuffer(cap.body)) return res.status(cap.code).send(cap.body);
  return res.status(cap.code).json(cap.body ?? {});
}

// 모의투자 개인 링크 미리보기(카톡·문자): /pp/<id>/<k> → 그 사람 이름·그림이 담긴 카드 → 모의투자 화면으로 이동
async function paperOg(req, res) {
  const id = /^[A-Za-z0-9_-]{4,24}$/.test(req.query.p || "") ? req.query.p : "", k = String(req.query.k || "").slice(0, 40);
  let p = null; try { p = id ? JSON.parse((await redis([["GET", "stk:paper:" + id]]))[0] || "null") : null; } catch {}
  if (!p || p.bot || !k || p.tok !== k) p = null;
  const e = (x) => String(x || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const host = "https://" + (req.headers["x-forwarded-host"] || req.headers.host || "ai-leehyun.vercel.app");
  const to = p ? `/programs/stock/paper/?p=${encodeURIComponent(id)}&k=${encodeURIComponent(k)}` : "/programs/stock/paper/";
  const has = p && existsSync(join(process.cwd(), "public/programs/stock/paper/og", id + ".jpg"));
  const img = `${host}/programs/stock/paper/og/${has ? id : "og"}.jpg`;
  const title = p ? `${p.name}님의 모의투자` : "모의투자", desc = "가상의 돈으로 진짜 주가를 따라 투자해요";
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=300");
  return res.send(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e(title)}</title><meta name="description" content="${e(desc)}"><link rel="icon" href="/programs/stock/icons/bull.svg" type="image/svg+xml">
<meta property="og:type" content="website"><meta property="og:site_name" content="모의투자"><meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(desc)}">
<meta property="og:image" content="${img}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:url" content="${host}/pp/${e(id)}/${e(k)}">
<meta name="twitter:card" content="summary_large_image"><meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0;url=${e(to)}"></head><body><script>location.replace(${JSON.stringify(to).replace(/</g, "\\u003c")})</script><a href="${e(to)}">${e(title)}</a></body></html>`);
}
