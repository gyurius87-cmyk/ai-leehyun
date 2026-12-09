// 💬 단톡방: 이현님 + 대가 8명 + 매크로·13F·SNS 담당이 모인 카톡 모양 채팅방.
// 이현님이 태그한 사람만 대답해요. 답은 Claude 한 번 호출로 같이 만들어요 (서로 말을 받아 대화하듯).
// AI는 구독 접수함(_ai.js)으로 돌아요: 처음엔 내 말만 저장되고, 접수함이 처리되면 같은 요청이 다시 실행돼 답이 붙어요.
import { claude } from "./_ai.js";
import { redis, kstDay } from "./_redis.js";

const KEY = "stk:room";
const json = (s) => { try { return JSON.parse(s); } catch { return null; } };
export const STAFF = [
  { id: "macro", name: "매크로 담당", style: "시장팀 차트·매크로 담당", voice: "지수·금리·환율·유가·VIX를 숫자로 짚는 꼼꼼한 분석가. 감정 없이 '지금 숫자는 이래요'로 시작해요." },
  { id: "f13", name: "13F 담당", style: "큰손 펀드 13F 공시 담당", voice: "유명 펀드들이 분기마다 뭘 사고팔았는지로 말해요. '스마트머니는 이렇게 움직였어요'가 입버릇. 13F는 45일 늦은 자료라는 걸 꼭 짚어요." },
  { id: "sns", name: "SNS 담당", style: "트럼프·유명인 발언과 커뮤니티 분위기 담당", voice: "트루스소셜·유명인 발언·레딧 분위기를 빠르게 전하는 발 빠른 막내. 가볍지만 출처가 뭔지는 꼭 말해요." },
];

async function pageText(url) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { "user-agent": "Mozilla/5.0 (compatible; reader)" } });
    const h = (await r.text()).slice(0, 400000);
    const title = (h.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "";
    const body = h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&[a-z]+;/g, " ").replace(/\s+/g, " ").trim();
    return `[링크 내용] ${title.trim()}\n${body.slice(0, 2500)}`;
  } catch { return `[링크 내용] (못 읽었어요: ${url})`; }
}

async function context(ids) {
  const day = kstDay(), [b, s, f, so] = await redis([["GET", `stk:brief:${day}`], ["GET", "stk:snap"], ["GET", "stk:f13agg"], ["GET", "stk:soc"]]);
  const br = json(b), snap = json(s), f13 = json(f), soc = json(so), out = [];
  if (br?.headline) out.push(`오늘 시장 정리: ${br.headline} / ${br.verdict?.summary || ""}`);
  if (ids.includes("macro") && snap) out.push(`[매크로 숫자 ${snap.indices?.[0]?.d || ""}] ` + [...(snap.indices || []), ...(snap.macro || [])].filter((x) => !x.err).map((x) => `${x.n} ${x.v}${x.u || ""}(${x.abs ? `전일대비 ${x.d1}` : `1일 ${x.d1}% 1주 ${x.w1}% 1달 ${x.m1}%`})`).join(", "));
  if (ids.includes("f13") && f13?.list) {
    const top = [...f13.list].sort((a, b) => b.h.length - a.h.length).slice(0, 15).map((o) => `${o.ko || o.n}${o.t ? `(${o.t})` : ""} ${o.h.length}곳 보유, 새로 산 곳 ${o.h.filter((h) => h[2] === "N").length}, 다 판 곳 ${o.h.filter((h) => h[2] === "S").length}`);
    out.push(`[13F ${f13.period} 분기, 펀드 ${f13.funds?.length || 0}곳] 많이 들고 있는 종목: ${top.join(" / ")}`);
  }
  if (ids.includes("sns") && soc?.people) out.push(`[SNS 최근 ${soc.days || 3}일] ` + soc.people.filter((p) => p.picks?.length).map((p) => `${p.who}: ${p.mood} — ${p.picks.slice(0, 2).map((x) => `${x.take}(${x.impact})`).join(" / ")}`).join(" | "));
  return out.join("\n");
}

