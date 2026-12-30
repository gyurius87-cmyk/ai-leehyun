// 습관 챌린지. 챌린지마다 알아보기 힘든 id가 있고, 그 주소(?g=id)를 받은 사람만 들어와 체크함.
// 새 챌린지 만들기와 내 챌린지 목록은 ADMIN_KEY(Vercel 환경변수)를 아는 이현님만.
// 저장(Redis): habit:g:<id> 챌린지 정보, habit:m:<id>:<YYYY-MM> 달별 멤버(hash), habit:c:<id>:<YYYY-MM> 체크(hash "습관id|날짜")
import { redis, hasRedis } from "./_redis.js";

const clip = (s, n) => String(s ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
const okId = (s) => /^[a-zA-Z0-9_-]{4,40}$/.test(String(s || ""));
const okMonth = (s) => /^20\d\d-(0[1-9]|1[0-2])$/.test(String(s || ""));
const okDate = (s) => /^20\d\d-\d\d-\d\d(#[0-6])?$/.test(String(s || ""));
const newId = (n = 12) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");
const pairs = (flat) => { const o = {}; for (let i = 0; flat && i < flat.length; i += 2) o[flat[i]] = flat[i + 1]; return o; };

// 참가자(공유 주소)가 보는 달: 이현님이 달마다 정한 값(meta.monthOpen)이 먼저. 안 정한 달은 이번 달, 달이 바뀐 뒤 3일까지는 지난달도 (한국 시간). 이현님(관리 키)은 모든 달.
function kstNow() { const d = new Date(Date.now() + 9 * 3600e3); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, day: d.getUTCDate() }; }
const ymOf = (y, m) => `${y}-${String(m).padStart(2, "0")}`;
function openMonths(admin, meta) {
  if (admin) return meta.months;
  const { y, m, day } = kstNow(), cur = ymOf(y, m), prev = m === 1 ? ymOf(y - 1, 12) : ymOf(y, m - 1);
  const set = meta.monthOpen || {}, hidden = meta.hiddenMonths || [];
  return meta.months.filter((x) => set[x] ?? ((x === cur || (x === prev && day <= 3)) && !hidden.includes(x)));
}
// 그 달 공유 화면에 '사람 추가' 칸을 보일지 (달마다 정한 값이 없으면 예전 전체 설정)
const joinOn = (meta, month) => meta.monthJoin?.[month] ?? !meta.hideJoin;
const curMonth = () => { const { y, m } = kstNow(); return ymOf(y, m); };

function cleanMember(m) {
  const habits = (Array.isArray(m?.habits) ? m.habits : []).slice(0, 6).map((h) => {
    const days = [...new Set((Array.isArray(h?.days) ? h.days : []).map(Number).filter((d) => d >= 0 && d <= 6))].sort();
    const per = Math.max(1, Math.min(7, Number(h?.perWeek) || days.length || 3));
    return { id: okId(h?.id) ? h.id : newId(8), name: clip(h?.name, 30) || "습관", ...(/^[a-z]{1,12}$/.test(h?.icon || "") ? { icon: h.icon } : {}), perWeek: days.length ? days.length : per, days };
  });
  const out = { id: okId(m?.id) ? m.id : newId(8), name: clip(m?.name, 20) || "이름", habits, order: Number(m?.order) || Date.now() };
  // 도트 캐릭터 남/여 (고르지 않으면 이름으로 추측)
  if (m?.sex === "m" || m?.sex === "f") out.sex = m.sex;
  return out;
}

export default async function handler(req, res) {
  if (!hasRedis()) return res.status(503).json({ error: "no_redis" });
  const admin = process.env.ADMIN_KEY && req.headers["x-admin-key"] === process.env.ADMIN_KEY;
  let b = req.body || {};
  if (typeof b === "string") { try { b = JSON.parse(b); } catch { b = {}; } }
  const g = req.method === "GET" ? req.query.g : b.g;

  // 이현님: 내 챌린지 목록
  if (req.method === "GET" && req.query.list) {
    if (!admin) return res.status(401).json({ error: "auth" });
    const [h] = await redis([["HGETALL", "habit:groups"]]);
    return res.json({ groups: Object.entries(pairs(h)).map(([id, v]) => ({ id, ...JSON.parse(v) })) });
  }
  // 이현님: 새 챌린지
  if (req.method === "POST" && b.op === "create") {
    if (!admin) return res.status(401).json({ error: "auth" });
    const id = newId(), title = clip(b.title, 40) || "습관 챌린지", month = okMonth(b.month) ? b.month : null;
    const meta = { title, months: month ? [month] : [], createdAt: Date.now() };
    await redis([["SET", `habit:g:${id}`, JSON.stringify(meta)], ["HSET", "habit:groups", id, JSON.stringify({ title, createdAt: meta.createdAt })]]);
    return res.json({ id });
  }

  if (!okId(g)) return res.status(400).json({ error: "g" });
  const [raw] = await redis([["GET", `habit:g:${g}`]]);
  if (!raw) return res.status(404).json({ error: "not_found" });
  const meta = JSON.parse(raw);
  const open = openMonths(admin, meta);
  const { monthOpen, monthJoin, hiddenMonths, ...pub } = meta;
  const shown = { ...pub, months: open, ...(admin ? { shareMonths: openMonths(false, meta) } : {}) };

  // 전체 기간 대시보드: 모든 달의 멤버·체크를 한 번에
  if (req.method === "GET" && req.query.all) {
    const ms = open.slice(-24);
    const out = ms.length ? await redis(ms.flatMap((m) => [["HGETALL", `habit:m:${g}:${m}`], ["HGETALL", `habit:c:${g}:${m}`]])) : [];
    return res.json({ meta: shown, months: ms.map((m, i) => ({ month: m, members: Object.values(pairs(out[2 * i])).map((v) => JSON.parse(v)).sort((a, b) => a.order - b.order), checks: pairs(out[2 * i + 1]) })) });
  }
  if (req.method === "GET") {
    const month = okMonth(req.query.m) && open.includes(req.query.m) ? req.query.m : open.includes(curMonth()) ? curMonth() : open[open.length - 1];
    if (!month) return res.json({ meta: shown, month: null, members: [], checks: {}, admin: !!admin });
    const [m, c] = await redis([["HGETALL", `habit:m:${g}:${month}`], ["HGETALL", `habit:c:${g}:${month}`]]);
    const members = Object.values(pairs(m)).map((v) => JSON.parse(v)).sort((a, b) => a.order - b.order);
    return res.json({ meta: shown, month, members, checks: pairs(c), admin: !!admin, join: joinOn(meta, month) });
  }
  if (req.method !== "POST") return res.status(405).end();

  const month = b.month;
  if (b.op === "title") {
    if (!admin) return res.status(401).json({ error: "auth" });
    meta.title = clip(b.title, 40) || meta.title;
    await redis([["SET", `habit:g:${g}`, JSON.stringify(meta)], ["HSET", "habit:groups", g, JSON.stringify({ title: meta.title, createdAt: meta.createdAt })]]);
    return res.json({ ok: true });
  }
  // 참가비 안내(은행·계좌·금액): 코드에 두지 않고 이현님이 관리 화면에서 넣음
  if (b.op === "payInfo") {
    if (!admin) return res.status(401).json({ error: "auth" });
    meta.payInfo = { bank: clip(b.bank, 20), account: clip(b.account, 30).replace(/[^\d-]/g, ""), fee: Math.max(0, Math.min(1e8, Math.round(Number(b.fee) || 0))) };
    await redis([["SET", `habit:g:${g}`, JSON.stringify(meta)]]);
    return res.json({ ok: true, payInfo: meta.payInfo });
  }
  // 달마다 공유 주소에서 열기/닫기(open), 사람 추가 칸 켜기/끄기(join) (이현님만)
  if (b.op === "monthSet") {
    if (!admin) return res.status(401).json({ error: "auth" });
    if (!okMonth(b.month) || !meta.months.includes(b.month)) return res.status(400).json({ error: "month" });
    if (typeof b.open === "boolean") meta.monthOpen = { ...meta.monthOpen, [b.month]: b.open };
    if (typeof b.join === "boolean") meta.monthJoin = { ...meta.monthJoin, [b.month]: b.join };
    await redis([["SET", `habit:g:${g}`, JSON.stringify(meta)]]);
    return res.json({ ok: true, shareMonths: openMonths(false, meta), join: joinOn(meta, b.month) });
  }
  // 지금까지 모인 돈: 이현님(관리 키)만 정함, 모두에게 보임
  if (b.op === "pot") {
    if (!admin) return res.status(401).json({ error: "auth" });
    meta.pot = Math.max(0, Math.min(1e10, Math.round(Number(b.pot) || 0)));
    meta.potAt = Date.now();
    await redis([["SET", `habit:g:${g}`, JSON.stringify(meta)]]);
    return res.json({ ok: true, pot: meta.pot });
  }
  if (!okMonth(month)) return res.status(400).json({ error: "month" });

  if (b.op === "addMonth") {
    // 참가자는 이번 달만 열 수 있고, 가장 최근 달의 사람·습관을 가져옴
    if (!admin) { if (month !== curMonth()) return res.status(403).json({ error: "month_closed" }); b.copyFrom = meta.months[meta.months.length - 1]; }
    if (meta.months.includes(month)) return res.json({ ok: true });
    if (meta.months.length >= 60) return res.status(400).json({ error: "too_many" });
    meta.months = [...meta.months, month].sort();
    const cmds = [["SET", `habit:g:${g}`, JSON.stringify(meta)]];
    // 지난달 멤버·습관 설정을 그대로 가져옴 (체크는 새로 시작)
    if (okMonth(b.copyFrom) && meta.months.includes(b.copyFrom)) {
      const [m] = await redis([["HGETALL", `habit:m:${g}:${b.copyFrom}`]]);
      // 참가비는 달마다 새로: 새 달에는 모두 미입금으로 시작
      const flat = Object.entries(pairs(m)).flatMap(([id, v]) => [id, JSON.stringify({ ...JSON.parse(v), paid: false })]);
      if (flat.length) cmds.push(["HSET", `habit:m:${g}:${month}`, ...flat]);
    }
    await redis(cmds);
    return res.json({ ok: true });
  }
  if (!meta.months.includes(month)) return res.status(400).json({ error: "no_month" });
  if (!open.includes(month)) return res.status(403).json({ error: "month_closed" });

  // 달 삭제 (이현님만): 그 달의 사람·체크도 함께 지움
  if (b.op === "delMonth") {
    if (!admin) return res.status(401).json({ error: "auth" });
    meta.months = meta.months.filter((x) => x !== month);
    if (meta.monthOpen) delete meta.monthOpen[month];
    if (meta.monthJoin) delete meta.monthJoin[month];
    await redis([["SET", `habit:g:${g}`, JSON.stringify(meta)], ["DEL", `habit:m:${g}:${month}`], ["DEL", `habit:c:${g}:${month}`]]);
    return res.json({ ok: true });
  }

  if (b.op === "saveMember") {
    const m = cleanMember(b.member);
    const [n, old] = await redis([["HLEN", `habit:m:${g}:${month}`], ["HGET", `habit:m:${g}:${month}`, m.id]]);
    if (n >= 30 && !b.member?.id) return res.status(400).json({ error: "full" });
    // 사람 추가를 꺼 둔 달에는 참가자가 새 사람을 못 넣음 (있는 사람 고치기는 됨)
    if (!old && !admin && !joinOn(meta, month)) return res.status(403).json({ error: "join_closed" });
    // 입금 여부는 이현님 승인으로만 바뀜. 새 사람은 미입금, 예전부터 있던 사람(표시 없음)은 그대로
    m.paid = old ? JSON.parse(old).paid : false;
    if (m.paid === undefined) delete m.paid;
    await redis([["HSET", `habit:m:${g}:${month}`, m.id, JSON.stringify(m)]]);
    return res.json({ member: m });
  }
  if (b.op === "delMember") {
    if (!okId(b.id)) return res.status(400).json({ error: "id" });
    await redis([["HDEL", `habit:m:${g}:${month}`, b.id]]);
    return res.json({ ok: true });
  }
  // 참가비 입금 승인 (이현님만)
  if (b.op === "paid") {
    if (!admin) return res.status(401).json({ error: "auth" });
    if (!okId(b.id)) return res.status(400).json({ error: "id" });
    const [old] = await redis([["HGET", `habit:m:${g}:${month}`, b.id]]);
    if (!old) return res.status(404).json({ error: "member" });
    await redis([["HSET", `habit:m:${g}:${month}`, b.id, JSON.stringify({ ...JSON.parse(old), paid: !!b.paid })]]);
    return res.json({ ok: true });
  }
  if (b.op === "check") {
    if (!okId(b.hid) || !okDate(b.date) || !b.date.startsWith(month)) return res.status(400).json({ error: "check" });
    // 미입금인 사람의 칸은 체크 못 함
    const [mh] = await redis([["HGETALL", `habit:m:${g}:${month}`]]);
    const owner = Object.values(pairs(mh)).map((v) => JSON.parse(v)).find((x) => x.habits.some((h) => h.id === b.hid));
    if (owner && owner.paid === false && !admin) return res.status(403).json({ error: "unpaid" });
    const f = `${b.hid}|${b.date}`;
    await redis([b.on ? ["HSET", `habit:c:${g}:${month}`, f, "1"] : ["HDEL", `habit:c:${g}:${month}`, f]]);
    return res.json({ ok: true });
  }
  return res.status(400).json({ error: "op" });
}
