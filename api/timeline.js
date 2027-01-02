// 공부한 것 고치기. 사이트의 data/timeline.json 위에 덮어쓰는 수정본을 Redis(tl:edits)에 둠.
// 보기는 누구나(고친 내용이 모두에게 보여야 하니까), 고치기는 ADMIN_KEY(Vercel 환경변수)를 아는 이현님만.
import { redis, hasRedis } from "./_redis.js";

const H = "tl:edits";
const CATS = ["사이트", "프로그램", "자동화", "브랜드", "공부노트", "사업", "재테크모임"];
const clip = (s, n) => String(s ?? "").trim().slice(0, n);
const item = (b) => {
  const o = { text: clip(b.text, 400), cat: CATS.includes(b.cat) ? b.cat : "사이트", time: /^\d{2}:\d{2}$/.test(b.time) ? b.time : "" };
  const link = clip(b.link, 300);
  if (link && /^(\/|https:\/\/)/.test(link)) o.link = link;
  return o;
};

export default async function handler(req, res) {
  if (!hasRedis()) return res.status(503).json({ error: "no_redis" });
  if (req.method === "GET" && req.query && req.query.og === "meet") {
    // 일정 공유 링크 미리보기(카톡·문자): /m/<id>/<k> → 제목·날짜가 담긴 카드 → 투표 화면으로 이동
    const id = /^[a-f0-9]{10}$/.test(req.query.m || "") ? req.query.m : "", k = String(req.query.k || "").slice(0, 40);
    let p = null; try { p = id ? JSON.parse((await redis([["HGET", "meet:p", id]]))[0] || "null") : null; } catch {}
    if (p && p.k !== k) p = null;
    const e = (x) => String(x || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
    const host = "https://" + (req.headers["x-forwarded-host"] || req.headers.host || "ai-leehyun.vercel.app");
    const to = p ? `/programs/meet/?m=${id}&k=${encodeURIComponent(k)}` : "/programs/meet/";
    const wd = "일월화수목금토";
    const dl = p && /^\d{4}-\d{2}-\d{2}$/.test(p.date || "") ? `${+p.date.slice(5, 7)}월 ${+p.date.slice(8)}일 (${wd[new Date(p.date + "T00:00:00Z").getUTCDay()]})` : "";
    const title = p ? (p.title || "일정") : "일정 공유";
    const desc = p ? [dl, p.memo, "언제·어디서 만날지 투표해 주세요"].filter(Boolean).join(" · ") : "언제·어디서 만날지 투표해 주세요";
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=60");
    return res.send(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e(title)}</title><meta name="description" content="${e(desc)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="일정 공유"><meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(desc)}">
<meta property="og:image" content="${host}/programs/meet/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:url" content="${host}/m/${id}/${e(k)}">
<meta name="twitter:card" content="summary_large_image"><meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0;url=${e(to)}"></head><body><script>location.replace(${JSON.stringify(to).replace(/</g, "\\u003c")})</script><a href="${e(to)}">${e(title)}</a></body></html>`);
  }
  if (req.method === "GET" && req.query && req.query.mimg) {
    // 일정 공유 참고 이미지: 공유 주소의 k를 아는 사람만
    const id = /^[a-f0-9]{10}$/.test(req.query.m || "") ? req.query.m : "", i = /^[a-z0-9]{6,16}$/.test(req.query.i || "") ? req.query.i : "";
    const [pv, iv] = id && i ? await redis([["HGET", "meet:p", id], ["GET", `meet:img:${id}:${i}`]]) : [];
    let p = null; try { p = JSON.parse(pv || "null"); } catch {}
    const m = p && p.k === String(req.query.k || "") && /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(iv || "");
    if (!m) return res.status(404).end();
    res.setHeader("Content-Type", m[1]); res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    return res.send(Buffer.from(m[2], "base64"));
  }
  if (req.method === "GET") {
    const flat = (await redis([["HGETALL", H]]))[0] || [];
    const edits = {};
    for (let i = 0; i < flat.length; i += 2) { try { edits[flat[i]] = JSON.parse(flat[i + 1]); } catch {} }
    res.setHeader("Cache-Control", "no-store");
    return res.json({ edits });
  }
  const admin = process.env.ADMIN_KEY && req.headers["x-admin-key"] === process.env.ADMIN_KEY;
  let b = req.body || {};
  if (typeof b === "string") { try { b = JSON.parse(b); } catch { b = {}; } }
  // 예규크로스(커플 공유 프로그램): 이현님(관리자 키) 또는 공유 열쇠(k)를 아는 사람만. 글은 항목마다 yg:h 의 "칸:id" 로.
  if (b.op === "yg") {
    res.setHeader("Cache-Control", "no-store");
    let key = (await redis([["GET", "yg:k"]]))[0];
    if (admin && (!key || b.act === "newkey")) { key = globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 20); await redis([["SET", "yg:k", key]]); }
    if (!admin && !(key && String(b.k || "") === key)) return res.status(403).json({ error: "key" });
    const F = ["set", "bucket", "note", "date", "qa", "mood", "trip", "food", "work", "yt", "place"];
    if (b.act === "item" && F.includes(b.f) && /^[A-Za-z0-9_-]{1,40}$/.test(b.id || "")) {
      const fk = b.f + ":" + b.id;
      if (b.v == null) { await redis([["HDEL", "yg:h", fk]]); return res.json({ ok: true }); }
      const v = JSON.stringify(b.v); if (v.length > 200000) return res.status(413).json({ error: "big" });
      await redis([["HSET", "yg:h", fk, v]]);
      return res.json({ ok: true });
    }
    // 캘린더: 노션이 원본. 사이트에서 고친 건 yg:calq 에 쌓아 두고 화면엔 바로 반영, 매시 루틴이 노션에 쓰고 done 으로 지워요.
    const applyQ = (items, q) => { for (const o of q) { const i = items.findIndex((x) => x.id === o.id); if (o.op === "del") { if (i >= 0) items.splice(i, 1); } else if (i >= 0) items[i] = { ...items[i], ...o.f, pend: 1 }; else if (o.op === "add") items.push({ id: o.id, ...o.f, pend: 1 }); } return items; };
    const getCQ = async () => { const [c, q] = await redis([["GET", "yg:cal"], ["GET", "yg:calq"]]); let C = null, Q = []; try { C = JSON.parse(c || "null"); } catch {} try { Q = JSON.parse(q || "[]") || []; } catch {} return [C || { at: 0, items: [] }, Q]; };
    if (b.act === "cal" && admin && Array.isArray(b.items)) {
      const [, Q0] = await getCQ(); const done = Array.isArray(b.done) ? b.done : []; const Q = Q0.filter((o) => !done.includes(o.q));
      await redis([["SET", "yg:cal", JSON.stringify({ at: Date.now(), items: applyQ(b.items.slice(0, 3000), Q) })], ["SET", "yg:calq", JSON.stringify(Q)], ["DEL", "yg:syncreq"]]); return res.json({ ok: true, left: Q.length });
    }
    if (b.act === "cq" && b.o && typeof b.o === "object") {
      const o = b.o, s = (v, n) => String(v == null ? "" : v).slice(0, n), dt = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || "") ? v : "");
      if (!["add", "upd", "del"].includes(o.op)) return res.status(400).json({ error: "op" });
      const id = o.op === "add" ? "n" + globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 15) : s(o.id, 40);
      if (!/^[A-Za-z0-9-]{4,40}$/.test(id)) return res.status(400).json({ error: "id" });
      let fl = null;
      if (o.op !== "del") { const f = o.f || {}; fl = { t: s(f.t, 200).trim(), d: dt(f.d), e: dt(f.e), time: ["오전", "오후", "저녁"].includes(f.time) ? f.time : "", who: ["예&규", "현규", "성예"].includes(f.who) ? f.who : "", place: (Array.isArray(f.place) ? f.place : []).map((x) => s(x, 30).trim()).filter(Boolean).slice(0, 10) }; if (!fl.t || !fl.d) return res.status(400).json({ error: "need" }); if (fl.e && fl.e < fl.d) fl.e = ""; if (fl.e === fl.d) fl.e = ""; }
      const [C, Q] = await getCQ(); const qid = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const pa = Q.find((x) => x.id === id && x.op === "add"), pu = Q.find((x) => x.id === id && x.op === "upd");
      if (o.op === "upd" && pa) pa.f = fl; else if (o.op === "upd" && pu) pu.f = fl;
      else if (o.op === "del" && pa) Q.splice(Q.indexOf(pa), 1);
      else { if (o.op === "del" && pu) Q.splice(Q.indexOf(pu), 1); Q.push({ q: qid, op: o.op, id, ...(fl ? { f: fl } : {}), at: Date.now() }); }
      C.items = applyQ(C.items || [], [{ op: o.op, id, f: fl }]);
      await redis([["SET", "yg:cal", JSON.stringify(C)], ["SET", "yg:calq", JSON.stringify(Q.slice(-500))]]); return res.json({ ok: true, id, cal: C, qn: Q.length });
    }
    // 예규크로스 일 탭 프로젝트 (프로젝트·워크플로우·할 일): yg:p:data, 바로 전 것 yg:p:prev
    if (b.act === "pload") { const v = (await redis([["GET", "yg:p:data"]]))[0]; let data = null; try { data = v ? JSON.parse(v) : null; } catch {} return res.json({ data }); }
    if (b.act === "psave" && b.data && typeof b.data === "object") {
      const s = JSON.stringify(b.data); if (s.length > 900000) return res.status(413).json({ error: "big" });
      await redis([["SET", "yg:p:prev", (await redis([["GET", "yg:p:data"]]))[0] || ""], ["SET", "yg:p:data", s]]); return res.json({ ok: true, at: Date.now() });
    }
    // 예규크로스 안 100년 계획 루틴 복사본: 이현님 것과 따로 yg:g:data, 사진 yg:g:img:<id>
    if (b.act === "gload") { const v = (await redis([["GET", "yg:g:data"]]))[0]; let data = null; try { data = v ? JSON.parse(v) : null; } catch {} return res.json({ data }); }
    if (b.act === "gsave" && b.data && typeof b.data === "object") {
      const s = JSON.stringify(b.data); if (s.length > 900000) return res.status(413).json({ error: "big" });
      await redis([["SET", "yg:g:prev", (await redis([["GET", "yg:g:data"]]))[0] || ""], ["SET", "yg:g:data", s]]); return res.json({ ok: true, at: Date.now() });
    }
    if (b.act === "gimg") {
      const okId = (id) => typeof id === "string" && /^[a-z0-9]{4,24}$/.test(id);
      if (b.ia === "put") { if (!okId(b.id) || typeof b.data !== "string" || !b.data.startsWith("data:image/") || b.data.length > 900000) return res.status(400).json({ error: "img" }); await redis([["SET", "yg:g:img:" + b.id, b.data]]); return res.json({ ok: true }); }
      if (b.ia === "del") { if (!okId(b.id)) return res.status(400).json({ error: "id" }); await redis([["DEL", "yg:g:img:" + b.id]]); return res.json({ ok: true }); }
      const ids = (Array.isArray(b.ids) ? b.ids : []).filter(okId).slice(0, 80); if (!ids.length) return res.json({ imgs: [] });
      return res.json({ imgs: (await redis([["MGET", ...ids.map((i) => "yg:g:img:" + i)]]))[0] || [] });
    }
    if (b.act === "sync") { await redis([["SET", "yg:syncreq", String(Date.now())]]); return res.json({ ok: true }); }
    const [flat, cal, rq, cq] = await redis([["HGETALL", "yg:h"], ["GET", "yg:cal"], ["GET", "yg:syncreq"], ["GET", "yg:calq"]]);
    let CQ = []; try { CQ = JSON.parse(cq || "[]") || []; } catch {}
    const data = {}; for (const x of F) data[x] = {};
    for (let i = 0; i < (flat || []).length; i += 2) { const j = flat[i].indexOf(":"); const f = flat[i].slice(0, j); if (data[f]) { try { data[f][flat[i].slice(j + 1)] = JSON.parse(flat[i + 1]); } catch {} } }
    let c = null; try { c = JSON.parse(cal || "null"); } catch {}
    return res.json({ data, cal: c, syncReq: +rq || 0, qn: CQ.length, ...(admin ? { k: key, admin: true, calq: CQ } : {}) });
  }
  // 순일시간 체크: 켜져 있던 구간(세션) 저장. 이현님(관리자 키) 또는 이현님이 만들어 준 사람 주소(?u=)로.
  if (b.op === "work") {
    const P = "work:p";
    const TOK = /^[a-f0-9]{24}$/;
    let who = "";
    if (b.u) {
      if (!TOK.test(b.u) || !(await redis([["HEXISTS", P, b.u]]))[0]) return res.status(401).json({ error: "auth" });
      who = b.u;
    } else if (!admin) return res.status(401).json({ error: "auth" });
    else if (b.view) { if (!TOK.test(b.view)) return res.status(400).json({ error: "view" }); who = b.view; }
    const W = who ? "work:s:" + who : "work:s", M = who ? "work:meta:" + who : "work:meta";
    const id = /^[a-z0-9]{4,40}$/.test(b.id) ? b.id : "";
    const num = (v) => (Number.isFinite(+v) && +v > 0 ? Math.round(+v) : 0);
    const getP = async (u) => { try { return JSON.parse((await redis([["HGET", P, u]]))[0] || "null"); } catch { return null; } };
    // 사람 주소: 내 이름 보기·정하기
    if (b.act === "me") { if (!who) return res.json({ admin: true }); return res.json({ me: await getP(who) }); }
    if (b.act === "name" && who) {
      const o = (await getP(who)) || { created: Date.now() };
      o.name = clip(b.name, 20);
      await redis([["HSET", P, who, JSON.stringify(o)]]);
      return res.json({ ok: true, me: o });
    }
    // 이현님만: 사람 목록·추가·빼기
    if (admin && !b.u && b.act === "people") {
      const flat = (await redis([["HGETALL", P]]))[0] || [];
      const ppl = [];
      for (let i = 0; i < flat.length; i += 2) { try { ppl.push({ u: flat[i], ...JSON.parse(flat[i + 1]) }); } catch {} }
      ppl.sort((a, c) => (a.created || 0) - (c.created || 0));
      const all = ppl.length ? await redis(ppl.map((p) => ["HGETALL", "work:s:" + p.u])) : [];
      const now = Date.now(), from = num(b.from), wk = num(b.wk);
      ppl.forEach((p, j) => {
        const f = all[j] || []; let today = 0, week = 0, lastAt = 0;
        for (let i = 0; i < f.length; i += 2) {
          try {
            const o = JSON.parse(f[i + 1]); const end = (!o.stopped && now - o.last < 90000) ? now : o.last;
            lastAt = Math.max(lastAt, o.last);
            if (from) today += Math.max(0, end - Math.max(o.start, from));
            if (wk) week += Math.max(0, end - Math.max(o.start, wk));
          } catch {}
        }
        p.today = today; p.week = week; p.lastAt = lastAt; p.live = now - lastAt < 90000;
      });
      return res.json({ people: ppl });
    }
    if (admin && !b.u && b.act === "addp") {
      const { randomBytes } = await import("node:crypto");
      const u = randomBytes(12).toString("hex");
      await redis([["HSET", P, u, JSON.stringify({ name: clip(b.name, 20), created: Date.now() })]]);
      return res.json({ u });
    }
    if (admin && !b.u && b.act === "delp" && TOK.test(b.target)) {
      await redis([["HDEL", P, b.target], ["DEL", "work:s:" + b.target], ["DEL", "work:meta:" + b.target]]);
      return res.json({ ok: true });
    }
    if (b.act === "save" && id && num(b.start) && num(b.last) >= num(b.start)) {
      const o = { start: num(b.start), last: num(b.last), dev: clip(b.dev, 20) };
      if (b.stopped) o.stopped = true;
      await redis([["HSET", W, id, JSON.stringify(o)]]);
      return res.json({ ok: true });
    }
    if (b.act === "del" && id) { await redis([["HDEL", W, id]]); return res.json({ ok: true }); }
    if (b.act === "goal") {
      if (b.set && typeof b.set === "object" && !b.view) {
        const m = num(b.set.min);
        if (m > 0 && m <= 1440) await redis([["HSET", M, "goal", JSON.stringify({ min: m, at: Date.now() })]]);
        else await redis([["HDEL", M, "goal"]]);
      }
      const v = (await redis([["HGET", M, "goal"]]))[0];
      let goal = null; try { goal = v ? JSON.parse(v) : null; } catch {}
      return res.json({ goal });
    }
    if (b.act === "meta") {
      if (b.set && typeof b.set === "object") await redis([["HSET", M, "aw", JSON.stringify({ last: num(b.set.last), snooze: num(b.set.snooze) })]]);
      const v = (await redis([["HGET", M, "aw"]]))[0];
      let aw = null; try { aw = v ? JSON.parse(v) : null; } catch {}
      return res.json({ aw });
    }
    if (b.act === "list") {
      const from = num(b.from), to = num(b.to) || Infinity;
      const flat = (await redis([["HGETALL", W]]))[0] || [];
      const sessions = [];
      for (let i = 0; i < flat.length; i += 2) { try { const o = JSON.parse(flat[i + 1]); if (o.last >= from && o.start < to) sessions.push({ id: flat[i], ...o }); } catch {} }
      res.setHeader("Cache-Control", "no-store");
      return res.json({ sessions });
    }
    return res.status(400).json({ error: "work" });
  }
  // 일정 공유: 이현님이 A·B·C안을 짜고(관리자 키), 공유 주소(?m=&k=)로 들어온 사람은 보고 투표만 해요.
  if (b.op === "meet") {
    res.setHeader("Cache-Control", "no-store");
    const MP = "meet:p", ID = /^[a-f0-9]{10}$/;
    const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((x) => x.toString(16).padStart(2, "0")).join("");
    const id = ID.test(b.id) ? b.id : "";
    const getP = async () => { const v = id && (await redis([["HGET", MP, id]]))[0]; try { return v ? JSON.parse(v) : null; } catch { return null; } };
    const votesOf = async (pid) => {
      const flat = (await redis([["HGETALL", "meet:v:" + pid]]))[0] || [];
      const out = []; for (let i = 0; i < flat.length; i += 2) { try { out.push({ name: flat[i], ...JSON.parse(flat[i + 1]) }); } catch {} }
      return out.sort((x, y) => x.at - y.at);
    };
    if (b.act === "get") {
      const p = await getP();
      if (!p || (!admin && b.k !== p.k)) return res.status(404).json({ error: "none" });
      const out = { ...p }; if (!admin) delete out.k;
      return res.json({ plan: out, votes: await votesOf(p.id) });
    }
    if (b.act === "vote") {
      const p = await getP();
      if (!p || b.k !== p.k) return res.status(404).json({ error: "none" });
      if (p.closed) return res.status(409).json({ error: "투표가 끝났어요" });
      const name = clip(b.name, 20).replace(/[\n\r]/g, "");
      if (!name) return res.status(400).json({ error: "name" });
      if (b.remove) { await redis([["HDEL", "meet:v:" + p.id, name]]); return res.json({ votes: await votesOf(p.id) }); }
      const ids = new Set((p.opts || []).map((o) => o.id));
      const picks = (Array.isArray(b.picks) ? b.picks : []).filter((x) => ids.has(x)).slice(0, 10);
      const sids = new Set((p.slots || []).map((x) => x.id)), avail = {};
      for (const [sk, sv] of Object.entries(b.avail && typeof b.avail === "object" ? b.avail : {})) if (sids.has(sk) && ["y", "m", "n"].includes(sv)) avail[sk] = sv;
      const rids = new Set(Object.values(p.cmp && typeof p.cmp === "object" ? p.cmp : {}).flat().map((r) => r && r.id)), place = {};
      for (const [pk, pv] of Object.entries(b.place && typeof b.place === "object" ? b.place : {})) if (rids.has(pk) && ["y", "m", "n"].includes(pv)) place[pk] = pv;
      const menu = {};
      for (const [mk, mv] of Object.entries(b.menu && typeof b.menu === "object" ? b.menu : {}).slice(0, 40)) if (/^[a-z0-9_]{1,12}$/.test(mk) && ["y", "n", "x", 1].includes(mv)) menu[mk] = mv;
      const v = { picks, avail, place, menu, want: clip(b.want, 60).replace(/[\n\r]/g, " "), note: clip(b.note, 300), at: Date.now() };
      await redis([["HSET", "meet:v:" + p.id, name, JSON.stringify(v)]]);
      return res.json({ votes: await votesOf(p.id) });
    }
    if (!admin) return res.status(401).json({ error: "auth" });
    if (b.act === "list") {
      const flat = (await redis([["HGETALL", MP]]))[0] || [];
      const list = [];
      for (let i = 0; i < flat.length; i += 2) { try { const o = JSON.parse(flat[i + 1]); list.push({ id: o.id, k: o.k, src: o.src || "", title: o.title, date: o.date, final: o.final || "", closed: o.closed || "", n: (o.opts || []).length, at: o.at }); } catch {} }
      const cnt = list.length ? await redis(list.map((x) => ["HLEN", "meet:v:" + x.id])) : [];
      list.forEach((x, i) => (x.votes = cnt[i] || 0));
      return res.json({ list: list.sort((x, y) => (y.date || "").localeCompare(x.date || "") || y.at - x.at) });
    }
    if (b.act === "save" && b.plan && typeof b.plan === "object") {
      const old = await getP();
      const p = { ...b.plan, id: old ? old.id : hex(5), k: old ? old.k : hex(6), at: old ? old.at : Date.now(), upd: Date.now() };
      const s = JSON.stringify(p);
      if (s.length > 200000) return res.status(413).json({ error: "big" });
      await redis([["HSET", MP, p.id, s]]);
      return res.json({ plan: p });
    }
    if (b.act === "del" && id) { const old = await getP(); const imgs = ((old && old.note && old.note.imgs) || []).map((x) => ["DEL", `meet:img:${id}:${x.id}`]); await redis([["HDEL", MP, id], ["DEL", "meet:v:" + id], ...imgs]); return res.json({ ok: true }); }
    // 참고 이미지 올리기·지우기 (화면에서 줄여서 보내요)
    if (b.act === "img" && id) {
      const i = /^[a-z0-9]{6,16}$/.test(b.i || "") ? b.i : "";
      if (!i) return res.status(400).json({ error: "i" });
      if (b.remove) { await redis([["DEL", `meet:img:${id}:${i}`]]); return res.json({ ok: true }); }
      const d = String(b.data || "");
      if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(d)) return res.status(400).json({ error: "type" });
      if (d.length > 700000) return res.status(413).json({ error: "big" });
      await redis([["SET", `meet:img:${id}:${i}`, d]]);
      return res.json({ ok: true });
    }
    // 장소 이름·주소 → 좌표 후보 (네이버 지역 검색, 없으면 OpenStreetMap). 거리·시간은 화면에서 어림해요.
    if (b.act === "geo" && Array.isArray(b.q)) {
      const strip = (x) => String(x || "").replace(/<[^>]+>/g, "");
      const one = async (q) => {
        q = clip(q, 60).trim(); if (!q) return [];
        let out = [];
        if (process.env.NAVER_CLIENT_ID && process.env.NAVER_CLIENT_SECRET) {
          try {
            const r = await fetch("https://openapi.naver.com/v1/search/local.json?display=5&query=" + encodeURIComponent(q), { headers: { "X-Naver-Client-Id": process.env.NAVER_CLIENT_ID, "X-Naver-Client-Secret": process.env.NAVER_CLIENT_SECRET } });
            const j = await r.json();
            out = (j.items || []).map((it) => ({ x: +it.mapx / 1e7, y: +it.mapy / 1e7, t: strip(it.title), a: it.roadAddress || it.address || "" })).filter((c) => c.x > 120 && c.x < 135 && c.y > 30 && c.y < 45);
          } catch {}
        }
        if (!out.length) {
          try {
            const r = await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=3&countrycodes=kr&q=" + encodeURIComponent(q), { headers: { "User-Agent": "ai-leehyun-meet/1.0", "Accept-Language": "ko" } });
            out = ((await r.json()) || []).map((it) => ({ x: +it.lon, y: +it.lat, t: q, a: String(it.display_name || "").split(",").slice(0, 3).join(",") }));
          } catch {}
        }
        return out;
      };
      return res.json({ res: await Promise.all(b.q.slice(0, 40).map(one)) });
    }
    return res.status(400).json({ error: "meet" });
  }
  if (!admin) return res.status(401).json({ error: "auth" });
  // 즐겨찾기 비공개 바로가기 주소(공개 저장소·사이트에 못 적는 주소): 관리자만 읽고 씀
  // 인생 계획(100년·10년·1년·월): 이현님만. 통째로 읽고 저장, 바로 전 저장본 하나는 goals:prev 에 남김.
  if (b.op === "goals") {
    res.setHeader("Cache-Control", "no-store");
    if (b.act === "save" && b.data && typeof b.data === "object") {
      const s = JSON.stringify(b.data);
      if (s.length > 900000) return res.status(413).json({ error: "big" });
      await redis([["RENAME", "goals:data", "goals:prev"], ["SET", "goals:data", s]]);
      return res.json({ ok: true, at: Date.now() });
    }
    const v = (await redis([["GET", "goals:data"]]))[0];
    let data = null; try { data = v ? JSON.parse(v) : null; } catch {}
    // 다른 화면에서 체크한 루틴만 옮겨 적기: marks [{id, d:'YYYY-MM-DD', on}]
    if (b.act === "rc" && Array.isArray(b.marks)) {
      if (!data || !Array.isArray(data.routines)) return res.status(409).json({ error: "empty" });
      const ids = new Set(data.routines.map((r) => r.id)), rc = data.rc || (data.rc = {}); let n = 0;
      for (const m of b.marks.slice(0, 300)) {
        if (!m || !ids.has(m.id) || !/^\d{4}-\d\d-\d\d$/.test(m.d) || !!(rc[m.id] && rc[m.id][m.d]) === !!m.on) continue;
        if (m.on) (rc[m.id] = rc[m.id] || {})[m.d] = 1; else { delete rc[m.id][m.d]; if (!Object.keys(rc[m.id]).length) delete rc[m.id]; }
        n++;
      }
      if (n) await redis([["SET", "goals:data", JSON.stringify(data)]]);
      return res.json({ ok: true, n });
    }
    // 다른 화면에서 체크한 할 일만 옮겨 적기: marks [{id, on}]
    if (b.act === "td" && Array.isArray(b.marks)) {
      if (!data || !Array.isArray(data.tasks)) return res.status(409).json({ error: "empty" });
      let n = 0;
      for (const m of b.marks.slice(0, 300)) {
        const t = m && data.tasks.find((x) => x.id === m.id);
        if (!t || !!t.done === !!m.on) continue;
        if (m.on) { t.done = true; t.doneAt = Date.now(); } else { t.done = false; delete t.doneAt; delete t.dd; }
        n++;
      }
      if (n) await redis([["SET", "goals:data", JSON.stringify(data)]]);
      return res.json({ ok: true, n });
    }
    return res.json({ data });
  }
  // 100년 계획 비전보드 사진: 한 장씩 goals:img:<id> 에 (계획 JSON 은 작게 두려고 따로)
  if (b.op === "goalsimg") {
    res.setHeader("Cache-Control", "no-store");
    const okId = (id) => typeof id === "string" && /^[a-z0-9]{4,24}$/.test(id);
    if (b.act === "put") {
      if (!okId(b.id) || typeof b.data !== "string" || !b.data.startsWith("data:image/") || b.data.length > 900000) return res.status(400).json({ error: "img" });
      await redis([["SET", "goals:img:" + b.id, b.data]]);
      return res.json({ ok: true });
    }
    if (b.act === "del") { if (!okId(b.id)) return res.status(400).json({ error: "id" }); await redis([["DEL", "goals:img:" + b.id]]); return res.json({ ok: true }); }
    const ids = (Array.isArray(b.ids) ? b.ids : []).filter(okId).slice(0, 80);
    if (!ids.length) return res.json({ imgs: [] });
    const v = (await redis([["MGET", ...ids.map((i) => "goals:img:" + i)]]))[0];
    return res.json({ imgs: v || [] });
  }
  // 마라톤 일정: 로드런(roadrun.co.kr) 대회 일정을 긁어 와 Redis에 둠. 목록은 누구나, 찜은 이현님만.
  if (b.op === "marathon") {
    res.setHeader("Cache-Control", "no-store");
    const RR = "http://www.roadrun.co.kr/schedule/";
    const get = async (u) => { const r = await fetch(RR + u, { headers: { "user-agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(12000) }); return new TextDecoder("euc-kr").decode(await r.arrayBuffer()); };
    const txt = (h) => String(h || "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/\s+/g, " ").trim();
    const pad = (n) => String(n).padStart(2, "0");
    const t0 = Date.now(), left = () => 45000 - (Date.now() - t0);
    if (b.act === "fav") {
      if (!admin) return res.status(401).json({ error: "admin" });
      const no = String(b.no || "").replace(/\D/g, "").slice(0, 9);
      if (!no) return res.status(400).json({ error: "no" });
      if (b.del) await redis([["HDEL", "mara:fav", no]]);
      else {
        const f = { s: ["star", "go", "maybe", "no", "done"].includes(b.s) ? b.s : "star", memo: clip(b.memo, 500), at: Date.now() };
        await redis([["HSET", "mara:fav", no, JSON.stringify(f)]]);
      }
      return res.json({ ok: true });
    }
    if (b.act !== "list") return res.status(400).json({ error: "act" });
    let L = null; try { L = JSON.parse((await redis([["GET", "mara:list"]]))[0] || "null"); } catch {}
    // 1) 월별 목록: 12시간마다(또는 force) 이번 달부터 12달
    if (!L || Date.now() - L.at > 12 * 3600e3 || (b.force && admin)) {
      const now = new Date(Date.now() + 9 * 3600e3), ms = [];
      for (let i = 0; i < 12; i++) { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i, 1)); ms.push([d.getUTCFullYear(), d.getUTCMonth() + 1]); }
      const races = [], seen = new Set(); let okN = 0;
      await Promise.all(ms.map(async ([y, m]) => {
        let h; try { h = await get(`list.php?syear_key=${y}&smonth_key=${m}`); okN++; } catch { return; }
        const body = h.slice(h.indexOf("<!--리스트 시작-->"), h.indexOf("<!--리스트 끝-->"));
        for (const row of body.split(/<td width="594"/)) {
          const md = /<font size="4"[^>]*>(\d{1,2})\/(\d{1,2})<\/font>/.exec(row), no = /view\.php\?no=(\d+)/.exec(row);
          if (!md || !no || seen.has(no[1])) continue;
          const tds = row.split(/<td width="(?:18|29|19|30)%"/).slice(1);
          const nm = /view\.php\?no=\d+[^>]*>([\s\S]*?)<\/a>/.exec(tds[1] || "");
          const cs = /<font size="2"[^>]*>([\s\S]*?)<\/font>/.exec(tds[1] || "");
          const home = /<a href="(https?:\/\/[^"]+)" target="_new"/.exec(tds[3] || "");
          const orgTel = txt((tds[3] || "").replace(/<a[\s\S]*$/, "")).replace(/^>\s*/, "");
          const mm = +md[1], dd = +md[2], yy = mm < m - 6 ? y + 1 : y;
          seen.add(no[1]);
          races.push({ no: no[1], d: `${yy}-${pad(mm)}-${pad(dd)}`, name: txt(nm && nm[1]).slice(0, 120), c: txt(cs && cs[1]).slice(0, 80), place: txt((tds[2] || "").replace(/^[^>]*>/, "")).slice(0, 80), org: orgTel.replace(/☎.*$/, "").trim().slice(0, 80), tel: (/☎\s*([\d\-]+)/.exec(orgTel) || [])[1] || "", home: home ? home[1].slice(0, 300) : "" });
        }
      }));
      if (okN >= 6) { races.sort((x, y) => x.d.localeCompare(y.d)); L = { at: Date.now(), races }; await redis([["SET", "mara:list", JSON.stringify(L)]]); }
    }
    if (!L) return res.json({ races: [], more: 0, error: "fetch" });
    const nos = L.races.map((r) => r.no);
    const [dv, gv, fv] = await redis([["HMGET", "mara:d", ...(nos.length ? nos : ["_"])], ["HGETALL", "mara:g"], ["HGETALL", "mara:fav"]]);
    const D = {}, G = {}, F = {};
    nos.forEach((n, i) => { try { if (dv[i]) D[n] = JSON.parse(dv[i]); } catch {} });
    for (let i = 0; i < (gv || []).length; i += 2) { try { G[gv[i]] = JSON.parse(gv[i + 1]); } catch {} }
    for (let i = 0; i < (fv || []).length; i += 2) { try { F[fv[i]] = JSON.parse(fv[i + 1]); } catch {} }
    // 2) 상세(지역·출발시간·접수기간): 없는 것만, 한 번에 조금씩
    const needD = L.races.filter((r) => !D[r.no] && !/취소/.test(r.name));
    const fillD = needD.slice(0, 48), wD = [];
    for (let i = 0; i < fillD.length && left() > 20000; i += 8) {
      await Promise.all(fillD.slice(i, i + 8).map(async (r) => {
        try {
          const t = txt((await get(`view.php?no=${r.no}`)).replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<\/td>/gi, " | "));
          const f = (k) => { const m = new RegExp(k + "\\s*\\|\\s*([^|]*)").exec(t); return m ? m[1].trim() : ""; };
          const reg = /(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일\s*~\s*(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일/.exec(f("접수기간"));
          const o = { area: f("대회지역").slice(0, 10), time: (/출발시간\s*:\s*(\d{1,2}:\d{2})/.exec(t) || [])[1] || "", place: f("대회장소").slice(0, 80), info: f("기타소개").slice(0, 400), at: Date.now() };
          if (reg) o.reg = [`${reg[1]}-${pad(reg[2])}-${pad(reg[3])}`, `${reg[4]}-${pad(reg[5])}-${pad(reg[6])}`];
          D[r.no] = o; wD.push(["HSET", "mara:d", r.no, JSON.stringify(o)]);
        } catch {}
      }));
    }
    // 3) 지도 위치: 오픈스트리트맵 검색(1초에 1번). 못 찾으면 시·도 가운데(p:"a")
    const AC = { 서울: [37.5665, 126.978], 경기: [37.4138, 127.5183], 인천: [37.4563, 126.7052], 강원: [37.8228, 128.1555], 충북: [36.6357, 127.4917], 충남: [36.5184, 126.8], 대전: [36.3504, 127.3845], 전북: [35.7175, 127.153], 전남: [34.8679, 126.991], 광주: [35.1595, 126.8526], 경북: [36.4919, 128.8889], 대구: [35.8714, 128.6014], 경남: [35.4606, 128.2132], 부산: [35.1796, 129.0756], 울산: [35.5384, 129.3114], 제주: [33.4996, 126.5312], 세종: [36.48, 127.289] };
    const gk = (r) => { const d = D[r.no] || {}; return `${d.area || ""}|${d.place || r.place}`; };
    const needG = [...new Set(L.races.filter((r) => D[r.no] && !G[gk(r)]).map(gk))];
    const wG = [];
    const km = (a, b) => Math.hypot((a[0] - b[0]) * 111, (a[1] - b[1]) * 89);
    for (let i = 0; i < needG.length && left() > 6000; i++) {
      const key = needG[i], [area, place] = key.split("|"), c = AC[area];
      const clean = place.replace(/\(.*?\)/g, " ").replace(/\s(앞|옆|일원|일대|주차장|출발)$/g, "").trim();
      const words = clean.split(/\s+/);
      const qs = [clean, words.length > 2 ? words.slice(0, 2).join(" ") : "", words.length > 1 ? words[words.length - 1] : "", words.length > 1 ? words[0] : "", clean.slice(0, 2) + "군", clean.slice(0, 2) + "시"].filter((q, j, A) => q && q.length > 1 && A.indexOf(q) === j);
      let g = c ? { x: c[1], y: c[0], p: "a" } : { none: 1 };
      for (const q of qs) {
        if (left() < 5000) break;
        try {
          const r = await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=3&countrycodes=kr&accept-language=ko&q=" + encodeURIComponent(q), { headers: { "user-agent": "ai-leehyun-marathon/1.0 (personal schedule map)" }, signal: AbortSignal.timeout(5000) });
          const A = r.ok ? await r.json() : [];
          await new Promise((ok) => setTimeout(ok, 1050));
          const hit = (A || []).map((h) => [+h.lat, +h.lon, h]).find(([y, x]) => y && (!c || km([y, x], c) < 130));
          if (hit) { g = { x: hit[1], y: hit[0], p: q === clean ? "p" : "q", a: String(hit[2].display_name || "").split(",").slice(0, 3).join(",").slice(0, 80) }; break; }
        } catch {}
      }
      G[key] = g; wG.push(["HSET", "mara:g", key, JSON.stringify(g)]);
    }
    if (wD.length || wG.length) await redis([...wD, ...wG]);
    const races = L.races.map((r) => { const d = D[r.no] || {}, g = G[gk(r)] || {}; return { ...r, ...d, place: d.place || r.place, x: g.x, y: g.y, gp: g.p || "", addr: g.a || "", fav: admin ? F[r.no] || null : null }; });
    const more = L.races.filter((r) => !D[r.no] && !/취소/.test(r.name)).length + new Set(L.races.filter((r) => D[r.no] && !G[gk(r)]).map(gk)).size;
    return res.json({ at: L.at, races, more });
  }
  // 모닝페이지: 이현님만. 하루 한 장(id=YYYY-MM-DD, 같은 날 두 번째부터 -2…), {start,end,text,wake?} 를 mp:s 해시에.
  if (b.op === "morning") {
    const tagList = (a) => [...new Set((Array.isArray(a) ? a : []).map((t) => String(t).replace(/^#/, "").replace(/[\s#,]/g, "").slice(0, 20)).filter(Boolean))].slice(0, 30);
    res.setHeader("Cache-Control", "no-store");
    const MP = "mp:s";
    const id = /^\d{4}-\d{2}-\d{2}(-\d{1,2})?$/.test(b.id) ? b.id : "";
    const n = (v) => (Number.isFinite(+v) && +v > 0 ? Math.round(+v) : 0);
    if (b.act === "save" && id && n(b.start)) {
      let prev = {}; try { prev = JSON.parse((await redis([["HGET", MP, id]]))[0] || "{}") || {}; } catch {}
      const o = { start: n(b.start), end: Math.max(n(b.end), n(b.start)), text: String(b.text ?? "").slice(0, 60000) };
      if (n(b.wake)) o.wake = n(b.wake);
      if (b.done) o.done = true;
      o.tags = Array.isArray(b.tags) ? tagList(b.tags) : prev.tags || [];
      // 글이 그대로면 심리 리포트를 지키고, 글이 바뀌면 다음 정각에 다시 만들어지도록 지워요.
      if (prev.report && prev.text === o.text) { o.report = prev.report; o.aiTags = prev.aiTags; }
      await redis([["HSET", MP, id, JSON.stringify(o)]]);
      // 한 장 더(YYYY-MM-DD-N)의 글이 바뀌면 그날 본편에 붙은 하루 리포트를 다시 만들게 지워요.
      if (id.length > 10 && prev.text !== o.text) {
        try { const base = JSON.parse((await redis([["HGET", MP, id.slice(0, 10)]]))[0] || "null"); if (base && base.report) { delete base.report; delete base.aiTags; await redis([["HSET", MP, id.slice(0, 10), JSON.stringify(base)]]); } } catch {}
      }
      return res.json({ ok: true, page: { id, ...o } });
    }
    if (b.act === "tags" && id) {
      const prev = JSON.parse((await redis([["HGET", MP, id]]))[0] || "null");
      if (!prev) return res.status(404).json({ error: "none" });
      prev.tags = tagList(b.tags);
      await redis([["HSET", MP, id, JSON.stringify(prev)]]);
      return res.json({ ok: true });
    }
    if (b.act === "report" && id && b.report && typeof b.report === "object") {
      const prev = JSON.parse((await redis([["HGET", MP, id]]))[0] || "null");
      if (!prev) return res.status(404).json({ error: "none" });
      const r = JSON.stringify(b.report); if (r.length > 8000) return res.status(413).json({ error: "big" });
      prev.report = { ...b.report, at: Date.now() };
      prev.aiTags = tagList(b.aiTags || []);
      await redis([["HSET", MP, id, JSON.stringify(prev)]]);
      return res.json({ ok: true });
    }
    if (b.act === "del" && id) { await redis([["HDEL", MP, id]]); return res.json({ ok: true }); }
    const flat = (await redis([["HGETALL", MP]]))[0] || [];
    const pages = [];
    for (let i = 0; i < flat.length; i += 2) {
      try { const o = JSON.parse(flat[i + 1]); if (!b.full) { o.chars = (o.text || "").replace(/\s/g, "").length; o.head = (o.text || "").slice(0, 80); delete o.text; } pages.push({ id: flat[i], ...o }); } catch {}
    }
    if (b.act === "get" && id) return res.json({ page: pages.find((p) => p.id === id) || null });
    return res.json({ pages });
  }
  if (b.op === "links") {
    const L = "fav:links";
    if (b.set && /^[a-z0-9-]{1,40}$/.test(b.set.id)) {
      const href = clip(b.set.href, 300);
      if (/^https:\/\//.test(href)) await redis([["HSET", L, b.set.id, href]]);
      else if (!href) await redis([["HDEL", L, b.set.id]]);
      else return res.status(400).json({ error: "href" });
    }
    const flat = (await redis([["HGETALL", L]]))[0] || [];
    const links = {};
    for (let i = 0; i < flat.length; i += 2) links[flat[i]] = flat[i + 1];
    return res.json({ links });
  }
  const k = clip(b.k, 120);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? b.date : "";
  // op: edit(원래 항목 고치기) · del(원래 항목 숨기기) · add(새 항목) · undo(고친 것 되돌리기) · min(그날 공부 시간)
  if (b.op === "edit" && k) {
    const o = item(b);
    if (!o.text) return res.status(400).json({ error: "text" });
    await redis([["HSET", H, k, JSON.stringify(o)]]);
  } else if (b.op === "del" && k) await redis([["HSET", H, k, JSON.stringify({ del: true })]]);
  else if (b.op === "undo" && k) await redis([["HDEL", H, k]]);
  else if (b.op === "add" && date) {
    const o = item(b);
    if (!o.text || !o.time) return res.status(400).json({ error: "text" });
    const id = /^add\|/.test(k) ? k : `add|${date}|${Date.now().toString(36)}`;
    await redis([["HSET", H, id, JSON.stringify({ ...o, date })]]);
  } else if (b.op === "min" && date) {
    const m = Math.round(Number(b.minutes));
    if (!(m >= 0 && m <= 1440)) return res.status(400).json({ error: "minutes" });
    await redis([["HSET", H, `min|${date}`, JSON.stringify({ minutes: m })]]);
  } else return res.status(400).json({ error: "op" });
  return res.json({ ok: true });
}