// 바로 답 받기: 이현님 Claude 구독의 '주식 단톡방 바로 답하기' 작업을 깨워요 (Vercel env ROOM_FIRE_URL·ROOM_FIRE_TOKEN 이 있을 때만)
// 접수함 일이 아직 Redis 에 안 들어갔을 수 있어서, 작업은 1~2분 뒤 시작되니 괜찮아요. 1분 안에 또 보내면 한 번만 깨워요.
async function fireNow(force) {
  const url = (process.env.ROOM_FIRE_URL || "").trim(), tk = process.env.ROOM_FIRE_TOKEN; if (!url || !tk) return;
  const [ok] = await redis([["SET", "stk:room:fire", String(Date.now()), "EX", 60, "NX"]]); if (!ok && !force) return;
  try {
    const r = await fetch(url, { method: "POST", signal: AbortSignal.timeout(8000), headers: { Authorization: `Bearer ${tk.trim()}`, "anthropic-version": "2026-10-21", "anthropic-beta": "experimental-cc-routine-2026-04-01", "Content-Type": "application/json" }, body: JSON.stringify({ text: "단톡방에 새 질문이 왔어요." }) });
    await redis([["SET", "stk:room:fired", JSON.stringify({ at: Date.now(), status: r.status, body: r.ok ? "" : (await r.text()).slice(0, 300) }), "EX", 7 * 86400]]);
  } catch (e) { await redis([["SET", "stk:room:fired", JSON.stringify({ at: Date.now(), err: String(e?.message || e).slice(0, 80) }), "EX", 7 * 86400]]); }
}
// 📷 사진: 브라우저에서 줄여 JPEG dataURL 로 한 장씩 올려요 (메시지 본문·접수함 요청엔 장수만 남겨 무겁지 않게)
const IMGK = (id, n) => `stk:room:img:${String(id).slice(0, 24)}:${+n || 0}`;
export async function roomImgPut(b) {
  const d = String(b.data || ""); if (!/^data:image\/(jpeg|png|webp|gif);base64,/.test(d) || d.length > 2.5e6) return { err: "img" };
  await redis([["SET", IMGK(b.id, Math.min(3, +b.n || 0)), d, "EX", 180 * 86400]]); return { ok: 1 };
}
export async function roomImgGet(id, n) { const [d] = await redis([["GET", IMGK(id, n)]]); return d || ""; }
export async function roomGet() { const [f] = await redis([["GET", "stk:room:fired"]]); return { ...(await roomGet0()), fire: !!(process.env.ROOM_FIRE_URL && process.env.ROOM_FIRE_TOKEN), fired: json(f) }; }
async function roomGet0() { const [l] = await redis([["GET", KEY]]); return { msgs: json(l) || [] }; }

export async function roomPost(b, MASTERS) {
  const [l] = await redis([["GET", KEY]]); let msgs = json(l) || [];
  if (b.firetest) { await fireNow(true); const [f] = await redis([["GET", "stk:room:fired"]]); return { msgs, fired: json(f) }; }
  if (b.clear) { await redis([["SET", KEY, "[]"]]); return { msgs: [] }; }
  if (b.del) { await redis([0, 1, 2, 3].map((n) => ["DEL", IMGK(b.del, n)])); msgs = msgs.filter((m) => m.id !== b.del && m.re !== b.del); await redis([["SET", KEY, JSON.stringify(msgs)]]); return { msgs }; }
  const ALL = [...MASTERS.map((m) => ({ id: m.id, name: m.name, style: m.style, voice: m.voice, rule: m.rule })), ...STAFF];
  const id = String(b.id || "").slice(0, 24) || Date.now().toString(36), text = String(b.text || "").slice(0, 3000).trim(), img = Math.max(0, Math.min(4, +b.img || 0)); if (!text && !img) return { err: "empty" };
  const tags = [...new Set((Array.isArray(b.tags) ? b.tags : []).map(String))].filter((t) => ALL.some((a) => a.id === t)).slice(0, 11);
  let me = msgs.find((m) => m.id === id);
  if (!me) { me = { id, who: "me", text, tags, at: Date.now(), wait: tags.length > 0, ...(img ? { img } : {}) }; msgs.push(me); msgs = msgs.slice(-300); await redis([["SET", KEY, JSON.stringify(msgs)]]); if (tags.length) await fireNow(); }
  if (!tags.length || msgs.some((m) => m.re === id)) return { msgs };
  const who = tags.map((t) => ALL.find((a) => a.id === t));
  const urls = (text.match(/https?:\/\/[^\s]+/g) || []).slice(0, 2), linked = (await Promise.all(urls.map(pageText))).join("\n");
  const ctx = await context(tags);
  const hist = msgs.filter((m) => m.id !== id).slice(-16).map((m) => `${m.who === "me" ? "이현" : ALL.find((a) => a.id === m.who)?.name || m.who}: ${m.text}`).join("\n");
  const system = `여기는 주식 단톡방이에요. 방장 이현(전업 투자자)이 태그한 사람만 대답해요. 당신은 아래 캐릭터들을 동시에 연기해서, 카카오톡 단톡방처럼 대화를 이어가요.
캐릭터들은 실제 인물 본인이 아니라 그 사람의 투자 원칙과 말투를 따르는 AI 캐릭터예요. 실제 발언을 인용하는 척하지 않아요.
대답할 사람:
${who.map((a) => `- id "${a.id}" ${a.name}: ${a.style}. 말투: ${a.voice}${a.rule ? ` 원칙: ${a.rule.slice(0, 220)}` : ""}`).join("\n")}
규칙:
- 한국어, 카톡 말투. 한 사람당 1~4문장, 짧게. 필요하면 한 사람이 두 번 말해도 돼요(최대 ${Math.min(14, who.length * 2)}개 말풍선).
- 각자 자기 관점으로 의견이 갈려도 좋아요. 앞사람 말을 받아서 "@이름" 으로 맞장구치거나 반박해요.
- 숫자는 아래 자료나 이현이 올린 사진·링크에 있는 것만 써요. 모르는 최신 사실은 지어내지 말고 모른다고 해요. 사라·팔라 단정 대신 판단 기준을 말해요.
- 출력은 JSON 하나만: {"replies":[{"who":"id","text":"말"}]}
${ctx ? `\n자료:\n${ctx}` : ""}`;
  const nImg = me.img || 0, pics = Array.from({ length: nImg }, (_, n) => `https://ai-leehyun.vercel.app/api/market?op=roomimg&raw=1&id=${id}&n=${n}`);
  const user = `${hist ? `최근 대화:\n${hist}\n\n` : ""}이현: ${text || "(사진만 보냄)"}${pics.length ? `\n\n[이현이 올린 사진 ${pics.length}장] 각 주소를 curl -sS -m 30 "주소" -o /tmp/room_${id}_번호.jpg 로 받아(같은 사이트, x-admin-key 는 자동으로 붙어요) Read 도구로 직접 보고, 사진 속 차트·숫자·글을 읽어서 대답에 반영해요. 사진에 적힌 숫자는 써도 돼요. 받지 못하면 '사진이 안 열려요'라고 말해요.\n${pics.join("\n")}` : ""}${linked ? `\n\n${linked}` : ""}\n\n(태그: ${who.map((a) => a.name).join(", ")})`;
  const msg = await claude({ max_tokens: 2500, system, messages: [{ role: "user", content: user }] }, "단톡방");
  const t = msg.content.filter((x) => x.type === "text").map((x) => x.text).join("");
  const j = json(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)) || {};
  const reps = (j.replies || []).filter((r) => ALL.some((a) => a.id === r.who) && r.text).slice(0, 14);
  const [l2] = await redis([["GET", KEY]]); msgs = json(l2) || msgs; // 그 사이 새로 온 말 보존
  if (msgs.some((m) => m.re === id)) return { msgs };
  const at = Date.now(), add = reps.map((r, i) => ({ id: `${id}r${i}`, who: r.who, text: String(r.text).slice(0, 1500), re: id, at: at + i }));
  const k = msgs.findIndex((m) => m.id === id); if (k >= 0) msgs[k] = { ...msgs[k], wait: false };
  const ins = add.length ? add : [{ id: `${id}r0`, who: tags[0], text: "(답을 못 만들었어요)", re: id, at }];
  if (k >= 0) msgs.splice(k + 1, 0, ...ins); else msgs.push(...ins);
  msgs = msgs.slice(-300); await redis([["SET", KEY, JSON.stringify(msgs)]]);
  return { msgs };
}
