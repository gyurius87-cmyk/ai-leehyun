// 차트 마우스 날짜: 라이브러리 기본값("3 11월 '26") 대신 2026.11.03 으로
function lwDate(t) {
  if (typeof t === "string") return t.replace(/-/g, ".");
  if (t && typeof t === "object") return `${t.year}.${String(t.month).padStart(2, "0")}.${String(t.day).padStart(2, "0")}`;
  const d = new Date(t * 1000); return `${d.getUTCFullYear()}.${String(d.getUTCMonth() + 1).padStart(2, "0")}.${String(d.getUTCDate()).padStart(2, "0")}`;
}
const lwChart = (el, o = {}) => LightweightCharts.createChart(el, { ...o, localization: { locale: "ko-KR", timeFormatter: lwDate, ...(o.localization || {}) } });
// 주식 스승실 (이현님 전용, /api/market 사용)
const $ = (id) => document.getElementById(id);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ls = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const uid = () => Math.random().toString(36).slice(2, 12);
const fmt = (v, d = 2) => (v == null || !isFinite(v) ? "-" : Number(v).toLocaleString("ko-KR", { minimumFractionDigits: d, maximumFractionDigits: d }));
const won = (v) => (v == null ? "-" : Math.round(v).toLocaleString("ko-KR"));
const eok = (v) => (v == null ? "-" : (v / 1e8).toFixed(2) + "억");
const pct = (v, abs) => (v == null ? "-" : `${v > 0 ? "+" : ""}${fmt(v, 2)}${abs ? "" : "%"}`);
const ud = (v) => (v > 0 ? "up" : v < 0 ? "down" : "");

let adminKey = (() => { try { return localStorage.getItem("ai-admin-key") || ""; } catch { return ""; } })();
// 월례회 공유 링크로 들어온 사람: ?mon=1&k=... → 월례회만 보기 전용
const SHARE = (() => { const u = new URLSearchParams(location.search); return u.get("mon") && u.get("k") ? { k: u.get("k"), m: /^\d{4}-\d{2}$/.test(u.get("m") || "") ? u.get("m") : "" } : null; })();
async function api(q, body) {
  const h = SHARE ? { "x-share-key": SHARE.k } : { "x-admin-key": adminKey };
  const r = await fetch("/api/market" + (q ? "?" + q : ""), body ? { method: "POST", headers: { "Content-Type": "application/json", ...h }, body: JSON.stringify(body) } : { headers: h });
  if (r.status === 401) { if (SHARE) { if (/op=mon&/.test(q)) $("moBody").innerHTML = `<p class="msg no">이 공유 링크는 더 이상 쓸 수 없어요.</p>`; throw new Error("auth"); } gate(); throw new Error("auth"); }
  if (r.status === 202) { const j = await r.json().catch(() => ({})); if (j.rid) return aiWait(j.rid); }
  const j = await r.json().catch(() => ({})); if (!r.ok) { const er = new Error(j.error || "fail"); er.msg = j.msg; throw er; } return j;
}
// AI는 API 키 대신 이현님 구독 Claude(예약 작업)가 처리해요: 접수되면 끝날 때까지 기다렸다 이어서 보여 줘요
const AIW = new Set();
function aiBadge() {
  let b = document.getElementById("aiBadge");
  if (!b) { b = document.createElement("div"); b.id = "aiBadge"; b.style.cssText = "position:fixed;right:14px;bottom:14px;z-index:50;background:#111827;color:#f2b632;border-radius:999px;padding:9px 14px;font:600 13px/1.3 'IBM Plex Sans KR',sans-serif;box-shadow:0 4px 14px #0004;max-width:calc(100vw - 28px)"; document.body.appendChild(b); }
  b.hidden = !AIW.size; b.textContent = `🕒 제로(구독 Claude)가 처리 중 ${AIW.size}건 · 정각 즈음 확인해요 (최대 1시간) · 창을 닫아도 결과는 저장돼요`;
}
async function aiWait(rid) {
  AIW.add(rid); aiBadge();
  try {
    for (let i = 0; i < 400; i++) {
      await new Promise((r) => setTimeout(r, i < 3 ? 10e3 : 30e3));
      const s = await api("op=aistat&rid=" + rid).catch(() => null);
      if (s?.done) { if (s.status >= 400) { const er = new Error(s.body?.error || "fail"); er.msg = s.body?.msg; throw er; } return s.body || {}; }
    }
    throw new Error("timeout");
  } finally { AIW.delete(rid); aiBadge(); }
}
function gate() { $("gate").hidden = false; $("tabs").hidden = true; ["dash", "chart", "macro", "masters", "famous", "f13", "yt", "soc", "acct", "hist", "review", "db", "study", "mon", "blog", "todo", "juri", "paper", "room", "themes"].forEach((t) => ($(t).hidden = true)); }
$("keyForm").onsubmit = (e) => { e.preventDefault(); adminKey = $("keyIn").value.trim(); try { localStorage.setItem("ai-admin-key", adminKey); } catch {} boot(); };

// ── 대가 얼굴 (실제 사진 대신 특징을 살린 그림)
const LOOK = {
  buffett: { skin: "#f2c9a8", hair: "#e9e9e9", style: "side", glasses: "big", brow: "#d9d9d9", extra: "tie", tie: "#9b2335" },
  lynch: { skin: "#f4cdb0", hair: "#f1f1f1", style: "mop", glasses: "", brow: "#ddd", extra: "tie", tie: "#2f5d9e" },
  oneil: { skin: "#efc4a0", hair: "#8a8a8a", style: "thin", glasses: "rim", brow: "#666", extra: "tie", tie: "#3b3b3b" },
  livermore: { skin: "#eec3a1", hair: "#2a2a2a", style: "slick", glasses: "", brow: "#2a2a2a", extra: "bow", tie: "#111" },
  dalio: { skin: "#eec4a4", hair: "#b9b9b9", style: "bald", glasses: "", brow: "#999", extra: "open", tie: "" },
  druckenmiller: { skin: "#f0c7a6", hair: "#a7a7a7", style: "short", glasses: "rim", brow: "#888", extra: "open", tie: "" },
  kostolany: { skin: "#ecc09c", hair: "#cfcfcf", style: "bald", glasses: "round", brow: "#bbb", extra: "cigar", tie: "#6b3e26" },
};
function face(id) {
  if (id === "zero") return `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="50" fill="var(--soft)"/><path d="M18 100c2-14 14-20 32-20s30 6 32 20z" fill="#1c2027"/><path d="M50 14v8" stroke="#f2b632" stroke-width="3"/><circle cx="50" cy="12" r="4" fill="#f2b632"/><rect x="24" y="24" width="52" height="50" rx="14" fill="#2b313c"/><rect x="30" y="34" width="40" height="22" rx="8" fill="#0f1217"/><circle cx="41" cy="45" r="5" fill="#f2b632"/><circle cx="59" cy="45" r="5" fill="#f2b632"/><path d="M40 64q10 5 20 0" stroke="#f2b632" stroke-width="2.6" fill="none" stroke-linecap="round"/><rect x="18" y="42" width="6" height="14" rx="3" fill="#2b313c"/><rect x="76" y="42" width="6" height="14" rx="3" fill="#2b313c"/><text x="50" y="94" text-anchor="middle" font-size="10" font-family="monospace" fill="#f2b632">0</text></svg>`;
  const L = LOOK[id] || LOOK.buffett;
  const hair = { side: `<path d="M24 40c0-16 10-24 26-24s26 8 26 22c-6-8-14-10-26-10-8 0-18 4-26 12z" fill="${L.hair}"/>`, mop: `<path d="M22 44c-2-20 10-30 28-30s30 10 28 30c-4-10-12-16-28-16S26 34 22 44z" fill="${L.hair}"/><path d="M30 30c8-4 24-6 34 2" stroke="${L.hair}" stroke-width="6" fill="none"/>`, thin: `<path d="M26 40c2-14 12-20 24-20s22 6 24 20c-6-6-14-8-24-8s-18 2-24 8z" fill="${L.hair}"/>`, slick: `<path d="M24 42c0-18 12-26 26-26s26 8 26 26c-4-10-12-14-26-14s-22 4-26 14z" fill="${L.hair}"/><path d="M32 24l26 4" stroke="#555" stroke-width="2"/>`, bald: `<path d="M23 50c0-8 2-12 5-14M77 50c0-8-2-12-5-14" stroke="${L.hair}" stroke-width="6" fill="none" stroke-linecap="round"/>`, short: `<path d="M25 42c0-16 11-24 25-24s25 8 25 24c-5-8-13-11-25-11s-20 3-25 11z" fill="${L.hair}"/>` }[L.style];
  const gl = { big: `<rect x="31" y="45" width="15" height="12" rx="3" fill="none" stroke="#222" stroke-width="2.4"/><rect x="54" y="45" width="15" height="12" rx="3" fill="none" stroke="#222" stroke-width="2.4"/><path d="M46 50h8" stroke="#222" stroke-width="2"/>`, rim: `<rect x="32" y="46" width="14" height="9" rx="2" fill="none" stroke="#444" stroke-width="1.8"/><rect x="54" y="46" width="14" height="9" rx="2" fill="none" stroke="#444" stroke-width="1.8"/><path d="M46 50h8" stroke="#444" stroke-width="1.6"/>`, round: `<circle cx="39" cy="51" r="7" fill="none" stroke="#333" stroke-width="2"/><circle cx="61" cy="51" r="7" fill="none" stroke="#333" stroke-width="2"/><path d="M46 51h8" stroke="#333" stroke-width="1.8"/>`, "": "" }[L.glasses];
  const body = L.extra === "tie" ? `<path d="M18 100c2-14 14-20 32-20s30 6 32 20z" fill="#2d3340"/><path d="M44 80l6 4 6-4-6 18z" fill="${L.tie}"/><path d="M42 80l8 6 8-6" fill="#fff"/>`
    : L.extra === "bow" ? `<path d="M18 100c2-14 14-20 32-20s30 6 32 20z" fill="#1d1d1d"/><path d="M44 80l6 4 6-4-6 14z" fill="#fff"/><path d="M42 82l8 3-8 4zM58 82l-8 3 8 4z" fill="${L.tie}"/>`
    : L.extra === "cigar" ? `<path d="M18 100c2-14 14-20 32-20s30 6 32 20z" fill="#5b4636"/><path d="M44 80l6 4 6-4-6 16z" fill="${L.tie}"/>`
    : `<path d="M18 100c2-14 14-20 32-20s30 6 32 20z" fill="#3c5a78"/><path d="M42 80l8 8 8-8" fill="#fff"/>`;
  const cigar = L.extra === "cigar" ? `<rect x="54" y="66" width="18" height="4" rx="2" fill="#7a4a25" transform="rotate(12 54 66)"/><circle cx="72" cy="71" r="2" fill="#ff8a3d"/>` : "";
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="50" fill="var(--soft)"/>${body}<rect x="44" y="70" width="12" height="10" fill="${L.skin}"/><ellipse cx="50" cy="50" rx="25" ry="27" fill="${L.skin}"/><ellipse cx="25" cy="52" rx="4" ry="6" fill="${L.skin}"/><ellipse cx="75" cy="52" rx="4" ry="6" fill="${L.skin}"/>${hair}<path d="M33 43q6-3 11 0M56 43q5-3 11 0" stroke="${L.brow}" stroke-width="2.6" fill="none" stroke-linecap="round"/><circle cx="39" cy="51" r="2.2" fill="#2a2a2a"/><circle cx="61" cy="51" r="2.2" fill="#2a2a2a"/>${gl}<path d="M49 54q-3 6 1 8" stroke="#c99a7c" stroke-width="1.6" fill="none"/><path d="M42 66q8 5 16 0" stroke="#8a4f3d" stroke-width="2.2" fill="none" stroke-linecap="round"/>${cigar}</svg>`;
}

// ── 작은 차트
function line(cnv, vals, opt = {}) {
  const r = cnv.getBoundingClientRect(), dpr = devicePixelRatio || 1, W = Math.max(50, r.width), H = r.height || 36;
  cnv.width = W * dpr; cnv.height = H * dpr; const x = cnv.getContext("2d"); x.scale(dpr, dpr); x.clearRect(0, 0, W, H);
  const v = vals.filter((a) => a != null); if (v.length < 2) return;
  const series = opt.multi || [{ vals, color: opt.color }];
  const all = series.flatMap((s) => s.vals.filter((a) => a != null)), lo = Math.min(...all), hi = Math.max(...all), pad = opt.pad || 2;
  const X = (i, n) => pad + (i / (n - 1)) * (W - pad * 2), Y = (a) => H - pad - ((a - lo) / (hi - lo || 1)) * (H - pad * 2);
  if (opt.base != null && opt.base >= lo && opt.base <= hi) { x.strokeStyle = getComputedStyle(document.body).getPropertyValue("--line"); x.setLineDash([3, 3]); x.beginPath(); x.moveTo(0, Y(opt.base)); x.lineTo(W, Y(opt.base)); x.stroke(); x.setLineDash([]); }
  series.forEach((s) => { x.strokeStyle = s.color || "#888"; x.lineWidth = s.w || 1.6; x.beginPath(); s.vals.forEach((a, i) => { if (a == null) return; i ? x.lineTo(X(i, s.vals.length), Y(a)) : x.moveTo(X(i, s.vals.length), Y(a)); }); x.stroke(); });
  if (opt.mark != null) { const i = opt.mark, a = vals[i]; if (a != null) { x.fillStyle = opt.markColor || "#f2b632"; x.beginPath(); x.arc(X(i, vals.length), Y(a), 5, 0, 7); x.fill(); } }
}
const css = (n) => getComputedStyle(document.body).getPropertyValue(n).trim();

// ── 탭
function showTab(t) { ls.set("stk-tab", t); $$("[data-tab]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.tab === t)); ["dash", "chart", "macro", "masters", "famous", "f13", "yt", "soc", "acct", "hist", "review", "db", "study", "mon", "blog", "todo", "juri", "paper", "room", "themes"].forEach((x) => ($(x).hidden = x !== t)); if (t === "paper" && !$("paperFrame").src) $("paperFrame").src = "/programs/stock/paper/"; if (t === "room") window.loadRoom?.(); if (t === "themes") window.loadThemes?.(); if (t === "todo") loadTodo(); if (t === "juri") loadJuri(); if (t === "mon") loadMon(); if (t === "blog") loadBlog(); if (t === "db") loadDb(); if (t === "study") loadStudy(); if (t === "chart") { if (!$("chartFrame").src) $("chartFrame").src = "/programs/stock/paper/?chart=last&inline=1"; if (!$("cOld").hidden) window.openChartTab?.(); } if (t === "macro") loadWorld(); if (t === "masters") loadMasters(); if (t === "famous") loadFam(); if (t === "f13") loadF13(); if (t === "yt") loadYt(); if (t === "soc") loadSoc(); if (t === "acct") renderAcct(); if (t === "hist") loadHist(); if (t === "review") { renderTrades(); renderKwRv(); } }
$("tabs").onclick = (e) => { const b = e.target.closest("[data-tab]"); if (b) showTab(b.dataset.tab); };

let SNAP = null, NEWS = null, BRIEF = null, BT = null, INFO = [], ACCT = { hold: [], cash: 0, cashUsd: 0 }, TRADES = [], Q = {}, FX = 1400;
async function boot() {
  if (SHARE) { document.body.classList.add("mon-share"); $("gate").hidden = true; $("tabs").hidden = true; $("mon").hidden = false; document.title = "월례회"; return void setTimeout(() => loadMon(SHARE.m || undefined)); }
  if (!adminKey) return gate();
  $("gate").hidden = true; $("tabs").hidden = false;
  { const t0 = ls.get("stk-tab", "dash"); showTab(["db", "study"].includes(t0) ? "dash" : t0); } // DB·주식사전은 숨김 (이현 12-25)
  api("op=snap").then((j) => { SNAP = j; renderSnap(); }).catch(() => ($("idx").innerHTML = `<p class="msg no">시세를 못 불러왔어요.</p>`));
  api("op=news").then((j) => { NEWS = j; renderNews(); }).catch(() => {});
  loadBrief();
  api("op=acct").then((j) => { ACCT = { cash: 0, cashUsd: 0, ...j.acct }; TRADES = j.trades || []; if (!$("acct").hidden) renderAcct(); if (!$("review").hidden) { renderTrades(); renderKwRv(); } }).catch(() => {});
}

// ── 시세
function renderSnap() {
  const s = SNAP; $("snapAt").textContent = `${new Date(s.at).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })} 기준`;
  $("tape").innerHTML = [...s.indices, ...s.macro.filter((m) => ["^TNX", "KRW=X", "^VIX", "CL=F"].includes(m.s))].filter((m) => !m.err).map((m) => `<span><b>${esc(m.n)}</b><span class="num">${fmt(m.v, m.v > 1000 ? 0 : 2)}</span> <span class="${ud(m.d1)}">${pct(m.d1, m.abs)}</span></span>`).join("");
  $("idx").innerHTML = s.indices.map((m, i) => m.err ? `<div class="card"><div class="k">${esc(m.n)}</div><p class="note">못 불러왔어요</p></div>` : `<div class="card"><div class="k"><span>${esc(m.n)}</span><span class="num">${m.d}</span></div><div class="v">${fmt(m.v, 2)}</div><div class="c"><span class="${ud(m.d1)}">하루 ${pct(m.d1)}</span><span class="${ud(m.w1)}">1주 ${pct(m.w1)}</span><span class="${ud(m.m1)}">1달 ${pct(m.m1)}</span><span>고점 ${pct(m.fromHi)}</span></div><canvas data-sp="i${i}"></canvas></div>`).join("");
  const groups = [...new Set(s.macro.map((m) => m.g))];
  $("mac").innerHTML = groups.map((g) => `<div class="grp">${esc(g)}</div><div class="grid mac">${s.macro.map((m, i) => [m, i]).filter(([m]) => m.g === g).map(([m, i]) => m.err ? `<div class="card"><div class="k">${esc(m.n)}</div><p class="note" style="margin:0">못 불러왔어요</p></div>` : `<div class="card"><div class="k"><span>${esc(m.n)}</span><span class="num">${m.d}</span></div><div class="v">${fmt(m.v, m.v > 1000 ? 0 : 2)}${esc(m.u === "$" ? "" : m.u)}</div><div class="c"><span class="${ud(m.d1)}">${m.abs ? "직전 대비" : "하루"} ${pct(m.d1, m.abs)}</span>${m.w1 != null ? `<span class="${ud(m.w1)}">1주 ${pct(m.w1)}</span>` : ""}${m.m1 != null ? `<span class="${ud(m.m1)}">1달 ${pct(m.m1)}</span>` : ""}</div><canvas data-sp="m${i}"></canvas><div class="why">${esc(m.why)}</div></div>`).join("")}</div>`).join("");
  requestAnimationFrame(() => $$("[data-sp]").forEach((c) => { const k = c.dataset.sp, m = k[0] === "i" ? s.indices[+k.slice(1)] : s.macro[+k.slice(1)]; if (m?.sp) line(c, m.sp, { color: (m.sp.at(-1) >= m.sp[0]) ? css("--up") : css("--down") }); }));
}
let NF = "all";
function renderNews() {
  const it = NEWS.items.filter((x) => NF === "all" || x.lang === NF);
  $("newsAt").textContent = `${it.length}건 · ${new Date(NEWS.at).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })} 모음`;
  $("news").innerHTML = it.map((x) => `<a href="${esc(x.link)}" target="_blank" rel="noopener"><span class="src">${esc(x.src)}</span><span>${esc(x.title)}</span><span class="t">${x.at ? new Date(x.at).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : ""}</span></a>`).join("") || `<p class="note">아직 모은 기사가 없어요.</p>`;
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-nf]"); if (!b) return; NF = b.dataset.nf; $$("[data-nf]").forEach((x) => x.setAttribute("aria-pressed", x === b)); if (NEWS) renderNews(); });

// ── 오늘의 정리
async function loadBrief(d, force) {
  $("brief").innerHTML = `<p class="note">${force ? "제로(구독 Claude)에게 다시 정리를 맡겼어요… (최대 1시간)" : "불러오는 중… 오늘 첫 정리면 제로(구독 Claude)가 만들어요. 최대 1시간 걸려요."}</p>`;
  try { BRIEF = await api(`op=brief${d ? "&d=" + d : ""}${force ? "&force=1" : ""}`); renderBrief(); }
  catch (e) { $("brief").innerHTML = `<p class="msg no">${e.message === "busy" ? "AI가 바빠요. 잠시 뒤 '다시 정리'를 눌러 주세요." : "정리를 못 만들었어요. '다시 정리'를 눌러 주세요."}</p>`; }
}
function renderBrief() {
  const b = BRIEF;
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  $("bPick").innerHTML = [...new Set([today, ...(b.list || [])])].map((d) => `<option ${d === b.day ? "selected" : ""}>${d}</option>`).join("");
  $("bRe").hidden = b.day && b.day !== today;
  if (b.err) { $("brief").innerHTML = `<p class="msg no">${b.err === "no_key" ? "AI 키가 없어 정리를 못 만들어요." : "이 날짜 정리가 없어요."}</p>`; return; }
  $("bDay").textContent = `${b.day} · ${new Date(b.at).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })} 정리`;
  const li = (a) => (a || []).map((x) => `<li>${esc(x)}</li>`).join("");
  $("brief").innerHTML = `<div class="hl">${esc(b.headline)}</div>
    <div class="two"><div><h3>🇺🇸 미국</h3><div>${esc(b.us?.move)}</div><ul>${li(b.us?.why)}</ul></div><div><h3>🇰🇷 한국</h3><div>${esc(b.kr?.move)}</div><ul>${li(b.kr?.why)}</ul></div></div>
    <div class="two"><div><h3>매크로 포인트</h3><ul>${li(b.macro)}</ul></div><div><h3>전문가·기관이 한 말 <span class="note">헤드라인 기준</span></h3><ul>${(b.experts || []).map((x) => `<li><b>${esc(x.who)}</b> <span class="note">${esc(x.src)}</span> · ${esc(x.said)}</li>`).join("") || "<li class='note'>오늘 헤드라인에서 찾은 발언이 없어요.</li>"}</ul></div></div>
    <div class="verdict"><div class="row"><b>그래서 오늘은</b> <span class="stance ${esc(b.verdict?.stance)}">${esc(b.verdict?.stance)}</span></div><div style="margin-top:4px">${esc(b.verdict?.summary)}</div>${b.verdict?.watch?.length ? `<div class="note" style="margin-top:6px">지켜볼 것: ${b.verdict.watch.map(esc).join(" · ")}</div>` : ""}<div class="note" style="margin-top:6px;font-size:12px">공부용 정리예요. 투자 판단과 책임은 이현님에게 있어요.</div></div>`;
  renderMsToday();
}
$("bPick").onchange = () => loadBrief($("bPick").value);
$("bRe").onclick = () => loadBrief("", true);
function renderMsToday() {
  const said = Object.fromEntries((BRIEF?.masters || []).map((m) => [m.id, m]));
  const names = { buffett: "워런 버핏", lynch: "피터 린치", oneil: "윌리엄 오닐", livermore: "제시 리버모어", dalio: "레이 달리오", druckenmiller: "스탠리 드러켄밀러", kostolany: "앙드레 코스톨라니" };
  $("msToday").innerHTML = Object.keys(LOOK).map((id) => { const m = said[id]; return `<button type="button" class="mcard" data-goto="${id}">${face(id)}<span class="nm">${names[id]} ${m ? `<span class="mood ${esc(m.mood)}">${esc(m.mood)}</span>` : ""}</span><span class="note" style="margin:0">${m ? esc(m.todo || "") : "정리를 기다려요"}</span><span class="say">${m ? esc(m.say) : ""}</span></button>`; }).join("");
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-goto]"); if (!b) return; ls.set("stk-m", b.dataset.goto); showTab("masters"); });

// ── 대가 모의 매매
async function loadMasters(force) {
  if (MV === "ask") { $("mAll").hidden = $("mOne").hidden = true; $("mAsk").hidden = false; loadAsk(); } // 회의실은 계산을 기다리지 않고 바로
  if (BT && !force) return renderMasters();
  $("msRank").innerHTML = `<p class="note">2025년 1월부터 매일 매매를 다시 계산하는 중… (처음엔 20초쯤)</p>`;
  try { const j = await api("op=masters" + (force ? "&force=1" : "")); BT = j; INFO = j.info; renderMasters(); } catch { $("msRank").innerHTML = `<p class="msg no">못 불러왔어요. 새로고침해 주세요.</p>`; }
}
let MV = ls.get("stk-mview", "all");
function renderMNav() {
  $("mNav").innerHTML = `<button type="button" class="dash" data-mv="all" aria-pressed="${MV === "all"}">대가 대시보드</button><button type="button" class="dash" data-mv="ask" aria-pressed="${MV === "ask"}">🗣️ 다 같이 묻기</button>` + INFO.map((m) => { const r = BT.masters[m.id]?.ret; return `<button type="button" data-mv="${m.id}" aria-pressed="${MV === m.id}">${face(m.id)}${esc(m.name)} <b class="num ${MV === m.id ? "" : ud(r)}">${pct(r)}</b></button>`; }).join("");
  $("mAll").hidden = MV !== "all"; $("mOne").hidden = MV === "all" || MV === "ask"; $("mAsk").hidden = MV !== "ask";
}
function setMV(v) { MV = v; ls.set("stk-mview", v); renderMNav(); if (v === "all") renderAll(); else if (v === "ask") loadAsk(); else { renderMaster(v); scrollTo({ top: $("masters").offsetTop - 10, behavior: "smooth" }); } }
document.addEventListener("click", (e) => { const b = e.target.closest("[data-mv]"); if (b) setMV(b.dataset.mv); });
function renderMasters() {
  const sel = MV, list = INFO.map((m) => ({ ...m, ...BT.masters[m.id] })).sort((a, b) => b.ret - a.ret);
  $("btInfo").textContent = `${BT.start} ~ ${BT.upto} · 각자 1억 원 · 종가 체결 · 수수료·세금 0.2%`;
  $("msRank").innerHTML = list.map((m, k) => `<button type="button" class="mcard" data-mm="${m.id}" aria-pressed="${m.id === sel}">${face(m.id)}<span class="nm">${k + 1}위 ${esc(m.name)}</span><span class="rt"><b class="${ud(m.ret)}">${pct(m.ret)}</b> · ${eok(m.value)} · 최대낙폭 ${pct(m.mdd)}</span><span class="say note" style="margin:0">${esc(m.style)}</span></button>`).join("");
  $("bench").textContent = "같은 기간 그냥 들고 있었다면: " + Object.entries(BT.bench || {}).map(([k, v]) => `${k} ${pct(v)}`).join(" · ");
  renderMNav(); if (MV === "ask") renderAll(); else if (MV === "all" || !BT.masters[MV]) { MV = "all"; renderMNav(); renderAll(); } else renderMaster(MV);
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-mm]"); if (b) setMV(b.dataset.mm); });
const hPl = (h) => (h.pl != null && h.pl > -100 ? Math.round(h.won - h.won / (1 + h.pl / 100)) : null);
function mAcctBox(m) {
  const stock = m.hold.reduce((a, h) => a + (h.won || 0), 0), unreal = m.hold.reduce((a, h) => a + (hPl(h) || 0), 0), real = m.realized ?? m.trades.reduce((a, t) => a + (t.pl || 0), 0), tot = m.value || stock + (m.cash || 0), gain = tot - 1e8;
  const c = (k, v, sub, cls = "") => `<div class="card" style="flex:1 1 150px"><div class="k">${k}</div><div class="v ${cls}">${v}</div>${sub ? `<div class="c">${sub}</div>` : ""}</div>`;
  return `<div class="row" style="gap:8px;align-items:stretch">${c("총 평가액", won(tot) + "원", `총 손익 <span class="${ud(gain)}">${gain >= 0 ? "+" : ""}${won(gain)}원 (${pct(m.ret)})</span>`)}${c("보유 주식", won(stock) + "원", `${m.hold.length}종목 · 비중 ${tot ? fmt((stock / tot) * 100, 1) : 0}%`)}${c("보유 평가손익", (unreal >= 0 ? "+" : "") + won(unreal) + "원", stock - unreal ? pct((unreal / (stock - unreal)) * 100) + " (산 값 대비)" : "", ud(unreal))}${c("실현 손익", (real >= 0 ? "+" : "") + won(real) + "원", "판 종목에서 확정된 돈", ud(real))}${c("현금", won(m.cash) + "원", `비중 ${tot ? fmt(((m.cash || 0) / tot) * 100, 1) : 0}%`)}</div>`;
}
function renderMaster(id) {
  const info = INFO.find((m) => m.id === id), m = BT.masters[id]; if (!info || !m) return;
  const said = (BRIEF?.masters || []).find((x) => x.id === id);
  $("mDetail").innerHTML = `<div class="prof">${face(id)}<div><h2 style="margin:0">${esc(info.name)} <span>${esc(info.style)}</span></h2>
      <div class="row" style="margin-top:4px"><span class="big ${ud(m.ret)}">${pct(m.ret)}</span><span class="num">${won(m.value)}원</span><span class="note">현금 ${won(m.cash)}원 · 매매 ${m.nTrades}번 · 최대낙폭 ${pct(m.mdd)}</span></div>
      <p class="note" style="margin:6px 0 0"><b>매매 원칙</b> ${esc(info.rule)}</p>${said ? `<p style="margin:6px 0 0">💬 <b>오늘</b> <span class="mood ${esc(said.mood)}">${esc(said.mood)}</span> ${esc(said.say)}</p>` : ""}</div></div>
    <div class="chat"><h3 style="margin:0;display:flex;gap:8px;align-items:center">${esc(info.name)}에게 물어보기 <span class="note">AI가 이 대가의 원칙으로 답해요</span><button type="button" class="btn y s" id="mcGo" style="margin-left:auto" title="대가 설정·내 계좌·지금까지 대화를 복사해서 Claude 앱(내 구독)에서 바로 이어 말해요">💬 내 Claude에서 이어 말하기</button><button type="button" class="btn g s" id="mcClear">대화 지우기</button></h3><div class="msgs" id="mcMsgs"><p class="note">불러오는 중…</p></div><form class="row" id="mcForm"><input id="mcIn" placeholder="예: 지금 반도체 사도 될까요?" style="flex:1 1 200px" autocomplete="off"><button class="btn y s">보내기</button></form></div>
    <div class="chat" style="background:var(--panel);border:1px solid var(--line)"><h3 style="margin:0">겹쳐 보기 <span class="note">계좌·지수·종목을 첫날 0%로 맞춰 비교 · 마우스를 올리면 그날 수익률 · ▲ 산 날 ▼ 판 날 · 이름을 눌러 켜고 끄기</span></h3>
      <div class="row" id="moCtl"></div><div id="moLeg"></div>
      <div style="position:relative"><canvas id="moCv" style="width:100%;height:340px;display:block;touch-action:none"></canvas><div class="tip" id="moTip" hidden></div></div></div>
    <h3 style="margin-top:14px">계좌 상황 <span class="note">시작 1억 원 · ${esc(BT.upto || "")} 종가 기준</span></h3>${mAcctBox(m)}
    <h3 style="margin-top:14px">지금 들고 있는 것</h3><div class="tw"><table><thead><tr><th>종목</th><th class="r">평단</th><th class="r">현재가</th><th class="r">평가액(원)</th><th class="r">손익(원)</th><th class="r">손익</th><th class="r">비중</th><th>산 날</th></tr></thead><tbody>${m.hold.map((h) => `<tr><td>${esc(h.n)}</td><td class="r">${fmt(h.b)}</td><td class="r">${fmt(h.p)}</td><td class="r">${won(h.won)}</td><td class="r ${ud(h.pl)}">${won(hPl(h))}</td><td class="r ${ud(h.pl)}">${pct(h.pl)}</td><td class="r">${m.value ? fmt((h.won / m.value) * 100, 1) + "%" : "-"}</td><td class="num">${h.since}</td></tr>`).join("") || `<tr><td colspan="8" class="note">전부 현금이에요.</td></tr>`}</tbody></table></div>
    <h3 style="margin-top:14px">매매 일지 <span class="note">${esc(info.name)}에 빙의해서 쓴 이유 · 최근 순</span></h3><div class="tw"><table><thead><tr><th>날짜</th><th>종목</th><th></th><th class="r">가격</th><th class="r">금액(원)</th><th class="r">손익(원)</th><th>이유</th></tr></thead><tbody>${m.trades.map((t) => `<tr><td class="num">${t.d}</td><td>${esc(t.n)}</td><td><span class="chip ${t.side}">${t.side}</span></td><td class="r">${fmt(t.p)}</td><td class="r">${won(t.won)}</td><td class="r ${ud(t.pl)}">${t.pl != null ? won(t.pl) : ""}</td><td style="min-width:240px">${esc(t.why)}</td></tr>`).join("")}</tbody></table></div>`;
  EQD = { days: m.curve.map((c) => c[0]), series: [{ s: id, label: info.name, vals: m.curve.map((c) => c[1]), color: css("--amber") }, { s: "base", label: "시작 1억", vals: m.curve.map(() => 1e8), color: css("--muted"), w: 1, dash: [4, 4], noDot: true, noTip: true }] };

  loadChat(id); MO.id = id; MO.on = null; drawMO();
}




// 모두의 계좌 흐름 + 공통점
const MCOL = { buffett: "#e8590c", lynch: "#2f9e44", oneil: "#1c7ed6", livermore: "#ae3ec9", dalio: "#0ca678", druckenmiller: "#d6336c", kostolany: "#a0522d", zero: "#f2b632" };
let ALLOFF = ls.get("stk-alloff", []), ALLD = null, allR = ls.get("stk-allr", "all"), allIv = ls.get("stk-alliv", "1d");
const ALLR = [["1w", "1주", 7], ["1m", "1달", 31], ["3m", "3달", 92], ["6m", "6달", 183], ["1y", "1년", 366], ["all", "전체", 1e5]];
const mName = (id) => INFO.find((m) => m.id === id)?.name || id;
const whoFaces = (ids) => `<span class="who">${ids.map((id) => `<span title="${esc(mName(id))}">${face(id)}</span>`).join("")}</span>`;
// 대가들 최근 매매 피드 (모의 계좌 전체 합쳐 최신 순)
const AT = { who: "all", side: "all", n: 30 };
function renderAllTrades() {
  if (!BT || !$("atList")) return;
  const nm = Object.fromEntries(INFO.map((m) => [m.id, m.name]));
  const all = INFO.flatMap((m) => (BT.masters[m.id]?.trades || []).map((t) => ({ ...t, mid: m.id }))).sort((a, b) => b.d.localeCompare(a.d) || a.mid.localeCompare(b.mid));
  const rows = all.filter((t) => (AT.who === "all" || t.mid === AT.who) && (AT.side === "all" || t.side === AT.side));
  const last = all[0]?.d, todayN = all.filter((t) => t.d === last).length;
  const pill = (k, v, label) => `<button type="button" class="pill" data-at="${k}:${v}" aria-pressed="${AT[k] === v}">${label}</button>`;
  $("atCtl").innerHTML = pill("side", "all", "전체") + pill("side", "매수", "산 것") + pill("side", "매도", "판 것") + `<span class="note" style="margin:0 6px">|</span>` + pill("who", "all", "모든 대가") + INFO.map((m) => pill("who", m.id, `<span class="atf">${face(m.id)}</span>${esc(m.name)}`)).join("") + (last ? `<span class="note" style="margin-left:8px">가장 최근 ${last} · 그날 ${todayN}건</span>` : "");
  let prev = "";
  $("atList").innerHTML = rows.length ? `<div class="tw"><table><thead><tr><th>날짜</th><th>대가</th><th></th><th>종목</th><th class="r">가격</th><th class="r">금액(원)</th><th class="r">손익(원)</th><th>이유</th></tr></thead><tbody>${rows.slice(0, AT.n).map((t) => { const nd = t.d !== prev; prev = t.d; return `<tr data-mv="${t.mid}" style="cursor:pointer${nd ? ";border-top:2px solid var(--line)" : ""}"><td class="num">${nd ? t.d : ""}</td><td style="white-space:nowrap"><span class="atf">${face(t.mid)}</span>${esc(nm[t.mid] || t.mid)}</td><td><span class="chip ${t.side}">${t.side}</span></td><td>${esc(t.n)} <span class="note">${esc(t.s)}</span></td><td class="r">${fmt(t.p)}</td><td class="r">${won(t.won)}</td><td class="r ${ud(t.pl)}">${t.pl != null ? won(t.pl) : ""}</td><td class="note" style="min-width:200px">${esc(t.why || "")}</td></tr>`; }).join("")}</tbody></table></div>${rows.length > AT.n ? `<button type="button" class="btn g s" data-at="more:1" style="margin-top:8px">더 보기 (${rows.length - AT.n}건 남음)</button>` : ""}` : `<p class="note">조건에 맞는 매매가 없어요.</p>`;
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-at]"); if (!b) return; const [k, v] = b.dataset.at.split(":"); if (k === "more") AT.n += 50; else { AT[k] = v; AT.n = 30; } renderAllTrades(); });
function renderAll() {
  renderAllTrades();
  const ids = INFO.map((m) => m.id), days0 = BT.masters[ids[0]]?.curve.map((c) => c[0]) || [];
  const cut = new Date(Date.parse(days0.at(-1) || Date.now()) - (ALLR.find((r) => r[0] === allR)?.[2] || 1e5) * 864e5).toISOString().slice(0, 10);
  // 기간 자르기 → 단위(일·주·월)로 묶기 → 첫날 0%
  const pick = resample(days0.filter((d) => d >= cut).map((d) => ({ d, c: 0 })), allIv).map((p) => p.d);
  const days = pick.length ? [days0[Math.max(0, days0.indexOf(pick[0]) - 1)], ...pick].filter((d, i, a) => a.indexOf(d) === i) : [];
  const ser = ids.filter((id) => BT.masters[id]).map((id) => { const m = new Map(BT.masters[id].curve), base = m.get(days[0]); return { s: id, label: mName(id), color: MCOL[id] || "#888", vals: days.map((d) => (m.has(d) && base ? (m.get(d) / base - 1) * 100 : null)) }; });
  $("allCtl").innerHTML = `<span class="note">기간</span>` + ALLR.map(([k, n]) => `<button type="button" class="pill" data-allr="${k}" aria-pressed="${k === allR}">${n}</button>`).join("") + `<span class="note" style="margin-left:8px">단위</span>` + IVS.map(([v, n]) => `<button type="button" class="pill" data-alliv="${v}" aria-pressed="${v === allIv}">${n}</button>`).join("");
  $("allLeg").innerHTML = ser.map((x) => { const on = !ALLOFF.includes(x.s), r = x.vals.at(-1); return `<span class="leg${on ? "" : " off"}"><button type="button" class="tg" data-allm="${x.s}" aria-pressed="${on}"><i style="background:${on ? x.color : "var(--line)"}"></i>${esc(x.label)} <b class="num ${ud(r)}">${pct(r2c(r ?? 0))}</b></button></span>`; }).sort((a, b) => 0).join("");
  ALLD = { days, series: ser.filter((x) => !ALLOFF.includes(x.s)) };
  requestAnimationFrame(() => paintChart($("allEq"), $("allTip"), ALLD, null, { pct: true }));
  const C = BT.common; if (!C) { $("common").innerHTML = `<p class="note">다음 모의 매매 계산 때 나와요.</p>`; return; }
  const avgExpo = C.now.filter((x) => x.expo != null), inMkt = avgExpo.filter((x) => x.expo >= 50).length;
  $("common").innerHTML = `<p style="margin:0 0 10px">지금 <b>${avgExpo.length}명 중 ${inMkt}명</b>이 주식을 절반 넘게 들고 있어요. ${avgExpo.sort((a, b) => b.expo - a.expo).map((x) => `${esc(mName(x.id))} ${x.expo}%`).join(" · ")}</p>
  <div class="cm3">
    <div><h3>같이 들고 있는 것</h3><ul>${C.hold.map((h) => `<li>${whoFaces(h.who.map((w) => w.id))} <b>${esc(h.n)}</b> <span class="note">${h.who.length}명 · ${h.who.map((w) => `${esc(mName(w.id))} <span class="${ud(w.pl)}">${pct(w.pl)}</span>`).join(", ")}</span></li>`).join("") || `<li class="note">지금 2명 이상 겹치는 종목이 없어요.</li>`}</ul></div>
    <div><h3>같은 주에 같은 행보</h3><ul>${C.moves.slice(0, 15).map((m) => `<li><span class="num note">${m.d.slice(2).replace(/-/g, ".")}</span> ${whoFaces(m.who)} <b>${esc(m.n)}</b> <span class="chip ${m.side}">${m.side}</span> <span class="note">${m.who.length}명 (${m.who.map(mName).join(", ")})</span></li>`).join("") || `<li class="note">아직 없어요.</li>`}</ul></div>
    <div><h3>한꺼번에 이탈 · 진입</h3><ul>${C.shifts.slice(0, 12).map((x) => `<li><span class="num note">${x.d.slice(2).replace(/-/g, ".")}</span> <b class="${x.kind === "이탈" ? "down" : "up"}">${x.who.length}명 ${x.kind}</b> ${whoFaces(x.who.map((w) => w.id))}<br><span class="note">${x.who.map((w) => `${esc(mName(w.id))} 주식 ${w.from}% → ${w.to}%`).join(" · ")}</span></li>`).join("") || `<li class="note">같은 주에 2명 이상이 주식 비중을 20%p 넘게 바꾼 적이 아직 없어요.</li>`}</ul></div>
  </div>`;
}
document.addEventListener("click", (e) => { const r = e.target.closest("[data-allr],[data-alliv]"); if (r) { if (r.dataset.allr) { allR = r.dataset.allr; ls.set("stk-allr", allR); } else { allIv = r.dataset.alliv; ls.set("stk-alliv", allIv); } renderAll(); } });
document.addEventListener("click", (e) => { const b = e.target.closest("[data-allm]"); if (!b) return; const id = b.dataset.allm; ALLOFF = ALLOFF.includes(id) ? ALLOFF.filter((x) => x !== id) : [...ALLOFF, id]; ls.set("stk-alloff", ALLOFF); renderAll(); });
document.addEventListener("pointermove", (e) => { if (e.target.id === "allEq") paintChart(e.target, $("allTip"), ALLD, e.clientX - e.target.getBoundingClientRect().left, { pct: true }); });
document.addEventListener("pointerout", (e) => { if (e.target.id === "allEq") paintChart(e.target, $("allTip"), ALLD, null, { pct: true }); });


// 대가 한 명 겹쳐 보기: 계좌 + 지수 + 들고 있는 종목(+최근 판 종목), 매수·매도 표시
const MO = { id: null, on: null, r: ls.get("stk-mor", "all"), D: null };
const MOR = [["3m", "3달", 92], ["6m", "6달", 183], ["1y", "1년", 366], ["all", "전체", 1e5]];
const MOIDX = [["^KS11", "코스피"], ["^KQ11", "코스닥"], ["^GSPC", "S&P 500"], ["^IXIC", "나스닥"], ["^SOX", "필라델피아 반도체"], ["^DJI", "다우"]];
async function drawMO() {
  const id = MO.id, m = BT.masters[id]; if (!m || !$("moCv")) return;
  const held = m.hold.map((h) => [h.s, h.n]), sold = [...new Map(m.trades.filter((t) => !m.hold.some((h) => h.s === t.s)).map((t) => [t.s, t.n])).entries()].slice(0, 12);
  const items = [["acct", "계좌", true, "a"], ...MOIDX.map(([s, n]) => [s, n, s === "^GSPC" || s === "^KS11", "i"]), ...held.map(([s, n]) => [s, n, true, "h"]), ...sold.map(([s, n]) => [s, n, false, "s"])];
  MO.items = items;
  if (!MO.on) MO.on = new Set(items.filter((x) => x[2]).map((x) => x[0]));
  const cols = ["#f2b632", "#868e96", "#495057", "#adb5bd", ...PAL.filter((c) => c !== "#f2b632")];
  const colOf = (s) => cols[items.findIndex((x) => x[0] === s) % cols.length];
  $("moCtl").innerHTML = `<span class="note">기간</span>` + MOR.map(([k, n]) => `<button type="button" class="pill" data-mor="${k}" aria-pressed="${k === MO.r}">${n}</button>`).join("");
  const chip = ([s, n]) => { const on = MO.on.has(s); return `<span class="leg${on ? "" : " off"}"><button type="button" class="tg" data-mo="${esc(s)}" aria-pressed="${on}"><i style="background:${on ? colOf(s) : "var(--line)"}"></i>${esc(n)} <b class="num" data-mov="${esc(s)}"></b></button></span>`; };
  const GR = [["a", "계좌"], ["i", "지수"], ["h", "지금 들고 있는 종목 (산 것)"], ["s", "팔았던 종목"]];
  $("moLeg").innerHTML = `<div class="mog-all"><button type="button" class="btn g s" data-mog="*" data-on="1">다 넣기</button><button type="button" class="btn g s" data-mog="*" data-on="0">다 빼기</button></div>` + GR.map(([g, t]) => { const its = items.filter((x) => x[3] === g); if (!its.length) return ""; const all = its.every((x) => MO.on.has(x[0])); return `<div class="mog"><div class="mogh"><b>${t}</b>${g === "a" ? "" : `<button type="button" class="pill" data-mog="${g}" data-on="${all ? 0 : 1}">${all ? "다 빼기" : g === "i" ? "지수 다 넣기" : "종목 다 넣기"}</button>`}</div><div class="row">${its.map(chip).join("")}</div></div>`; }).join("");
  const want = items.filter((x) => MO.on.has(x[0]) && x[0] !== "acct").map((x) => x[0]);
  const got = await Promise.all(want.map((s) => { const k = s + "|2y|1d"; if (!CHC[k]) CHC[k] = api(`op=chart&s=${encodeURIComponent(s)}&r=2y&i=1d`).then((g) => g.rows).catch(() => null); return CHC[k]; }));
  if (MO.id !== id) return;
  const last = m.curve.at(-1)[0], cut = new Date(Date.parse(last) - (MOR.find((r) => r[0] === MO.r)?.[2] || 1e5) * 864e5).toISOString().slice(0, 10), from = cut > BT.start ? cut : BT.start;
  const src = { acct: m.curve.map(([d, v]) => ({ d, c: v })) }; want.forEach((s, i) => (src[s] = got[i] || []));
  const days = [...new Set(Object.values(src).flatMap((rs) => rs.map((p) => p.d)))].filter((d) => d >= from && d <= last).sort();
  const series = Object.entries(src).filter(([s]) => MO.on.has(s)).map(([s, rs]) => { const mp = new Map(rs.map((p) => [p.d, p.c])); let lastV = null, base = null; const vals = days.map((d) => { if (mp.has(d)) lastV = mp.get(d); if (lastV == null) return null; base ??= lastV; return (lastV / base - 1) * 100; }); return { s, label: items.find((x) => x[0] === s)[1], vals, color: colOf(s), w: s === "acct" ? 3 : 1.8 }; });
  const marks = m.trades.filter((t) => t.d >= from && MO.on.has(t.s)).map((t) => ({ s: t.s, d: t.d, side: t.side, label: t.n }));
  MO.D = { days, series, marks }; paintChart($("moCv"), $("moTip"), MO.D, null, { pct: true, cross: true });
  series.forEach((x) => { const el = document.querySelector(`[data-mov="${CSS.escape(x.s)}"]`), v = x.vals.at(-1); if (el) { el.textContent = pct(v); el.className = "num " + ud(v); } });
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-mo],[data-mor],[data-mog]"); if (!b) return; if (b.dataset.mog) { const g = b.dataset.mog, on = b.dataset.on === "1"; (MO.items || []).filter((x) => g === "*" ? x[3] !== "a" : x[3] === g).forEach((x) => on ? MO.on.add(x[0]) : MO.on.delete(x[0])); } else if (b.dataset.mor) { MO.r = b.dataset.mor; ls.set("stk-mor", MO.r); } else { const s = b.dataset.mo; MO.on.has(s) ? MO.on.delete(s) : MO.on.add(s); } drawMO(); });
document.addEventListener("pointermove", (e) => { if (e.target.id === "moCv") paintChart(e.target, $("moTip"), MO.D, e.clientX - e.target.getBoundingClientRect().left, { pct: true, cross: true }); });
document.addEventListener("pointerout", (e) => { if (e.target.id === "moCv") paintChart(e.target, $("moTip"), MO.D, null, { pct: true, cross: true }); });

// 대가 채팅방
let MC = { id: null, hist: [] };
const mdText = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>");
function renderChat(pending) {
  const box = $("mcMsgs"); if (!box) return;
  box.innerHTML = MC.hist.map((m) => `<div class="bub ${m.role === "user" ? "me" : "them"}">${mdText(m.content)}</div>`).join("") + (pending ? `<div class="bub them note">제로(구독 Claude)가 처리하면 여기 떠요 (최대 1시간). 바로 대화하려면 아래 '내 Claude에서 이어 말하기'를 눌러요.</div>` : "") || `<p class="note">궁금한 걸 물어보세요. 오늘 시장 정리, 이 대가의 모의 계좌, 내 보유 종목을 알고 답해요.</p>`;
  box.scrollTop = box.scrollHeight;
}
async function loadChat(id) { MC = { id, hist: [] }; try { const j = await api("op=mchat&id=" + id); if (MC.id === id) { MC.hist = j.hist; renderChat(); } } catch { renderChat(); } }
// 바로 대화하고 싶을 때: 대가 설정·계좌·지금까지 대화를 복사해 Claude 앱(내 구독)에서 이어 말하기
document.addEventListener("click", async (e) => {
  if (e.target.id !== "mcGo") return; const id = MC.id; if (!id) return; const b = e.target, o = b.textContent; b.disabled = true;
  try {
    const j = await api(`op=mchat&id=${id}&ctx=1`), t = $("mcIn").value.trim();
    const txt = `${j.system}\n\n${j.hist?.length ? "지금까지 우리 대화:\n" + j.hist.map((m) => `${m.role === "user" ? "이현" : "대가"}: ${m.content}`).join("\n") + "\n\n" : ""}위 역할 그대로 이어서 대화해 주세요. ${t ? "제 질문: " + t : "먼저 오늘 제 계좌를 보고 한마디 해 주세요."}`;
    await navigator.clipboard.writeText(txt); window.open("https://claude.ai/new", "_blank", "noopener");
    b.textContent = "복사했어요. 열린 Claude 창에 붙여넣기 하세요";
  } catch { b.textContent = "복사하지 못했어요"; }
  setTimeout(() => { b.textContent = o; b.disabled = false; }, 4000);
});
document.addEventListener("submit", async (e) => {
  if (e.target.id !== "mcForm") return; e.preventDefault();
  const inp = $("mcIn"), t = inp.value.trim(), id = MC.id; if (!t || !id) return;
  inp.value = ""; MC.hist.push({ role: "user", content: t }); renderChat(true); inp.disabled = true;
  try { const j = await api("", { op: "mchat", id, text: t }); if (MC.id === id) { MC.hist = j.hist; renderChat(); } }
  catch { MC.hist.push({ role: "assistant", content: "(답을 못 받았어요. 다시 보내 주세요.)" }); renderChat(); }
  inp.disabled = false; inp.focus();
});
document.addEventListener("click", async (e) => { if (e.target.id !== "mcClear") return; if (e.target.dataset.sure !== "1") { e.target.dataset.sure = "1"; e.target.textContent = "한 번 더 누르면 지워요"; return; } await api("", { op: "mchat", id: MC.id, clear: 1 }).catch(() => {}); MC.hist = []; renderChat(); e.target.dataset.sure = ""; e.target.textContent = "대화 지우기"; });

// 대가 계좌 흐름 차트 (날짜·금액 축, 십자선)
let EQD = null;
const eqFmt = (v) => (v / 1e8).toFixed(Math.abs(v) >= 1e9 ? 1 : 2) + "억";
const paintEq = (hover) => paintChart($("eq"), $("eqTip"), EQD, hover, { fmt: eqFmt, cross: true, tipFmt: (v) => won(v) + "원 (" + pct((v / 1e8 - 1) * 100) + ")" });
document.addEventListener("pointermove", (e) => { if (e.target.id === "eq") paintEq(e.clientX - e.target.getBoundingClientRect().left); });
document.addEventListener("pointerout", (e) => { if (e.target.id === "eq") paintEq(); });

// ── 매크로: 세계 지수 표 + 겹쳐 보기
const PAL = ["#e8590c", "#1c7ed6", "#2f9e44", "#ae3ec9", "#f2b632", "#0ca678", "#d6336c", "#495057", "#5c7cfa", "#a9e34b"];
let WD = null, wReg = ls.get("stk-wreg", "전체"), wSort = null, STAR = ls.get("stk-star", []), MINE = ls.get("stk-mine", []);
// 겹쳐 보기 목록: CMPL = 목록(켜고 끌 수 있음), CMP = 지금 켜진 것
const REC = { "^KS11": "코스피", "^KQ11": "코스닥", "^GSPC": "S&P 500", "^IXIC": "나스닥", "^SOX": "필라델피아 반도체", "^DJI": "다우", "^N225": "닛케이 225", "^HSI": "홍콩 항셍", "000001.SS": "상해종합", "^GDAXI": "독일 DAX", "^TNX": "미국 10년물 금리", "DX-Y.NYB": "달러 인덱스", "KRW=X": "원/달러 환율", "^VIX": "VIX 공포지수", "GC=F": "금", "CL=F": "WTI 유가", "HG=F": "구리", "BTC-USD": "비트코인", "005930.KS": "삼성전자", "000660.KS": "SK하이닉스", "NVDA": "엔비디아", "AAPL": "애플", "MSFT": "마이크로소프트", "TSLA": "테슬라" };
const PRESETS = [
  ["한·미 대표 지수", ["^KS11", "^GSPC", "^IXIC"]], ["세계 증시 한판", ["^GSPC", "^KS11", "^N225", "^HSI", "^GDAXI"]], ["반도체 사이클", ["^SOX", "NVDA", "005930.KS", "000660.KS"]],
  ["금리 vs 성장주", ["^TNX", "^IXIC"]], ["달러 vs 한국 증시", ["DX-Y.NYB", "KRW=X", "^KS11"]], ["안전자산 vs 위험자산", ["GC=F", "BTC-USD", "^GSPC"]],
  ["공포와 주가", ["^VIX", "^GSPC"]], ["경기 신호 (구리·유가)", ["HG=F", "CL=F", "^GSPC"]], ["빅테크", ["AAPL", "MSFT", "NVDA", "TSLA"]],
];
let CMP = ls.get("stk-cmp", ["^KS11", "^GSPC", "^IXIC", "^N225"]), cmpR = ls.get("stk-cmpr", "1y"), IV = ls.get("stk-iv", "1d");
let CMPL = ls.get("stk-cmpl", null) || [...new Set([...CMP, "^SOX", "^TNX", "DX-Y.NYB", "KRW=X", "^VIX", "GC=F", "BTC-USD", "005930.KS", "NVDA"])];
const saveCmp = () => { ls.set("stk-cmp", CMP); ls.set("stk-cmpl", CMPL); };
const colorOf = (s) => PAL[Math.max(0, CMPL.indexOf(s)) % PAL.length];
const IVS = [["1d", "일"], ["1wk", "주"], ["1mo", "월"]];
const ivPills = (k) => `<span class="note" style="margin-left:8px">단위</span>` + IVS.map(([v, n]) => `<button type="button" class="pill" data-iv="${v}" aria-pressed="${v === IV}">${n}</button>`).join("");
const CHC = {}; // 차트 캐시 sym|range|단위 → rows
const REGS = ["전체", "★ 관심", "미국", "한국", "아시아", "유럽", "기타", "매크로"];
async function loadWorld(force) {
  renderCmpCtl(); drawCmp();
  if (!SNAP) { try { SNAP = await api("op=snap"); } catch {} }
  if (!$("big").children.length) renderBig();
  if (WD && !force) return renderWorld();
  try {
    const [w, sn] = await Promise.all([api("op=world&x=" + encodeURIComponent(MINE.join(",")) + (force ? "&force=1" : "")), SNAP ? Promise.resolve(SNAP) : api("op=snap")]);
    WD = { rows: [...w.mine, ...w.rows], macro: (sn.macro || []).map((m) => ({ ...m, r: "매크로" })), at: w.at };
    $("wAt").textContent = new Date(w.at).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" }) + " 기준";
    renderWorld(); renderCmpCtl(); drawCmp();
  } catch { $("wBody").innerHTML = `<tr><td colspan="12" class="note">못 불러왔어요. 잠시 뒤 다시 열어 주세요.</td></tr>`; }
}
const nameOf = (sym) => [...(WD?.rows || []), ...(WD?.macro || [])].find((r) => r.s === sym)?.n || REC[sym] || sym;
function renderWorld() {
  $("wReg").innerHTML = REGS.map((r) => `<button type="button" class="pill" data-wreg="${r}" aria-pressed="${r === wReg}">${r}</button>`).join("");
  const all = [...WD.rows, ...WD.macro];
  let list = wReg === "전체" ? all : wReg === "★ 관심" ? all.filter((r) => STAR.includes(r.s) || r.r === "내 관심") : all.filter((r) => r.r === wReg);
  const secs = wSort ? [["", [...list].sort((a, b) => wSort.k === "n" ? a.n.localeCompare(b.n) * wSort.d : ((b[wSort.k] ?? -1e9) - (a[wSort.k] ?? -1e9)) * wSort.d)]]
    : [...new Set(list.map((r) => (STAR.includes(r.s) ? "★ 관심" : r.r)))].sort((a, b) => (a === "★ 관심" ? -1 : b === "★ 관심" ? 1 : 0)).map((g) => [g, list.filter((r) => (STAR.includes(r.s) ? "★ 관심" : r.r) === g)]);
  const c = (v, abs) => `<td class="r ${ud(v)}">${pct(v, abs)}</td>`;
  $("wBody").innerHTML = secs.map(([g, rs]) => (g ? `<tr class="sec"><td colspan="12">${esc(g)}</td></tr>` : "") + rs.map((r) => {
    const can = !r.abs; // FRED 지표는 겹쳐 보기 불가
    return `<tr><td>${can ? `<button type="button" class="ic" data-cmp="${esc(r.s)}" aria-pressed="${CMP.includes(r.s)}" aria-label="겹쳐 보기">${CMP.includes(r.s) ? "☑" : "☐"}</button>` : ""}</td><td><button type="button" class="ic" data-star="${esc(r.s)}" aria-pressed="${STAR.includes(r.s)}" aria-label="관심">${STAR.includes(r.s) ? "★" : "☆"}</button></td>
      <td><b>${esc(r.n)}</b>${r.r === "내 관심" ? ` <button type="button" class="ic" data-mdel="${esc(r.s)}" aria-label="빼기">✕</button>` : ""}<br><span class="note num">${esc(r.s)}${r.d ? " · " + r.d.slice(5) : ""}</span></td>
      ${r.err ? `<td colspan="9" class="note">못 불러왔어요</td>` : `<td class="r">${fmt(r.v, r.v > 1000 ? 0 : 2)}${r.u && r.u !== "$" ? esc(r.u) : ""}</td>${c(r.d1, r.abs)}${c(r.w1)}${c(r.m1)}${c(r.m3)}${c(r.ytd)}${c(r.y1)}${c(r.fromHi)}<td><canvas data-wsp="${esc(r.s)}"></canvas></td>`}</tr>`;
  }).join("")).join("") || `<tr><td colspan="12" class="note">여기엔 아직 없어요. ☆을 눌러 관심에 넣어 보세요.</td></tr>`;
  $$("th[data-ws]").forEach((th) => { th.textContent = th.textContent.replace(/ [▲▼]$/, "") + (wSort?.k === th.dataset.ws ? (wSort.d > 0 ? " ▼" : " ▲") : ""); });
  requestAnimationFrame(() => $$("[data-wsp]").forEach((cv) => { const r = all.find((x) => x.s === cv.dataset.wsp); if (r?.sp) line(cv, r.sp, { color: r.sp.at(-1) >= r.sp[0] ? css("--up") : css("--down") }); }));
}
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-wreg],[data-star],[data-cdel],[data-cmp],[data-mdel],th[data-ws],[data-cmpr],[data-preset],[data-iv]"); if (!t) return;
  if (t.dataset.wreg) { wReg = t.dataset.wreg; ls.set("stk-wreg", wReg); renderWorld(); }
  else if (t.dataset.star) { const s = t.dataset.star; STAR = STAR.includes(s) ? STAR.filter((x) => x !== s) : [...STAR, s]; ls.set("stk-star", STAR); renderWorld(); }
  else if (t.dataset.cmp) { const s = t.dataset.cmp; if (CMP.includes(s)) CMP = CMP.filter((x) => x !== s); else { CMP = [...CMP, s].slice(-10); if (!CMPL.includes(s)) CMPL.push(s); } saveCmp(); if (WD) renderWorld(); renderCmpCtl(); drawCmp(); }
  else if (t.dataset.cdel) { const s = t.dataset.cdel; CMPL = CMPL.filter((x) => x !== s); CMP = CMP.filter((x) => x !== s); saveCmp(); if (WD) renderWorld(); renderCmpCtl(); drawCmp(); }
  else if (t.dataset.mdel) { MINE = MINE.filter((x) => x !== t.dataset.mdel); ls.set("stk-mine", MINE); WD.rows = WD.rows.filter((r) => r.s !== t.dataset.mdel); renderWorld(); }
  else if (t.dataset.ws) { const k = t.dataset.ws; wSort = wSort?.k === k ? (wSort.d > 0 ? { k, d: -1 } : null) : { k, d: 1 }; renderWorld(); }
  else if (t.dataset.cmpr) { cmpR = t.dataset.cmpr; ls.set("stk-cmpr", cmpR); renderCmpCtl(); drawCmp(); }
  else if (t.dataset.preset) { const [, list] = PRESETS[+t.dataset.preset]; list.forEach((x) => { if (!CMPL.includes(x)) CMPL.push(x); }); CMP = [...list]; saveCmp(); if (WD) renderWorld(); renderCmpCtl(); drawCmp(); }
  else if (t.dataset.iv) { IV = t.dataset.iv; ls.set("stk-iv", IV); renderCmpCtl(); drawCmp(); renderBig(); }
});
$("wAdd").onsubmit = async (e) => {
  e.preventDefault(); const raw = $("wSym").value.trim(); if (!raw) return; $("wMsg").textContent = "찾는 중…";
  try { const r = await api("op=sym&s=" + encodeURIComponent(raw)); if (!MINE.includes(r.sym)) MINE.push(r.sym); ls.set("stk-mine", MINE); if (!STAR.includes(r.sym)) { STAR.push(r.sym); ls.set("stk-star", STAR); } $("wSym").value = ""; $("wMsg").textContent = `${r.name || r.sym} 더했어요.`; WD = null; loadWorld(); }
  catch { $("wMsg").textContent = "그 코드를 못 찾았어요. 야후 파이낸스 코드로 적어 주세요."; }
};
const RANGES = [["1mo", "1달"], ["3mo", "3달"], ["6mo", "6달"], ["1y", "1년"], ["2y", "2년"], ["5y", "5년"], ["10y", "10년"], ["max", "전체"]];
function renderCmpCtl() {
  $("cmpRange").innerHTML = RANGES.map(([k, n]) => `<button type="button" class="pill" data-cmpr="${k}" aria-pressed="${k === cmpR}">${n}</button>`).join("") + ivPills();
  $("cmpPre").innerHTML = `<span class="note">추천 묶음</span>` + PRESETS.map(([n], i) => `<button type="button" class="pill" data-preset="${i}">${esc(n)}</button>`).join("");
  $("cmpLeg").innerHTML = CMPL.map((s) => { const on = CMP.includes(s); return `<span class="leg${on ? "" : " off"}"><button type="button" class="tg" data-cmp="${esc(s)}" aria-pressed="${on}" title="켜기/끄기"><i style="background:${on ? colorOf(s) : "var(--line)"}"></i>${esc(nameOf(s))} <b class="num" data-lv="${esc(s)}"></b></button><button type="button" data-cdel="${esc(s)}" aria-label="목록에서 빼기">✕</button></span>`; }).join("") || `<span class="note">추천 묶음을 누르거나 아래 표에서 ☐를 눌러 더하세요.</span>`;
  const rest = Object.keys(REC).filter((s) => !CMPL.includes(s));
  $("cmpAdd").innerHTML = `<option value="">+ 추천 차트 더하기</option>` + rest.map((s) => `<option value="${esc(s)}">${esc(REC[s])}</option>`).join("");
}
let CMPD = null, EVT = null, EVTL = false;
// 차트에 찍을 큰 사건 (AI 정리 + 일별 DB)
let EVON = ls.get("stk-cmpev", true);
async function loadEvents(n = 0) { if (EVTL && !n) return; EVTL = true; try { const j = await api("op=events"); EVT = j.list || []; if (CMPD) { CMPD = { ...CMPD, events: EVON ? EVT : null }; paintCmp(); } evBtn(j.missing); if (j.missing && n < 3) loadEvents(n + 1); } catch { EVTL = false; } }
function evBtn(miss) { const b = $("cmpEv"); if (!b) return; b.setAttribute("aria-pressed", EVON); b.innerHTML = `<b style="color:var(--up)">●</b><b style="color:var(--down)">●</b> 큰 사건 ${EVON ? "켜짐" : "꺼짐"}${EVT ? ` <span class="note">${EVT.length}개${miss ? " · 더 만드는 중…" : ""}</span>` : ""}`; }
document.addEventListener("click", (e) => { if (!e.target.closest("#cmpEv")) return; EVON = !EVON; ls.set("stk-cmpev", EVON); evBtn(); if (CMPD) { CMPD = { ...CMPD, events: EVON ? EVT : null }; paintCmp(); } });
$("cmpAdd").onchange = (e) => { const s = e.target.value; if (!s) return; if (!CMPL.includes(s)) CMPL.push(s); if (!CMP.includes(s)) CMP = [...CMP, s].slice(-10); saveCmp(); renderCmpCtl(); drawCmp(); };
async function drawCmp() {
  const want = [...CMP], r = cmpR, iv = IV;
  const got = await Promise.all(want.map(async (s) => { const k = s + "|" + r + "|" + iv; if (!CHC[k]) CHC[k] = api(`op=chart&s=${encodeURIComponent(s)}&r=${r}&i=${iv}`).then((g) => g.rows).catch(() => null); return CHC[k]; }));
  if (r !== cmpR || iv !== IV || want.join() !== CMP.join()) return; // 그새 바뀜
  const days = [...new Set(got.flatMap((g) => (g || []).map((p) => p.d)))].sort();
  const series = got.map((g, i) => {
    if (!g?.length) return null; const m = new Map(g.map((p) => [p.d, p.c])); let last = null, base = null;
    const vals = days.map((d) => { if (m.has(d)) last = m.get(d); if (last == null) return null; if (base == null) base = last; return (last / base - 1) * 100; });
    return { s: want[i], vals, color: colorOf(want[i]) };
  }).filter(Boolean);
  CMPD = { days, series, events: EVON ? EVT : null }; paintCmp(); if (!EVT) loadEvents(); evBtn();
  series.forEach((x) => { const el = document.querySelector(`[data-lv="${CSS.escape(x.s)}"]`); const v = x.vals.at(-1); if (el) { el.textContent = pct(v); el.className = "num " + ud(v); } });
}
// 큰 차트 그리기 (D = {days, series:[{s, vals, color}]}, opt.pct면 % 축)
// 모든 큰 차트 공통: 휠 = 확대/축소, 끌기 = 옆으로 이동, 더블클릭 = 처음대로 (키움처럼)
function paintChart(cnv, tip, D, hover, opt = {}) {
  if (!cnv || !D) return;
  if (cnv._D !== D) { const same = cnv._D && cnv._D.days.length === D.days.length && cnv._D.days[0] === D.days[0]; cnv._D = D; if (!same) cnv._vw = null; }
  cnv._tip = tip; cnv._opt = opt;
  if (!cnv._zoomOn) zoomable(cnv);
  const n = D.days.length, v = cnv._vw || { a: 0, b: n - 1 };
  const a = Math.max(0, Math.min(v.a, n - 2)), b = Math.min(n - 1, Math.max(v.b, a + 1));
  const V = a === 0 && b === n - 1 ? D : { ...D, days: D.days.slice(a, b + 1), series: D.series.map((s) => ({ ...s, vals: s.vals.slice(a, b + 1) })), marks: (D.marks || []).filter((m) => m.d >= D.days[a] && m.d <= D.days[b]) };
  paintCore(cnv, tip, V, hover, opt, hover != null ? cnv._hy : null);
  if (cnv._hint) cnv._hint.hidden = a === 0 && b === n - 1;
}
function zoomable(cnv) {
  cnv._zoomOn = true; cnv.style.cursor = "crosshair"; cnv.style.touchAction = "pan-y";
  const W = () => cnv.getBoundingClientRect().width, redraw = (hx) => paintChart(cnv, cnv._tip, cnv._D, hx, cnv._opt);
  const view = () => cnv._vw || { a: 0, b: cnv._D.days.length - 1 };
  const hint = document.createElement("button"); hint.type = "button"; hint.className = "zreset"; hint.textContent = "전체 보기"; hint.hidden = true; hint.onclick = () => { cnv._vw = null; redraw(); };
  if (cnv.parentElement && getComputedStyle(cnv.parentElement).position === "static") cnv.parentElement.style.position = "relative";
  cnv.parentElement?.appendChild(hint); cnv._hint = hint;
  cnv.addEventListener("wheel", (e) => { if (!cnv._D) return; e.preventDefault(); const n = cnv._D.days.length, v = view(), span = v.b - v.a, f = (e.offsetX - 6) / Math.max(1, W() - 50), c = v.a + span * Math.max(0, Math.min(1, f)); let ns = Math.round(span * (e.deltaY > 0 ? 1.2 : 1 / 1.2)); if (ns === span) ns += e.deltaY > 0 ? 1 : -1; ns = Math.max(5, Math.min(n - 1, ns)); let na = Math.round(c - ns * f); na = Math.max(0, Math.min(n - 1 - ns, na)); cnv._vw = { a: na, b: na + ns }; redraw(e.offsetX); }, { passive: false });
  let drag = null;
  cnv.addEventListener("pointerdown", (e) => { if (!cnv._D || e.pointerType === "touch") return; drag = { x: e.clientX, v: view() }; cnv.setPointerCapture(e.pointerId); cnv.style.cursor = "grabbing"; });
  cnv.addEventListener("pointermove", (e) => { cnv._hy = e.offsetY; if (drag) { const n = cnv._D.days.length, span = drag.v.b - drag.v.a, sh = Math.round(((drag.x - e.clientX) / Math.max(1, W() - 50)) * span); const na = Math.max(0, Math.min(n - 1 - span, drag.v.a + sh)); cnv._vw = { a: na, b: na + span }; } redraw(e.offsetX); });
  const up = () => { drag = null; cnv.style.cursor = "crosshair"; };
  cnv.addEventListener("pointerup", up); cnv.addEventListener("pointercancel", up);
  cnv.addEventListener("pointerleave", () => { cnv._hy = null; if (!drag) redraw(); });
  cnv.addEventListener("dblclick", () => { cnv._vw = null; redraw(); });
}
function paintCore(cnv, tip, D, hover, opt = {}, hy = null) {
  if (!D || !cnv.offsetWidth) return;
  const r = cnv.getBoundingClientRect(), dpr = devicePixelRatio || 1, W = r.width, H = r.height; cnv.width = W * dpr; cnv.height = H * dpr;
  const x = cnv.getContext("2d"); x.scale(dpr, dpr); x.clearRect(0, 0, W, H);
  const all = D.series.flatMap((s) => s.vals.filter((v) => v != null)); if (!all.length) return;
  let lo = Math.min(...all, ...(opt.pct ? [0] : [])), hi = Math.max(...all, ...(opt.pct ? [0] : [])); const pd = (hi - lo) * 0.06 || Math.abs(hi) * 0.01 || 1; lo -= pd; hi += pd;
  const fy = opt.fmt || ((v) => (opt.pct ? (v > 0 ? "+" : "") + v + "%" : fmt(v, Math.abs(v) >= 1000 ? 0 : Math.abs(v) >= 10 ? 1 : 2)));
  x.font = "11px " + css("--mono"); const R = Math.max(40, x.measureText(fy(hi)).width + 12), L = 6, T = 10, B = 22, n = D.days.length;
  const X = (i) => L + (i / Math.max(1, n - 1)) * (W - L - R), Y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  x.fillStyle = css("--muted"); x.strokeStyle = css("--line"); x.lineWidth = 1;
  const raw = (hi - lo) / 5, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => s >= raw);
  for (let g = Math.ceil(lo / step) * step; g <= hi; g += step) { const v = +g.toPrecision(10), y = Y(v); x.setLineDash(opt.pct && v === 0 ? [] : [3, 3]); x.globalAlpha = opt.pct && v === 0 ? 1 : 0.6; x.beginPath(); x.moveTo(L, y); x.lineTo(W - R, y); x.stroke(); x.globalAlpha = 1; x.fillText(fy(v), W - R + 6, y + 4); }
  x.setLineDash([]);
  [0, Math.floor(n / 2), n - 1].forEach((i, k) => { const d = D.days[i]; if (!d) return; const tx = d.slice(2).replace(/-/g, "."), w = x.measureText(tx).width; x.fillText(tx, k === 0 ? L : k === 2 ? W - R - w : X(i) - w / 2, H - 6); });
  D.series.forEach((s) => { x.strokeStyle = s.color; x.lineWidth = s.w || 2; if (s.dash) x.setLineDash(s.dash); x.beginPath(); let on = false; s.vals.forEach((v, i) => { if (v == null) return; on ? x.lineTo(X(i), Y(v)) : x.moveTo(X(i), Y(v)); on = true; }); x.stroke(); x.setLineDash([]); });
  // 매수▲·매도▼ 표시
  if (D.marks?.length) { const di = new Map(D.days.map((d, i) => [d, i])); D.marks.forEach((m) => { const se = D.series.find((z) => z.s === m.s), i = di.get(m.d); if (!se || i == null || se.vals[i] == null) return; const px_ = X(i), py = Y(se.vals[i]); x.fillStyle = m.side === "매수" ? css("--up") : css("--down"); x.strokeStyle = css("--panel"); x.lineWidth = 1.5; x.beginPath(); if (m.side === "매수") { x.moveTo(px_, py + 4); x.lineTo(px_ - 6, py + 14); x.lineTo(px_ + 6, py + 14); } else { x.moveTo(px_, py - 4); x.lineTo(px_ - 6, py - 14); x.lineTo(px_ + 6, py - 14); } x.closePath(); x.fill(); x.stroke(); }); }
  // 큰 사건 동그라미: 좋음 빨강, 나쁨 파랑
  const EV = [];
  if (D.events?.length && n > 1) { const s0 = D.series.find((z) => z.vals.some((v) => v != null)); D.events.forEach((e) => { if (e.d < D.days[0] || e.d > D.days[n - 1]) return; let k = D.days.findIndex((d) => d >= e.d); if (k < 0) return; let v = s0?.vals[k]; for (let j = k; v == null && j >= 0; j--) v = s0?.vals[j]; const ex = X(k), ey = v != null ? Y(v) : T + 8; EV.push({ ...e, k, ex, ey }); });
    EV.forEach((e) => { x.fillStyle = e.g === "좋음" ? css("--up") : css("--down"); x.strokeStyle = css("--panel"); x.lineWidth = 2; x.beginPath(); x.arc(e.ex, e.ey, 6, 0, 7); x.fill(); x.stroke(); }); }
  if (hover == null) { if (tip) tip.hidden = true; return; }
  let i = Math.max(0, Math.min(n - 1, Math.round(((hover - L) / (W - L - R)) * (n - 1))));
  const near = EV.filter((e) => Math.abs(e.ex - hover) <= 7 && (hy == null || Math.abs(e.ey - hy) <= 14)); if (near.length) i = near[0].k;
  // 키움식 십자선: 세로는 그 날짜, 가로는 마우스 높이. 오른쪽에 그 값, 아래에 날짜
  const yy = hy != null && hy >= T && hy <= H - B ? hy : opt.cross && D.series[0].vals[i] != null ? Y(D.series[0].vals[i]) : null;
  x.strokeStyle = css("--muted"); x.lineWidth = 1; x.setLineDash([4, 3]); x.beginPath(); x.moveTo(X(i), T); x.lineTo(X(i), H - B); x.stroke();
  if (yy != null) { x.beginPath(); x.moveTo(L, yy); x.lineTo(W - R, yy); x.stroke(); }
  x.setLineDash([]);
  if (yy != null) { const v = lo + (1 - (yy - T) / (H - T - B)) * (hi - lo), lb = fy(opt.pct ? Math.round(v * 100) / 100 : +v.toPrecision(6)), lw = x.measureText(lb).width + 8; x.fillStyle = css("--board"); x.fillRect(W - R + 2, yy - 9, lw, 18); x.fillStyle = css("--on-board"); x.fillText(lb, W - R + 6, yy + 4); }
  { const dl = D.days[i] + (hy != null ? " (" + "일월화수목금토"[new Date(D.days[i] + "T00:00:00Z").getUTCDay()] + ")" : ""), dw = x.measureText(dl).width + 8, dx = Math.min(W - R - dw, Math.max(L, X(i) - dw / 2)); x.fillStyle = css("--board"); x.fillRect(dx, H - B + 3, dw, 17); x.fillStyle = css("--on-board"); x.fillText(dl, dx + 4, H - 7); }
  D.series.forEach((s) => { const v = s.vals[i]; if (v == null || s.noDot) return; x.fillStyle = s.color; x.beginPath(); x.arc(X(i), Y(v), 3.5, 0, 7); x.fill(); });
  if (!tip) return;
  const evs = (D.marks || []).filter((m) => m.d === D.days[i] && D.series.some((z) => z.s === m.s));
  const evN = EV.filter((e) => e.k === i);
  tip.innerHTML = `<div>${D.days[i]}</div>` + evN.map((e) => `<div class="evt ${e.g === "좋음" ? "up" : "down"}"><b>${e.g === "좋음" ? "●" : "●"} ${esc(e.d.slice(2).replace(/-/g, "."))} ${esc(e.t)}</b><br><span>${esc(e.w)}</span></div>`).join("") + evs.map((m) => `<div><b class="${m.side === "매수" ? "up" : "down"}">${m.side === "매수" ? "▲" : "▼"} ${esc(m.label)} ${m.side}</b></div>`).join("") + D.series.filter((s) => !s.noTip).map((s) => [s, s.vals[i]]).sort((a, b) => (b[1] ?? -1e9) - (a[1] ?? -1e9)).map(([s, v]) => `<div><span style="color:${s.color}">●</span> ${esc(s.label || nameOf(s.s))} <span class="${opt.pct ? ud(v) : ""}">${opt.pct ? pct(v) : (opt.tipFmt || fy)(v)}</span></div>`).join("");
  tip.hidden = false; const tw = tip.offsetWidth; tip.style.left = Math.max(0, X(i) + 12 + tw > W ? X(i) - tw - 12 : X(i) + 12) + "px";
}
const paintCmp = (hover) => paintChart($("cmp"), $("cmpTip"), CMPD, hover, { pct: true });
$("cmp").addEventListener("pointermove", (e) => paintCmp(e.clientX - $("cmp").getBoundingClientRect().left));
$("cmp").addEventListener("pointerleave", () => paintCmp());
addEventListener("resize", () => { if (!$("macro").hidden) paintCmp(); });


// ── 대시보드 지표 크게 보기
let bigR = ls.get("stk-bigr", "1y"); const BIGD = {};
const FROM = { "3mo": 92, "6mo": 183, "1y": 366, "2y": 731, "5y": 1827, "10y": 3653, "max": 36500 };
// 주·월 단위로 묶기 (그 주·달의 마지막 값)
const resample = (rows, iv) => { if (iv === "1d") return rows; const key = (d) => (iv === "1mo" ? d.slice(0, 7) : (() => { const t = new Date(d + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7)); return t.toISOString().slice(0, 10); })()); const m = new Map(); rows.forEach((p) => m.set(key(p.d), p)); return [...m.values()]; };
async function rowsOf(m, r, iv) {
  const k = m.s + "|" + r + "|" + (m.abs ? "f" : iv);
  if (!CHC[k]) CHC[k] = (m.abs ? api(`op=fred&id=${encodeURIComponent(m.s)}&from=${new Date(Date.now() - (Math.min(FROM[r], 9000) + (m.yoy ? 400 : 0)) * 864e5).toISOString().slice(0, 10)}${m.yoy ? "&yoy=1" : ""}`) : api(`op=chart&s=${encodeURIComponent(m.s)}&r=${r}&i=${iv}`)).then((g) => g.rows).catch(() => null);
  const rows = await CHC[k]; return rows && m.abs ? resample(rows, iv) : rows;
}
function renderBig() {
  if (!SNAP) return;
  $("bigRange").innerHTML = RANGES.filter(([k]) => FROM[k]).map(([k, n]) => `<button type="button" class="pill" data-bigr="${k}" aria-pressed="${k === bigR}">${n}</button>`).join("") + ivPills();
  const items = [...SNAP.indices, ...SNAP.macro];
  $("big").innerHTML = items.map((m, i) => `<div class="card bigc"><div class="k"><b style="color:var(--ink)">${esc(m.n)}</b><span class="num" data-bigv="${i}"></span></div>${m.why ? `<div class="why">${esc(m.why)}</div>` : ""}<div style="position:relative"><canvas data-big="${i}"></canvas><div class="tip" data-bigtip="${i}" hidden></div></div></div>`).join("");
  items.forEach(async (m, i) => {
    const r = bigR, iv = IV, rows = await rowsOf(m, r, iv); if (r !== bigR || iv !== IV) return;
    const cv = document.querySelector(`[data-big="${i}"]`); if (!cv) return;
    if (!rows?.length) { cv.parentElement.innerHTML = `<p class="note">못 불러왔어요</p>`; return; }
    const cut = new Date(Date.now() - FROM[r] * 864e5).toISOString().slice(0, 10), rs = rows.filter((p) => p.d >= cut);
    const vals = rs.map((p) => p.c), ma = (n) => vals.map((_, k) => (k + 1 >= n ? vals.slice(k + 1 - n, k + 1).reduce((a, b) => a + b, 0) / n : null));
    const up = vals.at(-1) >= vals[0], series = [{ s: m.s, label: m.n, vals, color: up ? css("--up") : css("--down") }];
    const [mn, ml] = iv === "1mo" ? [12, "12달 평균"] : iv === "1wk" ? [13, "13주 평균"] : [60, "60일 평균"];
    if (!m.abs && vals.length > mn + 20) series.push({ s: "ma", label: ml, vals: ma(mn), color: css("--muted"), w: 1.2, dash: [4, 3], noDot: true });
    BIGD[i] = { days: rs.map((p) => p.d), series, u: m.u };
    const ch = m.abs ? vals.at(-1) - vals[0] : (vals.at(-1) / vals[0] - 1) * 100, hi = Math.max(...vals), lo = Math.min(...vals);
    const el = document.querySelector(`[data-bigv="${i}"]`); if (el) el.innerHTML = `${fmt(vals.at(-1), vals.at(-1) > 1000 ? 0 : 2)} <span class="${ud(ch)}">${pct(r2c(ch), m.abs)}${m.abs ? (m.u || "") : ""}</span> <span class="note">고 ${fmt(hi, hi > 1000 ? 0 : 2)} · 저 ${fmt(lo, lo > 1000 ? 0 : 2)}</span>`;
    paintChart(cv, null, BIGD[i]);
  });
}
const r2c = (v) => Math.round(v * 100) / 100;
document.addEventListener("click", (e) => { const b = e.target.closest("[data-bigr]"); if (!b) return; bigR = b.dataset.bigr; ls.set("stk-bigr", bigR); renderBig(); });
document.addEventListener("pointermove", (e) => { const cv = e.target.closest?.("[data-big]"); if (!cv) return; const i = cv.dataset.big; paintChart(cv, document.querySelector(`[data-bigtip="${i}"]`), BIGD[i], e.clientX - cv.getBoundingClientRect().left); });
document.addEventListener("pointerout", (e) => { const cv = e.target.closest?.("[data-big]"); if (!cv) return; const i = cv.dataset.big; paintChart(cv, document.querySelector(`[data-bigtip="${i}"]`), BIGD[i]); });
addEventListener("resize", () => { if (!$("macro").hidden) Object.keys(BIGD).forEach((i) => { const cv = document.querySelector(`[data-big="${i}"]`); if (cv) paintChart(cv, null, BIGD[i]); }); });


// ── 유명인 포폴
let FAM = null, fSel = ls.get("stk-fam", "buffett");
const usd = (v) => (v == null ? "-" : v >= 1e9 ? "$" + (v / 1e9).toFixed(1) + "B" : v >= 1e6 ? "$" + (v / 1e6).toFixed(1) + "M" : "$" + Math.round(v).toLocaleString("en-US"));
const chgTag = (c) => (c === "new" ? `<span class="chg new">새로 삼</span>` : c == null || c === 0 ? "" : `<span class="chg ${c > 0 ? "add" : "cut"}">${c > 0 ? "+" : ""}${c}%</span>`);
async function loadFam(refresh) {
  if (FAM && !refresh) return renderFam();
  $("fRe").disabled = true; if (refresh) $("fAt").textContent = "확인하는 중… (최대 1분, 못 받은 사람은 한 번 더 누르면 이어서 받아요)";
  try { FAM = await api("op=fam" + (refresh ? "&refresh=1" : "")); renderFam(); loadFamNow(refresh); } catch { $("fList").innerHTML = `<p class="msg no">못 불러왔어요. 잠시 뒤 '새 공시 확인'을 눌러 주세요.</p>`; }
  $("fRe").disabled = false;
}
$("fRe").onclick = () => loadFam(true);
const FAM_G = { 가치형: [1067983, 1709323, 1061768, 1549575, 1112520, 1569205, 1096343, 1720792, 1358706, 732905, 1325447, 905567, 807985, 200217, 813917, 1631014, 1759760, 1056831, 1034524], 매크로: [1536411, 1350694, 1029160, 1656456, 1403528], "성장·기술": [1697748, 1541617, 1167483, 1135730, 1061165, 1088875, 1798849, "ark"], 행동주의: [2026053, 921669, 1345471, 1791786, 1517137, 1418814, 1647251, 1040273], "역발상·헤지": [1649339, 1079114, 1103804, 934639, 1138995], "연기금·재단": [1608046, 1166559] };
let famG = ls.get("stk-famg") || "전체";
const famIn = (f, g) => g === "전체" || (FAM_G[g] || []).some((c) => c === f.cik || c === f.id);
// 오늘 기준: 마지막 13F 포트 그대로 들고 있었다면 몇 % (공개일부터 / 분기 말부터) + 랭킹
let FNOW = null, fRk = ls.get("stk-frk", "ret"), fRkAll = false;
async function loadFamNow(force) { if (FNOW && !force) return; FNOW = null; try { FNOW = await api("op=famnow" + (force ? "&force=1" : "")); } catch { FNOW = { err: 1 }; } if (FAM) renderFam(); }
const fNow = (f) => FNOW?.list?.find((x) => x.id === f.id);
const fPct = (v) => (v == null ? "-" : (v > 0 ? "+" : "") + v.toFixed(1) + "%");
function famRankHtml() {
  if (!FNOW) return `<p class="note">오늘 기준 성적 계산 중… (처음엔 30초쯤)</p>`;
  if (!FNOW.list) return `<p class="note">오늘 기준 성적을 못 받았어요. '새 공시 확인'을 누르면 다시 계산해요.</p>`;
  const k = fRk, ks = k === "ret" ? "spy" : "spyP";
  const L = FAM.list.filter((f) => famIn(f, famG)).map((f) => ({ f, x: fNow(f) })).filter((o) => o.x && o.x[k] != null);
  if (!L.length) return "";
  const LP = L.map((o) => o.x.period).sort().at(-1), A = L.filter((o) => o.x.period === LP).sort((a, b) => b.x[k] - a.x[k]), old = L.filter((o) => o.x.period !== LP);
  const qn = (p) => `${p.slice(0, 4)}년 ${Math.ceil(+p.slice(5, 7) / 3)}분기`, spyP = k === "retP" ? A[0]?.x.spyP : null;
  const mx = Math.max(1, ...A.map((o) => Math.abs(o.x[k])), Math.abs(spyP || 0));
  const bar = (v, c) => `<span class="tr ng"><i style="width:${(Math.min(Math.abs(v), mx) / mx) * 50}%;${v < 0 ? "right:50%" : "left:50%"};background:${c || (v < 0 ? css("--down") : css("--up"))}"></i></span>`;
  const win = A.filter((o) => o.x[ks] != null && o.x[k] > o.x[ks]).length, show = fRkAll ? A : A.slice(0, 15);
  return `<div class="bw-t" style="margin-bottom:4px">🏆 오늘(${esc(FNOW.to)}) 기준 성적 랭킹 · ${esc(qn(LP))} 포트 그대로 들고 있었다면</div>
    <div class="row" style="gap:4px;margin:0 0 6px"><button type="button" class="pill" data-frk="ret" aria-pressed="${k === "ret"}">공개일부터 (각자 공시한 날)</button><button type="button" class="pill" data-frk="retP" aria-pressed="${k === "retP"}">분기 말 ${esc(LP.slice(5))}부터</button><span class="note" style="margin:0 0 0 6px">S&P 500보다 잘한 곳 <b>${win}/${A.length}</b></span></div>
    <div class="bw-bars rk-b">${spyP != null ? `<div class="r spy" style="grid-template-columns:minmax(170px,48%) 1fr 64px"><span class="n">기준 · S&P 500</span>${bar(spyP, "#94a3b8")}<b class="${ud(spyP)}">${fPct(spyP)}</b></div>` : ""}${show.map((o, i) => `<div class="r${o.x[ks] != null && o.x[k] > o.x[ks] ? " win" : ""}" style="grid-template-columns:minmax(170px,48%) 1fr 64px"><span class="n"><a href="#" data-fam="${esc(o.f.id)}" style="color:inherit">${["🥇", "🥈", "🥉"][i] || i + 1 + "."} ${esc(o.f.who)}</a>${k === "ret" ? ` <small class="note">${esc(o.x.filed.slice(5))}~ · S&P ${fPct(o.x.spy)}</small>` : ""}</span>${bar(o.x[k])}<b class="${ud(o.x[k])}">${fPct(o.x[k])}</b></div>`).join("")}</div>
    ${A.length > 15 ? `<button type="button" class="btn g s" data-frkall="1">${fRkAll ? "접기" : `전체 ${A.length}곳 보기`}</button>` : ""}
    ${(() => { const fresh = FAM.list.filter((f) => famIn(f, famG) && fNow(f) && fNow(f).ret == null && fNow(f).period === LP); return fresh.length ? `<p class="note" style="margin:6px 0 0">막 공시해서 아직 하루치 가격이 없는 곳(내일부터 랭킹에 들어가요): ${fresh.map((f) => esc(f.who)).join(", ")}</p>` : ""; })()}
    ${old.length ? `<p class="note" style="margin:6px 0 0">최신 분기 공시가 아직 없어 랭킹에서 뺀 곳: ${old.map((o) => `${esc(o.f.who)} (${esc(o.x.period.slice(0, 7))})`).join(", ")}</p>` : ""}`;
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-frk],[data-frkall]"); if (!b) return; if (b.dataset.frk) { fRk = b.dataset.frk; ls.set("stk-frk", fRk); } else fRkAll = !fRkAll; $("fRank").innerHTML = famRankHtml(); });
function renderFam() {
  $("fRank").innerHTML = famRankHtml();
  $("fGrp").innerHTML = ["전체", ...Object.keys(FAM_G)].map((g) => `<button type="button" class="pill" data-famg="${g}" aria-pressed="${g === famG}">${g} <span class="note">${FAM.list.filter((f) => famIn(f, g)).length}</span></button>`).join("");
  $("fAt").textContent = FAM.at ? new Date(FAM.at).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) + " 확인" : "";
  $("fList").innerHTML = FAM.list.filter((f) => famIn(f, famG)).map((f) => { const d = f.data, news = d ? d.rows.filter((r) => r.ch === "new").length : 0;
    return `<button type="button" class="mcard" data-fam="${f.id}" aria-pressed="${f.id === fSel}">${LOOK[f.id] ? face(f.id) : `<span class="ini">${esc(f.who.slice(0, 1))}</span>`}<div class="nm">${esc(f.who)}${news ? `<span class="chg new">새로 ${news}</span>` : ""}${fNow(f)?.ret != null && Date.now() - Date.parse(fNow(f).filed) < 200 * 864e5 ? ` <b class="${ud(fNow(f).ret)}" style="font-size:13px" title="마지막 공시일부터 오늘까지">${fPct(fNow(f).ret)}</b>` : ""}</div><div class="note" style="margin:0">${esc(f.fund)} <b>(${f.cik ? esc(f13Kind(f.cik)) : "ETF"})</b></div><div class="say">${d ? `<span class="note">${d.kind === "ark" ? d.day + " 기준" : d.period + " 분기 · " + d.filed + " 공시"}</span><br>${d.rows.slice(0, 3).map((r) => esc(kn(r))).join(" · ")}` : `<span class="note">아직 못 받았어요</span>`}</div></button>`; }).join("");
  renderFamDetail();
}
document.addEventListener("click", (e) => { const g = e.target.closest("[data-famg]"); if (g) { famG = g.dataset.famg; ls.set("stk-famg", famG); renderFam(); } });
document.addEventListener("click", (e) => { const b = e.target.closest("[data-fam]"); if (!b) return; if (b.tagName === "A") e.preventDefault(); fSel = b.dataset.fam; ls.set("stk-fam", fSel); renderFam(); if (innerWidth < 860) $("fDetail").scrollIntoView({ behavior: "smooth" }); });
const kn = (r) => r.ko || r.t || r.n; // 한글 이름 우선
let FQ = {}; // 지난 분기 { id: data }
async function famPick(id, acc) { const f = FAM.list.find((x) => x.id === id); if (!f) return; if (!acc || acc === f.data?.acc) { delete FQ[id]; return renderFamDetail(); } $("fDetail").querySelector(".qsel")?.setAttribute("aria-busy", "true"); try { FQ[id] = await api(`op=famq&id=${encodeURIComponent(id)}&acc=${encodeURIComponent(acc)}`); } catch { FQ[id] = null; } renderFamDetail(); }
document.addEventListener("click", (e) => { const b = e.target.closest("[data-famq]"); if (b) famPick(fSel, b.dataset.famq); });
function renderFamDetail() {
  const f = FAM.list.find((x) => x.id === fSel), box = $("fDetail"); if (!f) return; const d = FQ[f.id] || f?.data;
  if (!d) { box.innerHTML = `<h2>${esc(f.who)}</h2><p class="note">아직 데이터를 못 받았어요. '새 공시 확인'을 눌러 보세요.</p>`; return; }
  const ark = d.kind === "ark", max = d.rows[0]?.val || 1;
  const nw0 = !d.past && !ark ? fNow(f) : null, nw = nw0 && nw0.ret != null ? nw0 : null, stR = new Map((nw?.st || []).map((x) => [x[0], x[3]]));
  const rkL = nw ? FAM.list.map((g) => fNow(g)).filter((x) => x && x.ret != null && x.period === nw.period).sort((a, b) => b.ret - a.ret) : [], rkN = nw && rkL.length > 1 ? `${rkL.findIndex((x) => x.id === nw.id) + 1}위 / ${rkL.length}곳` : "";
  const adds = d.rows.filter((r) => r.ch === "new" || r.ch > 0).slice(0, 8), cuts = d.rows.filter((r) => typeof r.ch === "number" && r.ch < 0).slice(0, 8);
  box.innerHTML = `<div class="prof">${LOOK[f.id] ? face(f.id) : `<span class="ini" style="width:96px;height:96px;font-size:30px">${esc(f.who.slice(0, 1))}</span>`}<div><h2 style="margin:0">${esc(f.who)} <span>${esc(f.fund)}</span></h2><p class="note" style="margin:2px 0">${esc(f.note)}</p>
    ${f.data?.hist?.length ? `<div class="row qsel" style="gap:4px;margin:6px 0"><span class="note">분기 고르기</span>${f.data.hist.map((h, i) => `<button type="button" class="pill" data-famq="${esc(h.acc)}" aria-pressed="${h.acc === d.acc}">${esc(h.period.slice(2, 7).replace("-", "."))}${i === 0 ? " 최신" : ""}</button>`).join("")}</div>` : ""}
    ${d.past ? `<p class="msg" style="margin:4px 0">지난 분기를 보고 있어요: <b>${esc(d.period)} 분기말 기준</b> (${esc(d.filed)} 공시)</p>` : ""}
    <div class="big">${usd(d.total)}</div><p class="note" style="margin:0">${d.count}종목 · ${ark ? `${d.day} 기준${d.prevDay ? ` (비교: ${d.prevDay})` : ""}` : `${d.period} 분기말 기준 · ${d.filed} 공시${d.prevPeriod ? ` · 비교: ${d.prevPeriod} 분기` : ""}`}</p></div></div>
    ${d.prevPeriod || d.prevDay ? `<div class="two" style="margin-top:12px"><div><h3 class="up">산 것 · 늘린 것</h3>${adds.map((r) => `<div>${esc(kn(r))} ${chgTag(r.ch)}</div>`).join("") || `<p class="note">없어요</p>`}</div><div><h3 class="down">줄인 것 · 다 판 것</h3>${cuts.map((r) => `<div>${esc(kn(r))} ${chgTag(r.ch)}</div>`).join("")}${d.sold.slice(0, 8).map((r) => `<div>${esc(kn(r))} <span class="chg cut">다 팖</span></div>`).join("")}${!cuts.length && !d.sold.length ? `<p class="note">없어요</p>` : ""}</div></div>` : ""}
    ${nw ? `<div class="mo-dcs fn-now" style="margin-top:12px"><div class="mo-dc"><small>${esc(nw.filed)} 공시일부터 오늘(${esc(FNOW.to)})까지</small><b class="${ud(nw.ret)}">${fPct(nw.ret)}</b><small>S&P 500 ${fPct(nw.spy)}</small></div><div class="mo-dc"><small>분기 말 ${esc(nw.period)}부터</small><b class="${ud(nw.retP)}">${fPct(nw.retP)}</b><small>S&P 500 ${fPct(nw.spyP)}</small></div>${rkN ? `<div class="mo-dc"><small>공개일부터 랭킹</small><b>${rkN}</b></div>` : ""}</div><p class="note" style="margin:4px 0 0">상위 ${nw.st.length}종목(포트의 ${nw.cover}%)을 그 비중대로 들고 있었다고 계산</p>` : ""}
    <h3 style="margin-top:14px">보유 종목 <span class="note">금액 순 · 상위 ${Math.min(d.rows.length, 60)}개</span></h3>
    <div class="tw"><table><thead><tr><th>종목</th><th class="r">비중</th><th style="width:28%"></th><th class="r">금액</th>${nw ? `<th class="r">공시일 후<br>오늘까지</th>` : ""}<th class="r">주식 수</th><th>변화</th></tr></thead><tbody>${d.rows.slice(0, 60).map((r) => `<tr><td><b>${esc(kn(r))}</b>${r.pc ? ` <span class="note">${esc(r.pc)}</span>` : r.cls && !/^COM/i.test(r.cls) ? ` <span class="note">${esc(r.cls)}</span>` : ""}<br><span class="note">${esc([r.t, r.n].filter(Boolean).join(" · "))}</span></td><td class="r">${fmt(ark ? r.w : (r.val / d.total) * 100, 1)}%</td><td style="vertical-align:middle"><div class="bar" style="width:${Math.max(2, (r.val / max) * 100)}%"></div></td><td class="r">${usd(r.val)}</td>${nw ? (() => { const v = stR.get(r.n); return `<td class="r ${v == null ? "" : ud(v)}"><b>${v == null ? "-" : fPct(v)}</b></td>`; })() : ""}<td class="r">${Math.round(r.sh).toLocaleString("en-US")}</td><td>${chgTag(r.ch)}</td></tr>`).join("")}</tbody></table></div>
    <p class="note" style="margin-top:8px">${ark ? "출처: ARK Invest 매일 공개 보유 내역" : "출처: 미국 SEC EDGAR 13F-HR. 미국 상장 주식·옵션만 신고돼서 현금·채권·해외 주식은 빠져요. 분기말 기준이라 지금은 이미 바뀌었을 수 있어요."}</p>`;
}


// ── 유튜브
let YT = null, yCh = ls.get("stk-ych", ""), yF = ls.get("stk-yf", "all"), yMemo = new Set();
const ago = (iso) => { const m = (Date.now() - Date.parse(iso)) / 6e4; return m < 60 ? `${Math.max(1, Math.round(m))}분 전` : m < 1440 ? `${Math.round(m / 60)}시간 전` : `${Math.round(m / 1440)}일 전`; };
async function loadYt(force) {
  if (YT && !force) return renderYt();
  $("yRe").disabled = true; if (force) $("yAt").textContent = "새 영상 받고 요약하는 중… (1분쯤)";
  try { YT = force ? await api("", { op: "ytsync" }) : await api("op=yt"); renderYt(); } catch { $("yList").innerHTML = `<p class="msg no">못 불러왔어요. '새 영상 확인'을 눌러 주세요.</p>`; }
  $("yRe").disabled = false;
}
$("yRe").onclick = () => loadYt(true);
function renderYt() {
  $("yAt").textContent = YT.at ? new Date(YT.at).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) + " 확인" : "";
  $("yCh").innerHTML = `<button type="button" class="pill" data-ych="" aria-pressed="${!yCh}">전체</button>` + YT.ch.map((c) => `<span class="leg"><button type="button" class="tg" data-ych="${esc(c.id)}" aria-pressed="${c.id === yCh}" style="${c.id === yCh ? "font-weight:700" : ""}">${esc(c.name)}</button><button type="button" data-ydel="${esc(c.id)}" aria-label="채널 빼기">✕</button></span>`).join("");
  const RT = YT.rate || {}, fid = new Set(YT.feed.map((v) => v.id));
  // 📌 저장·⭐ 평점 보기: 피드에서 빠진 영상도 기록에서 보여 줌
  const extra = Object.entries(RT).filter(([id]) => !fid.has(id)).map(([id, r]) => ({ id, title: r.t, chName: r.cn, at: r.va || new Date(r.at).toISOString(), ch: "" }));
  const base = yF === "all" ? YT.feed : [...YT.feed, ...extra].filter((v) => (yF === "save" ? RT[v.id]?.save : yF === "rated" ? RT[v.id]?.r : RT[v.id]?.m));
  const list = base.filter((v) => !yCh || !v.ch || v.ch === yCh || yF !== "all");
  if (yF === "rated") list.sort((a, b) => (RT[b.id].r - RT[a.id].r) || b.at.localeCompare(a.at));
  const nOf = (k) => Object.values(RT).filter((r) => (k === "save" ? r.save : k === "rated" ? r.r : r.m)).length;
  $("yFil").innerHTML = [["all", "🎬 새 영상"], ["save", `📌 저장 ${nOf("save")}`], ["rated", `⭐ 평점 ${nOf("rated")}`], ["memo", `📝 기록 ${nOf("memo")}`]].map(([k, l]) => `<button type="button" class="pill" data-yf="${k}" aria-pressed="${yF === k}">${l}</button>`).join("");
  // 요일별: 최근 14일, 올라온 수 / 본 수
  const SEEN = new Set(YT.seen || []), kd = (t) => new Date(Date.parse(t) + 9 * 3600e3).toISOString().slice(0, 10), today = kd(new Date().toISOString());
  const dayList = [...Array(14)].map((_, k) => kd(new Date(Date.now() - (13 - k) * 864e5).toISOString()));
  const cnt = Object.fromEntries(dayList.map((d) => [d, { up: 0, w: 0 }])); list.forEach((v) => { const c = cnt[kd(v.at)]; if (c) { c.up++; if (SEEN.has(v.id)) c.w++; } });
  const mx = Math.max(1, ...Object.values(cnt).map((c) => c.up)), tot = Object.values(cnt).reduce((a, c) => [a[0] + c.up, a[1] + c.w], [0, 0]);
  $("yWeek").innerHTML = dayList.map((d) => { const c = cnt[d], wd = "일월화수목금토"[new Date(d + "T00:00:00Z").getUTCDay()]; return `<div class="d${d === today ? " today" : ""}"><b>${wd}</b><span class="note num">${d.slice(5).replace("-", ".")}</span><div class="bars"><i style="height:${(c.up / mx) * 100}%" title="올라온 ${c.up}"></i><i class="w" style="height:${(c.w / mx) * 100}%" title="본 ${c.w}"></i></div><span class="num">${c.w}/${c.up}</span></div>`; }).join("") + `<p class="note" style="grid-column:1/-1;margin:4px 0 0">2주 동안 올라온 ${tot[0]}개 중 <b>${tot[1]}개</b> 봤어요 · 회색 막대 = 올라온 영상, 노란 막대 = 본 영상</p>`;
  $("yList").innerHTML = (YT.gem === false ? `<p class="msg no">GEMINI_API_KEY가 서버에 안 보여요. Vercel에 넣은 뒤 Deployments에서 Redeploy를 눌러야 적용돼요.</p>` : "") + list.map((v) => { const s = v.s, url = `https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}`;
    const seen = SEEN.has(v.id), R = RT[v.id] || {}, mo = yMemo.has(v.id) || !!R.m;
    const rateRow = `<div class="yrate"><span class="ystar" role="group" aria-label="평점">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-yr="${esc(v.id)}" data-n="${n}" aria-label="${n}점" class="${(R.r || 0) >= n ? "on" : ""}">★</button>`).join("")}</span><button type="button" class="pill" data-ysave="${esc(v.id)}" aria-pressed="${!!R.save}">${R.save ? "📌 저장됨" : "📌 저장"}</button>${mo ? "" : `<button type="button" class="pill" data-ymemo="${esc(v.id)}">📝 기록</button>`}</div>${mo ? `<textarea class="ymemo" data-ym="${esc(v.id)}" rows="2" placeholder="📝 배운 점·생각·종목 메모">${esc(R.m || "")}</textarea>` : ""}`;
    return `<article class="yv${seen ? " seen" : ""}"><a href="${url}" target="_blank" rel="noopener" data-yopen="${esc(v.id)}"><img loading="lazy" src="https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/mqdefault.jpg" alt=""></a><div>
      <h3><a href="${url}" target="_blank" rel="noopener" data-yopen="${esc(v.id)}">${esc(v.title)}</a> <button type="button" class="pill seenb" data-yseen="${esc(v.id)}" aria-pressed="${seen}">${seen ? "✓ 봤어요" : "봤어요"}</button></h3>
      <p class="note" style="margin:2px 0 0">${esc(v.chName)} · ${ago(v.at)}${v.short ? " · 쇼츠" : ""}${s ? ` · <span class="tone ${esc(s.tone)}">${esc(s.tone)}</span> <span class="note">${esc(s.basis)} 기준 요약</span>` : ""}</p>
      ${s ? `<ul>${s.sum.map((x) => `<li><b>${esc(x)}</b></li>`).join("")}${s.points.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>${s.stocks.length ? `<div style="margin-top:4px">${s.stocks.map((x) => `<span class="stk">${esc(x)}</span>`).join("")}</div>` : ""}`
        : `<div class="row" style="margin-top:6px"><button type="button" class="btn g s" data-ysum="${esc(v.id)}">AI 요약 만들기</button>${v.e ? `<span class="note no">요약 실패: ${esc(v.e)}</span>` : ""}</div>`}
      ${rateRow}
    </div></article>`; }).join("") || `<p class="note">${yF === "all" ? "아직 영상이 없어요. '새 영상 확인'을 눌러 보세요." : "아직 없어요."}</p>`;
}
// 평점·저장·기록 (서버 stk:yt:rate)
async function ySet(id, patch) {
  const v = YT.feed.find((x) => x.id === id) || { title: YT.rate?.[id]?.t, chName: YT.rate?.[id]?.cn, at: YT.rate?.[id]?.va };
  YT.rate ||= {}; const cur = { ...(YT.rate[id] || {}), ...patch }; if (!cur.r && !cur.m && !cur.save) delete YT.rate[id]; else YT.rate[id] = { t: v.title, cn: v.chName, va: v.at, ...cur };
  try { await api("", { op: "ytrate", id, v: { title: v.title, chName: v.chName, at: v.at }, ...patch }); } catch { alert("저장하지 못했어요. 다시 해 주세요."); }
}
document.addEventListener("click", (e) => {
  const f = e.target.closest("[data-yf]"); if (f) { yF = f.dataset.yf; ls.set("stk-yf", yF); return renderYt(); }
  const r = e.target.closest("[data-yr]"); if (r) { const id = r.dataset.yr, n = +r.dataset.n; ySet(id, { r: (YT.rate?.[id]?.r || 0) === n ? 0 : n }); if (!(YT.seen || []).includes(id)) markSeen(id, true); else renderYt(); return; }
  const sv = e.target.closest("[data-ysave]"); if (sv) { const id = sv.dataset.ysave; ySet(id, { save: !YT.rate?.[id]?.save }); return renderYt(); }
  const m = e.target.closest("[data-ymemo]"); if (m) { yMemo.add(m.dataset.ymemo); renderYt(); document.querySelector(`[data-ym="${CSS.escape(m.dataset.ymemo)}"]`)?.focus(); }
});
document.addEventListener("change", (e) => { const t = e.target.closest("[data-ym]"); if (!t) return; ySet(t.dataset.ym, { m: t.value.trim() }); t.classList.add("ok"); setTimeout(() => t.classList.remove("ok"), 900); });
document.addEventListener("click", async (e) => {
  const t = e.target.closest("[data-ych],[data-ydel],[data-ysum]"); if (!t) return;
  if (t.dataset.ych != null && !t.dataset.ydel && !t.dataset.ysum) { yCh = t.dataset.ych; ls.set("stk-ych", yCh); renderYt(); return; }
  if (t.dataset.ydel) { if (t.dataset.sure !== "1") { t.dataset.sure = "1"; t.textContent = "빼기?"; return; } YT = await api("", { op: "ytdel", id: t.dataset.ydel }); if (yCh === t.dataset.ydel) yCh = ""; renderYt(); return; }
  if (t.dataset.ysum) { t.disabled = true; t.textContent = "영상 보는 중… (1분쯤)"; try { const s = await api("", { op: "ytsum", id: t.dataset.ysum }); const v = YT.feed.find((x) => x.id === t.dataset.ysum); if (v) v.s = s; renderYt(); } catch (err) { t.disabled = false; t.textContent = "다시 시도"; const n = t.nextElementSibling?.classList.contains("no") ? t.nextElementSibling : t.insertAdjacentElement("afterend", Object.assign(document.createElement("span"), { className: "note no" })); n.textContent = "요약 실패: " + (err?.message || ""); } }
});
async function markSeen(id, on) { const S = new Set(YT.seen || []); on ? S.add(id) : S.delete(id); YT.seen = [...S]; renderYt(); api("", { op: "ytseen", id, on }).catch(() => {}); }
document.addEventListener("click", (e) => { const o = e.target.closest("[data-yopen]"); if (o && !(YT.seen || []).includes(o.dataset.yopen)) markSeen(o.dataset.yopen, true); const b = e.target.closest("[data-yseen]"); if (b) markSeen(b.dataset.yseen, b.getAttribute("aria-pressed") !== "true"); });
document.addEventListener("change", (e) => { const c = e.target.closest("[data-sseen]"); if (!c) return; const id = c.dataset.sseen, S = new Set(SOC.seen || []); c.checked ? S.add(id) : S.delete(id); SOC.seen = [...S]; c.closest(".it")?.classList.toggle("seen", c.checked); api("", { op: "socseen", id, on: c.checked }).catch(() => {}); renderSocFil(); });
$("yAdd").onsubmit = async (e) => {
  e.preventDefault(); const u = $("yUrl").value.trim(); if (!u) return; $("yMsg").textContent = "채널 찾는 중…";
  try { const j = await api("", { op: "ytadd", url: u }); YT = j; $("yUrl").value = ""; $("yMsg").textContent = `${j.added.name} 더했어요.`; renderYt(); }
  catch { $("yMsg").textContent = "그 채널을 못 찾았어요. 채널 주소를 그대로 붙여 넣어 보세요."; }
};


// ── SNS 발언
let SOC = null;
// 필터: 기간(일) · 사람 · 영향 · 봤는지 · 본인 게시글 · 내 보유 종목 관련 · 검색어
const SF = { days: 3, who: "all", imp: "all", seen: "unseen", post: false, mine: false, q: "", ...ls.get("stk-sf", {}) }; SF.q = "";
const sfSave = () => ls.set("stk-sf", { ...SF, q: "" });
const myKeys = () => (ACCT.hold || []).flatMap((h) => [String(h.sym || "").replace(/\.(KS|KQ)$/, ""), h.name]).filter((x) => x && x.length >= 2).map((x) => x.toLowerCase());
function socPass(p, x) {
  const seen = (SOC.seen || []).includes(x.link);
  if (SF.imp !== "all" && x.impact !== SF.imp) return false;
  if (SF.seen === "unseen" && seen) return false; if (SF.seen === "seen" && !seen) return false;
  if (SF.post && !x.post) return false;
  if (SF.mine) { const K = myKeys(), st = (x.stocks || []).map((k) => k.toLowerCase()); if (!st.some((k) => K.some((m) => k.includes(m) || m.includes(k)))) return false; }
  if (SF.q) { const q = SF.q.toLowerCase(); if (!`${x.take} ${x.t} ${(x.stocks || []).join(" ")} ${p.who}`.toLowerCase().includes(q)) return false; }
  return true;
}
function renderSocFil() {
  const pill = (attr, v, cur, label) => `<button type="button" class="pill" data-${attr}="${v}" aria-pressed="${cur === v}">${label}</button>`;
  $("sDays").innerHTML = `<span class="note" style="margin:0">기간</span>` + [1, 3, 7, 14, 30].map((d) => pill("sfd", String(d), String(SF.days), d === 1 ? "하루" : d + "일")).join("");
  const n = (id) => SOC ? SOC.people.filter((p) => id === "all" || p.id === id).reduce((t, p) => t + p.picks.filter((x) => socPass(p, x)).length, 0) : 0;
  $("sWho").innerHTML = `<span class="note" style="margin:0">사람</span>` + [["all", "전체"], ...(SOC?.people || []).map((p) => [p.id, p.who.replace(/\s*\(.*\)/, "")])].map(([id, w]) => pill("sfw", id, SF.who, `${esc(w)} <span class="note">${n(id)}</span>`)).join("");
  $("sFil").innerHTML = `<span class="note" style="margin:0">보기</span>` + [["all", "전체"], ["호재", "호재"], ["악재", "악재"], ["중립", "중립"]].map(([v, l]) => pill("sfi", v, SF.imp, l)).join("") + `<span class="sep"></span>` + [["unseen", "안 본 것만"], ["seen", "본 것만"], ["all", "다"]].map(([v, l]) => pill("sfs", v, SF.seen, l)).join("") + `<span class="sep"></span>` + `<button type="button" class="pill" data-sft="post" aria-pressed="${SF.post}">💬 본인 게시글만</button><button type="button" class="pill" data-sft="mine" aria-pressed="${SF.mine}">💼 내 보유 종목 관련만</button>`;
}
document.addEventListener("click", (e) => {
  const d = e.target.closest("[data-sfd]"); if (d) { SF.days = +d.dataset.sfd; sfSave(); SOC = null; $("sPeople").innerHTML = `<p class="note">${SF.days}일치를 불러오는 중… (처음엔 40초~1분)</p>`; renderSocFil(); return loadSoc(); }
  const w = e.target.closest("[data-sfw]"); if (w) { SF.who = w.dataset.sfw; sfSave(); return renderSoc(); }
  const i = e.target.closest("[data-sfi]"); if (i) { SF.imp = i.dataset.sfi; sfSave(); return renderSoc(); }
  const s2 = e.target.closest("[data-sfs]"); if (s2) { SF.seen = s2.dataset.sfs; sfSave(); return renderSoc(); }
  const t = e.target.closest("[data-sft]"); if (t) { SF[t.dataset.sft] = !SF[t.dataset.sft]; sfSave(); return renderSoc(); }
});
$("sQ").oninput = (e) => { SF.q = e.target.value.trim(); renderSoc(); };
// 뉴스 확인: 사람 단위로 그 사람의 지금 보이는 발언을 모두 '봤어요'로 (다 봤으면 다시 누르면 풀어요)
document.addEventListener("click", (e) => {
  const bt = e.target.closest("[data-spck]"); if (!bt || !SOC) return;
  const p = SOC.people.find((q) => q.id === bt.dataset.spck); if (!p) return;
  const S = new Set(SOC.seen || []), links = p.picks.filter((x) => socPass(p, x)).map((x) => x.link), un = links.filter((l) => !S.has(l));
  const on = un.length > 0, ids = on ? un : links; ids.forEach((l) => (on ? S.add(l) : S.delete(l))); SOC.seen = [...S]; renderSoc();
  api("", { op: "socseen", ids, on }).catch(() => alert("저장하지 못했어요. 다시 눌러 주세요."));
});
// ── SNS 발언 카드 이미지 (1080×1350, 인스타 4:5): 그날 중요한 발언 6개(한국시간) + 제로의 정리(위 발언만), 출처 AI이현
const kstD = (t) => new Date(t + 9 * 3600e3).toISOString().slice(0, 10);
const kstT = (t) => new Date(t + 9 * 3600e3).toISOString().slice(11, 16);
function socDayPicks(day) {
  const all = []; SOC.people.forEach((p) => p.picks.forEach((x) => { if (x.at && kstD(x.at) === day) all.push({ ...x, who: p.who.replace(/\s*\(.*\)/, ""), pid: p.id }); }));
  const rank = (x) => (x.impact === "중립" ? 0 : 10) + (x.post ? 2 : 0) + (x.stocks?.length ? 1 : 0);
  all.sort((a, b) => rank(b) - rank(a) || b.at - a.at);
  const out = [], used = new Set(); all.forEach((x) => { if (out.length < 6 && !used.has(x.pid)) { out.push(x); used.add(x.pid); } }); all.forEach((x) => { if (out.length < 6 && !out.includes(x)) out.push(x); });
  return { out, all };
}
async function zeroImg() { const svg = face("zero").replace(/var\(--soft\)/g, "#232733").replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" '); const im = new Image(); im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); await im.decode().catch(() => {}); return im; }
function wrapT(ctx, text, maxW, maxLines) {
  const lines = []; let cur = "";
  for (const ch of String(text)) { if (ctx.measureText(cur + ch).width > maxW) { lines.push(cur); cur = ch.trim() ? ch : ""; if (lines.length === maxLines) break; } else cur += ch; }
  if (lines.length < maxLines && cur) lines.push(cur);
  if (lines.length === maxLines && ctx.measureText(lines.join("")).width >= maxW * maxLines - 40) { let l = lines[maxLines - 1]; while (l && ctx.measureText(l + "…").width > maxW) l = l.slice(0, -1); lines[maxLines - 1] = l + "…"; }
  return lines;
}
// 카드 맨 아래 한 줄: 자료 설명 + 출처 AI이현 (본문을 해치지 않게 작게)
// 기준 시각 글자 (한국시간): 11.04 14:43
const kstHM = (t) => { const z = new Date(t + 9 * 3600e3).toISOString(); return `${+z.slice(5, 7)}.${z.slice(8, 10)} ${z.slice(11, 16)}`; };
const kstMD = (d) => `${+d.slice(5, 7)}.${d.slice(8, 10)}`;
function cardFoot(x, W, H, C, F, src, basis) {
  x.fillStyle = C.line; x.fillRect(64, H - 88, W - 128, 1);
  if (basis) { x.fillStyle = "#c4c9d2"; x.font = F("600", 19); x.fillText("🕒 " + basis, 64, H - 56); }
  x.fillStyle = C.mute; x.font = F("500", 18); x.fillText(src, 64, H - 30);
  const br = "출처 AI이현 · ai_leehyun", bw = x.measureText(br).width, z = 18, ix = W - 64 - bw - z - 8, iy = H - 30 - 15;
  x.fillText(br, W - 64 - bw, H - 30);
  // 작은 인스타 모양 (회색 선, 글자와 같은 톤)
  x.strokeStyle = C.mute; x.lineWidth = 1.6; x.beginPath(); x.roundRect(ix, iy, z, z, 5); x.stroke();
  x.beginPath(); x.arc(ix + z / 2, iy + z / 2, 4.2, 0, 7); x.stroke(); x.fillStyle = C.mute; x.beginPath(); x.arc(ix + z * 0.76, iy + z * 0.24, 1.2, 0, 7); x.fill();
}
async function socCard(day) {
  if (!SOC) return null; const { out, all } = socDayPicks(day); if (!out.length) return { empty: true };
  await document.fonts?.ready;
  const W = 1080, H = 1350, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
  const F = (w, z) => `${w} ${z}px "IBM Plex Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`, MONO = (w, z) => `${w} ${z}px "IBM Plex Mono", monospace`;
  const C = { bg: "#0d0f14", panel: "#161a22", line: "#262b36", ink: "#f1f3f5", mute: "#8b93a1", gold: "#f2b632", up: "#ff5a5f", dn: "#4dabf7", neu: "#adb5bd" };
  x.fillStyle = C.bg; x.fillRect(0, 0, W, H);
  x.fillStyle = C.gold; x.fillRect(0, 0, W, 10);
  // 머리
  const good = all.filter((a) => a.impact === "호재").length, bad = all.filter((a) => a.impact === "악재").length;
  const [y, m, d] = day.split("-"), wd = "일월화수목금토"[new Date(day + "T00:00:00+09:00").getDay()];
  x.fillStyle = C.gold; x.font = MONO("700", 28); x.fillText(`DAILY SNS BRIEF · ${y}.${m}.${d} (${wd})`, 64, 80);
  x.fillStyle = C.ink; x.font = F("800", 64); x.fillText("오늘 시장을 흔든 발언", 64, 160);
  // 호재·악재 개수 바
  x.font = F("700", 30); x.fillStyle = C.mute; x.fillText(`그날 발언 ${all.length}개`, 64, 222); const lw = x.measureText(`그날 발언 ${all.length}개`).width; x.font = F("800", 30); x.fillStyle = C.up; x.fillText(`호재 ${good}`, 88 + lw, 222); const gw = x.measureText(`호재 ${good}`).width; x.fillStyle = C.dn; x.fillText(`악재 ${bad}`, 112 + lw + gw, 222);
  const bw = W - 128, tot = Math.max(1, good + bad); x.fillStyle = C.line; x.fillRect(64, 244, bw, 14); x.fillStyle = C.up; x.fillRect(64, 244, (bw * good) / tot, 14); x.fillStyle = C.dn; x.fillRect(64 + (bw * good) / tot, 244, (bw * bad) / tot, 14);
  // 발언 카드 6개
  const top = 286, rowH = 124, gap = 10;
  out.forEach((a, i) => {
    const yy = top + i * (rowH + gap); x.fillStyle = C.panel; x.beginPath(); x.roundRect(48, yy, W - 96, rowH, 18); x.fill();
    const col = a.impact === "호재" ? C.up : a.impact === "악재" ? C.dn : C.neu; x.fillStyle = col; x.fillRect(48, yy + 18, 6, rowH - 36);
    x.fillStyle = C.mute; x.font = MONO("700", 26); x.fillText(String(i + 1).padStart(2, "0"), 76, yy + 46);
    x.fillStyle = C.ink; x.font = F("800", 28); x.fillText(a.who + (a.post ? " 💬" : ""), 130, yy + 46);
    const ww = x.measureText(a.who + (a.post ? " 💬" : "")).width; x.font = F("700", 22); const tag = a.impact; const tw = x.measureText(tag).width + 24;
    x.fillStyle = col; x.beginPath(); x.roundRect(144 + ww, yy + 22, tw, 32, 16); x.fill(); x.fillStyle = C.bg; x.fillText(tag, 156 + ww, yy + 46);
    if (a.at) { x.fillStyle = C.mute; x.font = MONO("600", 22); x.fillText(kstT(a.at) + " KST", 160 + ww + tw, yy + 46); }
    if (a.stocks?.length) { x.font = MONO("600", 22); x.fillStyle = C.gold; const st = a.stocks.slice(0, 3).join(" · "); x.fillText(st, W - 76 - x.measureText(st).width, yy + 46); }
    x.fillStyle = C.ink; x.font = F("500", 26); wrapT(x, a.take, W - 96 - 110, 2).forEach((l, k) => x.fillText(l, 130, yy + 84 + k * 32));
  });
  // 제로의 한마디
  const zy = top + 6 * (rowH + gap) + 4;
  const zi = await zeroImg(); x.save(); x.beginPath(); x.arc(110, zy + 56, 52, 0, Math.PI * 2); x.clip(); x.drawImage(zi, 58, zy + 4, 104, 104); x.restore();
  x.fillStyle = C.gold; x.font = F("800", 26); x.fillText("제로의 정리", 184, zy + 34);
  // 위 카드에 있는 발언만 사실대로 묶어요 (행동 조언·키워드 없음)
  const grp = (k) => [...new Set(out.filter((a) => a.impact === k).map((a) => a.who))];
  const gG = grp("호재"), gB = grp("악재"), gN = grp("중립");
  const msg = [gG.length && `${gG.join("·")}의 발언은 호재 쪽`, gB.length && `${gB.join("·")}의 발언은 악재 쪽`, gN.length && `${gN.join("·")}은 중립`].filter(Boolean).join(", ") + `으로 읽혔어요. 위 ${out.length}개 중 호재 ${out.filter((a) => a.impact === "호재").length}, 악재 ${out.filter((a) => a.impact === "악재").length}개예요.`;
  x.fillStyle = C.ink; x.font = F("600", 25); wrapT(x, msg, W - 184 - 64, 3).forEach((l, k) => x.fillText(l, 184, zy + 70 + k * 32));
  // 출처
  const now = Date.now(), isToday = day === kstD(now);
  cardFoot(x, W, H, C, F, "자료 · 트루스소셜, 해외 뉴스 헤드라인을 AI가 해석 · 시각은 한국시간 · 투자 권유 아님",
    `기준 · ${kstMD(day)} 00:00~${isToday ? kstHM(Math.min(now, SOC.at || now)).slice(-5) : "24:00"}(한국시간)에 나온 발언 · 발언 수집 ${kstHM(SOC.at || now)} · 생성 ${kstHM(now)}`);
  return { canvas: c, n: out.length };
}
async function socCardMake() {
  const day = $("sImgD").value || kstD(Date.now()); $("sImgMsg").textContent = "그리는 중…";
  let r = await socCard(day);
  if (r?.empty) { const days = [...new Set(SOC.people.flatMap((p) => p.picks.map((x) => x.at && kstD(x.at))).filter(Boolean))].sort().reverse(); if (days[0] && days[0] !== day) { $("sImgD").value = days[0]; r = await socCard(days[0]); $("sImgMsg").textContent = `${day}엔 발언이 없어서 ${days[0]}로 만들었어요. `; } else { $("sImgMsg").textContent = "그날 발언이 없어요. 기간을 늘려 보세요."; return null; } } else $("sImgMsg").textContent = "";
  if (!r?.canvas) return null; $("sImgPv").src = r.canvas.toDataURL("image/png"); $("sImgBox").hidden = false; return r.canvas;
}
$("sImgDl").onclick = async () => { const c = await socCardMake(); if (!c) return; const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = `AI이현_SNS발언_${$("sImgD").value}.png`; a.click(); $("sImgMsg").textContent += "내려받았어요."; };
// 복사: 클릭 직후 바로 클립보드에 '그려질 이미지 약속'을 넘겨야 사파리·크롬 모두 허락해요
function copyCanvas(make, msgEl) {
  const blobP = make().then((c) => (c ? new Promise((r) => c.toBlob(r, "image/png")) : Promise.reject(new Error("none"))));
  try { navigator.clipboard.write([new ClipboardItem({ "image/png": blobP })]).then(() => ($(msgEl).textContent += "복사했어요. 붙여넣기 하면 돼요."), (e) => { if (e?.message !== "none") $(msgEl).textContent += "이 브라우저는 이미지 복사를 막아요. 미리보기를 길게 눌러 저장해 주세요."; }); }
  catch { blobP.catch(() => {}); $(msgEl).textContent += "이 브라우저는 이미지 복사를 막아요. 미리보기를 길게 눌러 저장해 주세요."; }
}
$("sImgCp").onclick = () => copyCanvas(socCardMake, "sImgMsg");
// ── 매크로 카드 이미지 (1080×1350): 그날 종가 기준 지수 6 + 매크로 6 + 걸린 신호 + 제로가 짚은 신호
const MXI = [["^IXIC", "나스닥"], ["^GSPC", "S&P 500"], ["^SOX", "필라델피아 반도체"], ["^DJI", "다우"], ["^KS11", "코스피"], ["^KQ11", "코스닥"]];
const MXM = [["^TNX", "미 10년물 금리", "%"], ["DX-Y.NYB", "달러 인덱스", ""], ["KRW=X", "원/달러", "원"], ["^VIX", "VIX 공포지수", ""], ["CL=F", "WTI 유가", "$"], ["GC=F", "금", "$"], ["HG=F", "구리", "$"], ["BTC-USD", "비트코인", "$"]];
// 그날 걸린 신호: 20·60·200일선 돌파/이탈, 52주 신고가/신저가, 연속 상승·하락, 큰 하루 변동, VIX 20·30 넘나들기
function mxSignals(rows, s) {
  const cl = rows.map((r) => r.c), n = cl.length, c = cl[n - 1], p = cl[n - 2], out = [];
  const ma = (k, i = n) => (i >= k ? cl.slice(i - k, i).reduce((a, b) => a + b, 0) / k : null);
  for (const k of [20, 60, 200]) { const m1 = ma(k), m0 = ma(k, n - 1); if (m1 && m0) { if (p < m0 && c >= m1) out.push({ t: `${k}일선 위로 돌파`, g: 1, ma: k }); else if (p > m0 && c <= m1) out.push({ t: `${k}일선 아래로 이탈`, g: -1, ma: k }); } }
  const y1 = cl.slice(-252, -1); if (y1.length > 100) { if (c > Math.max(...y1)) out.push({ t: "52주 신고가", g: 1 }); else if (c < Math.min(...y1)) out.push({ t: "52주 신저가", g: -1 }); }
  let k = 0; for (let i = n - 1; i > 0 && Math.sign(cl[i] - cl[i - 1]) === Math.sign(c - p) && c !== p; i--) k++; if (k >= 4) out.push({ t: `${k}일 연속 ${c > p ? "상승" : "하락"}`, g: c > p ? 1 : -1 });
  const d1 = (c / p - 1) * 100, big = /\^(TNX)|KRW=X|DX-Y/.test(s) ? 1 : /VIX/.test(s) ? 10 : /BTC/.test(s) ? 5 : 2; if (Math.abs(d1) >= big) out.push({ t: `하루 ${d1 > 0 ? "+" : ""}${d1.toFixed(1)}% 급${d1 > 0 ? "등" : "락"}`, g: d1 > 0 ? 1 : -1 });
  if (s === "^VIX") for (const lv of [20, 30]) { if (p < lv && c >= lv) out.push({ t: `VIX ${lv} 돌파 (불안 커짐)`, g: -1 }); else if (p >= lv && c < lv) out.push({ t: `VIX ${lv} 아래로 (진정)`, g: 1 }); }
  if (/VIX|TNX|DX-Y|KRW=X/.test(s)) out.forEach((o) => { if (!/VIX \d/.test(o.t)) o.g = -o.g; }); // 오르면 주식에 부담인 것들은 색을 반대로
  return out;
}
async function mxData(day) {
  const one = async ([s, n, u]) => { try { const g = await api(`op=chart&s=${encodeURIComponent(s)}&r=2y&i=1d`); const rows = (g.rows || []).filter((r) => r.c != null && r.d <= day); if (rows.length < 30) return null; const a = rows.at(-1), b = rows.at(-2), cl = rows.map((r) => r.c);
    const maS = (k) => cl.map((_, i) => (i >= k - 1 ? cl.slice(i - k + 1, i + 1).reduce((x, y) => x + y, 0) / k : null)).slice(-60);
    return { s, n, u, d: a.d, v: a.c, d1: (a.c / b.c - 1) * 100, sp: cl.slice(-60), ma20: maS(20), sig: mxSignals(rows, s) }; } catch { return null; } };
  const [ix, mc] = await Promise.all([Promise.all(MXI.map(one)), Promise.all(MXM.map(one))]);
  return { ix, mc };
}
// 작은 차트: 종가 선 + 20일선(흐린 점선) + 마지막 점, 신호가 있으면 골드 링
function sparkC(x, vals, X, Y, w, h, col, ma, hit) {
  if (!vals?.length) return; const all = [...vals, ...(ma || []).filter((v) => v != null)], lo = Math.min(...all), hi = Math.max(...all), r = hi - lo || 1;
  const px = (i, len) => X + (i / (len - 1)) * w, py = (v) => Y + h - ((v - lo) / r) * h;
  if (ma) { x.save(); x.setLineDash([4, 4]); x.strokeStyle = "#8b93a1"; x.lineWidth = 1.5; x.beginPath(); let st = false; ma.forEach((v, i) => { if (v == null) return; st ? x.lineTo(px(i, ma.length), py(v)) : (x.moveTo(px(i, ma.length), py(v)), (st = true)); }); x.stroke(); x.restore(); }
  x.strokeStyle = col; x.lineWidth = 3; x.beginPath(); vals.forEach((v, i) => (i ? x.lineTo(px(i, vals.length), py(v)) : x.moveTo(px(i, vals.length), py(v)))); x.stroke();
  const lx = px(vals.length - 1, vals.length), ly = py(vals.at(-1)); x.fillStyle = col; x.beginPath(); x.arc(lx, ly, 5, 0, 7); x.fill();
  if (hit) { x.strokeStyle = "#f2b632"; x.lineWidth = 3; x.beginPath(); x.arc(lx, ly, 12, 0, 7); x.stroke(); }
}
async function macroCard(day) {
  const D = await mxData(day); if (!D.ix.some(Boolean)) return null; await document.fonts?.ready;
  const W = 1080, H = 1350, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
  const F = (w, z) => `${w} ${z}px "IBM Plex Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`, MONO = (w, z) => `${w} ${z}px "IBM Plex Mono", monospace`;
  const C = { bg: "#0d0f14", panel: "#161a22", line: "#262b36", ink: "#f1f3f5", mute: "#8b93a1", gold: "#f2b632", up: "#ff5a5f", dn: "#4dabf7" }, uc = (v) => (v > 0 ? C.up : v < 0 ? C.dn : C.mute), gc = (g) => (g > 0 ? C.up : C.dn);
  const nf = (v, k = 2) => (+v).toLocaleString("ko-KR", { minimumFractionDigits: k, maximumFractionDigits: k }), pc = (v) => `${v > 0 ? "▲" : v < 0 ? "▼" : ""}${Math.abs(v).toFixed(2)}%`;
  const chip = (t, X, Y, col, z = 20) => { x.font = F("700", z); const w = x.measureText(t).width + 20; x.fillStyle = col + "33"; x.beginPath(); x.roundRect(X, Y, w, z + 12, (z + 12) / 2); x.fill(); x.fillStyle = col; x.fillText(t, X + 10, Y + z + 2); return w; };
  x.fillStyle = C.bg; x.fillRect(0, 0, W, H); x.fillStyle = C.gold; x.fillRect(0, 0, W, 10);
  const [y, m, d] = day.split("-"), wd = "일월화수목금토"[new Date(day + "T00:00:00+09:00").getDay()];
  const all = [...D.ix, ...D.mc].filter(Boolean), sigs = all.flatMap((r) => r.sig.map((g) => ({ ...g, n: r.n })));
  x.fillStyle = C.gold; x.font = MONO("700", 28); x.fillText(`DAILY MACRO CHECK · ${y}.${m}.${d} (${wd})`, 64, 78);
  x.fillStyle = C.ink; x.font = F("800", 54); x.fillText("오늘의 매크로 체크", 64, 146);
  x.font = F("700", 26); x.fillStyle = C.mute; const sl = `오늘 걸린 신호 ${sigs.length}개`; x.fillText(sl, W - 64 - x.measureText(sl).width, 146);
  // 지수 2×3
  let yy = 178; const gw = (W - 128 - 20) / 2, gh = 146;
  D.ix.forEach((r, i) => { const X = 64 + (i % 2) * (gw + 20), Y = yy + Math.floor(i / 2) * (gh + 14); x.fillStyle = C.panel; x.beginPath(); x.roundRect(X, Y, gw, gh, 18); x.fill(); if (!r) return;
    if (r.sig.length) { x.strokeStyle = C.gold; x.lineWidth = 2; x.beginPath(); x.roundRect(X, Y, gw, gh, 18); x.stroke(); }
    x.fillStyle = C.mute; x.font = F("700", 23); x.fillText(r.n, X + 22, Y + 36); x.fillStyle = C.ink; x.font = MONO("700", 34); x.fillText(nf(r.v, r.v >= 1000 ? 0 : 2), X + 22, Y + 80); x.fillStyle = uc(r.d1); x.font = MONO("700", 22); x.fillText(pc(r.d1), X + 22, Y + 104);
    sparkC(x, r.sp, X + gw - 200, Y + 22, 176, 76, uc(r.d1), r.ma20, r.sig.length);
    let cx = X + 22; r.sig.slice(0, 2).forEach((g) => { if (cx < X + gw - 60) cx += chip(g.t, cx, Y + 114, gc(g.g), 17) + 6; }); });
  yy += 3 * (gh + 14) + 6;
  x.fillStyle = C.gold; x.font = F("800", 25); x.fillText("금리 · 환율 · 원자재 · 심리", 64, yy + 22); x.fillStyle = C.mute; x.font = F("500", 19); x.fillText("점선 = 20일선 · 골드 링 = 오늘 신호", W - 64 - x.measureText("점선 = 20일선 · 골드 링 = 오늘 신호").width, yy + 22); yy += 38;
  const mh = 50; D.mc.forEach((r, i) => { const Y = yy + i * mh; if (i % 2 === 0) { x.fillStyle = C.panel; x.fillRect(48, Y - 4, W - 96, mh); } if (!r) return;
    x.fillStyle = C.ink; x.font = F("700", 23); x.fillText(r.n, 68, Y + 29); x.font = MONO("700", 25); const val = (r.u === "$" ? "$" : "") + nf(r.v, r.v >= 1000 ? 0 : 2) + (r.u && r.u !== "$" ? r.u : ""); x.fillText(val, 380 - x.measureText(val).width + 90, Y + 29);
    x.fillStyle = uc(r.d1); x.font = MONO("700", 22); const p = pc(r.d1); x.fillText(p, 610 - x.measureText(p).width, Y + 29);
    if (r.sig[0]) chip(r.sig[0].t, 628, Y + 6, gc(r.sig[0].g), 16);
    sparkC(x, r.sp.slice(-30), 866, Y + 6, 150, 32, uc(r.d1), r.ma20.slice(-30), r.sig.length); });
  yy += 8 * mh + 18;
  // 제로가 정리한 오늘의 신호
  const zi = await zeroImg(); x.save(); x.beginPath(); x.arc(108, yy + 50, 46, 0, Math.PI * 2); x.clip(); x.drawImage(zi, 62, yy + 4, 92, 92); x.restore();
  x.fillStyle = C.gold; x.font = F("800", 25); x.fillText("제로가 짚은 오늘의 신호", 176, yy + 28);
  x.font = F("600", 22); let ly = yy + 62; const order = sigs.slice().sort((a, b) => (b.ma || 0) - (a.ma || 0));
  if (!order.length) { x.fillStyle = C.ink; x.fillText("특별히 걸린 신호가 없는 조용한 날이에요. 추세 그대로예요.", 176, ly); }
  else { let col2 = 0; order.slice(0, 6).forEach((g, i) => { const X = 176 + (i % 2) * 420, Y = ly + Math.floor(i / 2) * 32; x.fillStyle = gc(g.g); x.fillText("●", X, Y); x.fillStyle = C.ink; const t = `${g.n} ${g.t}`; x.fillText(wrapT(x, t, 390, 1)[0], X + 26, Y); col2++; });
    if (order.length > 6) { x.font = F("600", 21); x.fillStyle = C.mute; const t = `외 ${order.length - 6}개는 위 칩에`; x.fillText(t, W - 64 - x.measureText(t).width, yy + 28); } }
  // 시장마다 마지막 값이 언제 것인지: 장 마감 종가인지, 장중 값인지
  const now = Date.now(), etNow = new Date(now).toLocaleString("en-CA", { timeZone: "America/New_York", hour12: false }), etD = etNow.slice(0, 10), etM = +etNow.slice(12, 14) * 60 + +etNow.slice(15, 17);
  const kD = kstD(now), kM = (new Date(now + 9 * 3600e3).getUTCHours()) * 60 + new Date(now).getUTCMinutes(), last = (ids) => D.ix.filter((r, i) => r && ids.includes(i)).map((r) => r.d).sort().at(-1);
  const usD = last([0, 1, 2, 3]), krD = last([4, 5]);
  const usT = usD ? (usD === etD && etM >= 570 && etM < 960 ? `${kstMD(usD)} 장중(${kstHM(now).slice(-5)})` : `${kstMD(usD)} 종가`) : "-";
  const krT = krD ? (krD === kD && kM >= 540 && kM < 930 ? `${kstMD(krD)} 장중(${kstHM(now).slice(-5)})` : `${kstMD(krD)} 종가`) : "-";
  cardFoot(x, W, H, C, F, "자료 · 야후 파이낸스 시세로 계산 · 빨강은 주식에 우호, 파랑은 부담 · 투자 권유 아님",
    `기준 · 미국 지수 ${usT} · 한국 지수 ${krT} · 금리·환율·원자재·코인은 ${day === kD ? "생성 시점 값" : kstMD(day) + " 마지막 값"} · 생성 ${kstHM(now)}`);
  return c;
}
async function mxMake() { const day = $("mxD").value || kstD(Date.now()); $("mxMsg").textContent = "시세 모아 그리는 중… (10초쯤)"; const c = await macroCard(day).catch(() => null); if (!c) { $("mxMsg").textContent = "그날 시세를 못 받았어요."; return null; } $("mxMsg").textContent = ""; $("mxPv").src = c.toDataURL("image/png"); $("mxBox").hidden = false; return c; }
$("mxDl").onclick = async () => { const c = await mxMake(); if (!c) return; const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = `AI이현_매크로_${$("mxD").value}.png`; a.click(); $("mxMsg").textContent = "내려받았어요."; };
$("mxCp").onclick = () => copyCanvas(mxMake, "mxMsg");
if (!$("mxD").value) $("mxD").value = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
async function loadSoc(force) {
  if (SOC && !force) return renderSoc();
  $("sRe").disabled = true; if (force) $("sAt").textContent = "받고 해석하는 중… (40초쯤)";
  if (!force && !SOC) $("sAt").textContent = `${SF.days}일치 불러오는 중…`;
  try { SOC = await api(`op=soc&days=${SF.days}` + (force ? "&force=1" : "")); renderSoc(); } catch { $("sPeople").innerHTML = `<p class="msg no">못 불러왔어요. '새로 받기'를 눌러 주세요.</p>`; }
  $("sRe").disabled = false;
}
$("sRe").onclick = () => loadSoc(true);
function renderSoc() {
  if (!$("sImgD").value) $("sImgD").value = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  $("sAt").textContent = new Date(SOC.at).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) + " 기준";
  const E = SOC.errs || {}, en = Object.keys(E); $("sErr").hidden = !en.length;
  $("sErr").textContent = en.length ? "못 받은 곳: " + en.map((k) => ({ truth: "트루스소셜", reddit: "레딧", ai: "AI 해석" })[k] || k).join(", ") : "";
  const when = (t) => (t ? ago(new Date(t).toISOString()) : "");
  renderSocFil();
  const vis = SOC.people.filter((p) => SF.who === "all" || p.id === SF.who).map((p) => ({ ...p, picks: p.picks.filter((x) => socPass(p, x)) })).filter((p) => p.picks.length || (SF.who !== "all" && !SF.q));
  const ckBtn = (p) => { if (!p.picks.length) return ""; const n = p.picks.filter((x) => !(SOC.seen || []).includes(x.link)).length; return n ? `<button type="button" class="btn y s" data-spck="${esc(p.id)}">뉴스 확인 (${n})</button>` : `<button type="button" class="btn g s" data-spck="${esc(p.id)}" title="다시 누르면 확인을 풀어요">✓ 확인함</button>`; };
  if (!vis.length) { $("sPeople").innerHTML = `<p class="note">조건에 맞는 발언이 없어요.${SF.seen === "unseen" ? " 다 봤어요 👍" : ""}</p>`; }
  else $("sPeople").innerHTML = vis.map((p) => `<article class="sp"><div class="row" style="justify-content:space-between;align-items:center;gap:8px"><h3 style="margin:0">${esc(p.who)}</h3>${ckBtn(p)}</div>${p.mood ? `<p class="note" style="margin:0">${esc(p.mood)}</p>` : ""}
    ${p.picks.map((x) => `<div class="it ${esc(x.impact)}${(SOC.seen || []).includes(x.link) ? " seen" : ""}"><div><label class="sck" title="봤어요"><input type="checkbox" data-sseen="${esc(x.link)}"${(SOC.seen || []).includes(x.link) ? " checked" : ""}></label> <span class="imp ${esc(x.impact)}">${esc(x.impact)}</span> <b>${esc(x.take)}</b></div><div class="note">${x.post ? "💬 본인 게시글 · " : ""}<a href="${esc(x.link)}" target="_blank" rel="noopener">${esc(x.t.slice(0, 140))}</a> · ${esc(x.src)} · ${when(x.at)}</div>${x.stocks.length ? `<div>${x.stocks.map((k) => `<span class="stk">${esc(k)}</span>`).join("")}</div>` : ""}</div>`).join("") || `<p class="note" style="margin:0">최근 시장에 의미 있는 발언이 없어요.</p>`}
    ${p.raw.length ? `<details><summary>원문 헤드라인 ${p.raw.length}개</summary><ul style="margin:4px 0 0;padding-left:18px">${p.raw.map((x) => `<li class="note"><a href="${esc(x.link)}" target="_blank" rel="noopener">${esc(x.t.slice(0, 160))}</a> · ${when(x.at)}</li>`).join("")}</ul></details>` : ""}</article>`).join("");
  ;const R = SOC.reddit; if (!R) { $("sWsb").innerHTML = `<p class="note">레딧에서 못 받았어요.</p>`; return; }
  const max = R.top[0]?.v || 1;
  $("sWsb").innerHTML = `<div class="two"><div>${R.top.map((t) => `<div class="row" style="gap:8px;margin:3px 0"><b class="num" style="width:56px">${esc(t.s)}</b><div class="bar" style="width:${Math.max(4, (t.v / max) * 70)}%"></div><span class="note num">${t.v}</span></div>`).join("") || `<p class="note">없어요</p>`}</div><div><h3>인기 글</h3><ul style="margin:0;padding-left:18px">${R.posts.map((p) => `<li><a href="${esc(p.link)}" target="_blank" rel="noopener" style="color:inherit">${esc(p.t)}</a> <span class="note">▲${p.score}</span></li>`).join("")}</ul></div></div>`;
}

// ── 내 계좌
let KW = null;
async function renderKw() {
  if (!KW) KW = await api("op=kw").catch(() => ({}));
  const on = KW.key && KW.proxy, at = ACCT.kwAt ? new Date(ACCT.kwAt).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
  $("kwBox").innerHTML = on ? `<span class="note" style="margin:0">키움 연결됨${at ? ` · 마지막 ${at}` : ""} · 매일 아침 자동으로 받아요</span><button type="button" class="btn y s" data-kw="7">키움에서 지금 받기</button><button type="button" class="btn g s" data-kw="90">최근 90일 체결 한 번에</button><button type="button" class="btn g s" data-kwip="1">나가는 IP 확인</button>`
    : `<span class="note" style="margin:0">키움 자동 연결 준비 중: Vercel에 ${[!KW.key && "KIWOOM_APPKEY · KIWOOM_SECRETKEY", !KW.proxy && "OUTBOUND_PROXY_URL"].filter(Boolean).join(", ")} 를 넣으면 켜져요.</span>${KW.proxy ? `<button type="button" class="btn g s" data-kwip="1">나가는 IP 확인</button>` : ""}`;
}
// 복기 탭 위쪽: 키움 체결을 바로 받아 오기 (연결 전이면 엑셀 올리기를 펼쳐 둠)
async function renderKwRv() {
  if (!KW) KW = await api("op=kw").catch(() => ({}));
  const on = KW.key && KW.proxy, at = ACCT.kwAt ? new Date(ACCT.kwAt).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
  $("kwRv").innerHTML = on ? `<span class="note" style="margin:0">키움 체결 자동 연동${at ? ` · 마지막 ${at}` : ""} · 매일 아침 자동</span><button type="button" class="btn y s" data-kw="7">최근 1주 받기</button><button type="button" class="btn g s" data-kw="30">1달</button><button type="button" class="btn g s" data-kw="90">3달</button>`
    : `<span class="note" style="margin:0">키움 연결 전이에요. 내 계좌 탭의 안내대로 키를 넣으면 여기서 바로 받아져요.</span>`;
  $("xlsWrap").open = !on;
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-kw],[data-kwip]"); if (!b) return;
  const m = b.closest("#kwRv") ? $("kwRvMsg") : $("acctMsg"); b.disabled = true;
  if (b.dataset.kwip) { try { const j = await api("op=kwip"); m.textContent = `사이트가 키움으로 나가는 IP: ${j.ip} (키움에 등록한 IP와 같아야 해요)`; } catch { m.textContent = "프록시로 나가지 못했어요. OUTBOUND_PROXY_URL 값을 확인해 주세요."; } b.disabled = false; return; }
  m.textContent = `키움에서 받는 중… (${+b.dataset.kw >= 30 ? "1분쯤" : "10초쯤"})`;
  try { const j = await api("", { op: "kwsync", days: +b.dataset.kw }); const a = await api("op=acct"); ACCT = { cash: 0, cashUsd: 0, ...a.acct }; TRADES = a.trades || []; m.textContent = `받았어요. 보유 ${j.hold}종목, 새 체결 ${j.added}건.`; renderAcct(); renderTrades(); renderKwRv(); }
  catch (err) { m.textContent = "키움에서 못 받았어요. IP 등록(키움)과 프록시 허용 목록(api.kiwoom.com)을 확인해 주세요."; }
  b.disabled = false;
});
// ── 스승님들의 훈수 (내 계좌 아래)
let ADV = null;
function renderAdv() {
  const NM = { buffett: "워런 버핏", lynch: "피터 린치", oneil: "윌리엄 오닐", livermore: "제시 리버모어", dalio: "레이 달리오", druckenmiller: "스탠리 드러켄밀러", kostolany: "앙드레 코스톨라니", zero: "제로 (AI)" };
  const a = ADV, nm = (id) => INFO.find((m) => m.id === id)?.name || NM[id] || id;
  $("advGo").textContent = a?.list?.length ? "다시 받기" : "훈수 받기";
  if (!a?.list?.length) { $("advAt").textContent = ""; $("advSum").innerHTML = ""; $("advList").innerHTML = `<p class="note">'훈수 받기'를 누르면 제로(구독 Claude)가 처리해요. 최대 1시간 걸려요.</p>`; return; }
  const d = new Date(a.at), stale = ACCT.at && a.acctAt && ACCT.at > a.acctAt;
  $("advAt").textContent = `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")} 기준${stale ? " · 그 뒤 계좌가 바뀌었어요" : ""}`;
  $("advSum").innerHTML = a.common || a.split ? `<div class="advs">${a.common ? `<b>공통으로 짚은 것</b> ${esc(a.common)}` : ""}${a.split ? `<br><b>의견이 갈린 것</b> ${esc(a.split)}` : ""}</div>` : "";
  const cls = { 칭찬: "g", 격려: "g", 경고: "w", 걱정: "w" };
  $("advList").innerHTML = a.list.map((x) => `<div class="advc"><div class="hd">${face(x.id)}<div><b>${esc(nm(x.id))}</b> <span class="md ${cls[x.mood] || ""}">${esc(x.mood || "")}</span><div style="font-weight:600">${esc(x.head || "")}</div></div></div><p>${esc(x.text || "")}</p>${x.todo?.length ? `<ul>${x.todo.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}<div><button type="button" class="btn g s" data-advchat="${esc(x.id)}">더 여쭤보기</button></div></div>`).join("");
}
async function loadAdv() { if (!PUB) return; try { ADV = await api("op=advice"); } catch {} renderAdv(); }
document.addEventListener("click", async (e) => {
  const c = e.target.closest("[data-advchat]"); if (c) { showTab("masters"); setMV(c.dataset.advchat); return; }
  if (e.target.id !== "advGo") return; const b = e.target; b.disabled = true; b.textContent = "스승님들이 계좌를 보는 중…";
  try { ADV = await api("", { op: "advice" }); renderAdv(); } catch (er) { const m = String(er?.message || ""); $("advList").innerHTML = `<p class="msg no">훈수를 못 받았어요 (${esc(m === "empty" ? "저장된 계좌가 비어 있어요. '저장'을 먼저 눌러 주세요" : m === "ai" ? "AI 답을 못 받았어요. 잠시 뒤 다시 눌러 주세요" : m || "연결 오류")}).</p>`; b.textContent = "다시 받기"; }
  b.disabled = false;
});
async function renderAcct() {
  if (!PUB) { $("hold").innerHTML = ""; $("acctSum").innerHTML = ""; $("kwBox").innerHTML = ""; $("advList").innerHTML = $("advSum").innerHTML = ""; $("cash").value = $("cashUsd").value = ""; return; }
  if (!ADV) loadAdv(); // 비공개면 아예 그리지 않음
  renderKw();
  $("cash").value = ACCT.cash || ""; $("cashUsd").value = ACCT.cashUsd || "";
  const syms = ACCT.hold.map((h) => h.sym);
  if (syms.length) try { const j = await api("op=quote&s=" + encodeURIComponent(syms.join(","))); Q = j.q; FX = j.fx || FX;
    // 코스닥 종목이 .KS로 들어와 있으면 .KQ로 고쳐서 저장
    let fixed = 0; ACCT.hold.forEach((h) => { const f = Q[h.sym]?.sym; if (f && f !== h.sym) { Q[f] = Q[h.sym]; h.sym = f; fixed++; } }); if (fixed) api("", { op: "acct", acct: ACCT }).then((r) => (ACCT = r.acct)).catch(() => {});
  } catch {}
  let tot = (+ACCT.cash || 0) + (+ACCT.cashUsd || 0) * FX, buy = 0, today = 0;
  const rows = ACCT.hold.map((h, i) => { const q = Q[h.sym], k = h.cur === "USD" ? FX : 1, p = q?.p, v = p != null ? p * h.qty * k : null, cost = h.avg * h.qty * k; if (v != null) { tot += v; today += (p - (q.prev || p)) * h.qty * k; } buy += cost; return { h, i, p, v, cost, pl: v != null && cost ? (v / cost - 1) * 100 : null }; });
  const stockV = rows.reduce((t, r) => t + (r.v || 0), 0);
  $("hold").innerHTML = rows.map(({ h, i, p, v, pl }) => `<tr><td><b>${esc(h.name || h.sym)}</b><br><span class="note num">${esc(h.sym)}</span></td><td class="r"><span class="mz">${fmt(h.qty, h.qty % 1 ? 4 : 0)}</span></td><td class="r"><span class="mz">${fmt(h.avg, h.cur === "USD" ? 2 : 0)}</span></td><td class="r">${p != null ? fmt(p, h.cur === "USD" ? 2 : 0) : "-"}</td><td class="r"><span class="mz">${won(v)}</span></td><td class="r ${ud(pl)}">${pct(pl)}</td><td class="r">${v && tot ? fmt((v / tot) * 100, 1) + "%" : "-"}</td><td><button type="button" class="btn g s" data-hdel="${i}" aria-label="빼기">✕</button></td></tr>`).join("") || `<tr><td colspan="8" class="note">아래에서 보유 종목을 더해 주세요.</td></tr>`;
  const plAll = buy ? (stockV / buy - 1) * 100 : null;
  $("acctSum").innerHTML = `<div class="card" style="flex:1 1 180px"><div class="k">총 자산</div><div class="v mz">${won(tot)}원</div></div><div class="card" style="flex:1 1 180px"><div class="k">주식 손익</div><div class="v ${ud(plAll)}"><span class="mz">${won(stockV - buy)}원</span></div><div class="c"><span class="${ud(plAll)}">${pct(plAll)}</span></div></div><div class="card" style="flex:1 1 180px"><div class="k">오늘 변동</div><div class="v ${ud(today)}"><span class="mz">${won(today)}원</span> <small>${tot ? pct((today / tot) * 100) : ""}</small></div><div class="c"><span>환율 ${fmt(FX, 1)}원</span></div></div>`;
}
$("holdAdd").onsubmit = async (e) => {
  e.preventDefault(); const raw = $("hSym").value.trim(); if (!raw) return; $("acctMsg").textContent = "종목 찾는 중…";
  try { const r = await api("op=sym&s=" + encodeURIComponent(raw)); ACCT.hold.push({ sym: r.sym, name: r.name, qty: +$("hQty").value || 0, avg: +$("hAvg").value || 0, cur: r.cur === "KRW" ? "KRW" : "USD" }); $("hSym").value = $("hQty").value = $("hAvg").value = ""; $("acctMsg").textContent = `${r.name || r.sym} 더했어요. '저장'을 눌러 주세요.`; renderAcct(); }
  catch { $("acctMsg").textContent = "그 코드로 종목을 못 찾았어요. 한국은 6자리 숫자, 미국은 AAPL처럼 적어 주세요."; }
};
document.addEventListener("click", (e) => { const b = e.target.closest("[data-hdel]"); if (!b) return; ACCT.hold.splice(+b.dataset.hdel, 1); renderAcct(); $("acctMsg").textContent = "'저장'을 눌러야 반영돼요."; });
$("acctSave").onclick = async () => { ACCT.cash = +$("cash").value || 0; ACCT.cashUsd = +$("cashUsd").value || 0; try { const j = await api("", { op: "acct", acct: ACCT }); ACCT = j.acct; $("acctMsg").textContent = "저장했어요."; renderAcct(); } catch { $("acctMsg").textContent = "저장하지 못했어요."; } };

// ── 복기
const saveTrades = () => api("", { op: "trades", trades: TRADES });
let selT = null;
function renderTrades() {
  TRADES.sort((a, b) => b.date.localeCompare(a.date));
  const n = TRADES.length, rv = TRADES.filter((t) => t.rv).length;
  $("tSum").textContent = n ? `${n}건 · 복기 ${rv}건` : "";
  $("trades").innerHTML = TRADES.map((t) => `<tr class="trow${t.id === selT ? " sel" : ""}" data-tid="${t.id}"><td class="num">${t.date}</td><td>${esc(t.name || t.sym)}${t.src === "kiwoom" ? ` <span class="note" title="키움에서 자동으로 받은 체결">키움</span>` : ""}</td><td><span class="chip ${t.side}">${t.side}</span></td><td class="r">${fmt(t.price, t.price % 1 ? 2 : 0)}</td><td class="r">${fmt(t.qty, t.qty % 1 ? 4 : 0)}</td><td class="r">${t.rv ? `<b>${esc(t.rv.grade)}</b>` : ""}</td></tr>`).join("") || `<tr><td colspan="6" class="note">위의 '최근 1주 받기'를 누르면 키움 체결이 들어와요.</td></tr>`;
}
$("tAdd").onsubmit = async (e) => {
  e.preventDefault(); const raw = $("tSym").value.trim(); if (!raw || !$("tDate").value) return;
  let r = null; try { r = await api("op=sym&s=" + encodeURIComponent(raw)); } catch {}
  TRADES.push({ id: uid(), date: $("tDate").value, sym: r?.sym || raw, name: r?.name || raw, side: $("tSide").value, price: +$("tPrice").value || 0, qty: +$("tQty").value || 0, memo: "", feel: "" });
  $("tSym").value = $("tPrice").value = $("tQty").value = ""; renderTrades(); saveTrades().catch(() => {});
};
document.addEventListener("click", (e) => { const r = e.target.closest("[data-tid]"); if (!r) return; selT = r.dataset.tid; renderTrades(); renderTrade(); });
async function renderTrade() {
  const t = TRADES.find((x) => x.id === selT); if (!t) return;
  const box = $("tDetail");
  box.innerHTML = `<h2 style="margin:0">${esc(t.name || t.sym)} <span class="chip ${t.side}">${t.side}</span> <span class="num">${t.date}</span></h2>
    <p class="note num" style="margin:4px 0 0">${esc(t.sym)} · ${fmt(t.price, t.price % 1 ? 2 : 0)} × ${fmt(t.qty, t.qty % 1 ? 4 : 0)}</p>
    <canvas class="eq" id="tChart" style="height:200px;margin-top:8px"></canvas><p class="note" id="tAfter" style="margin:4px 0 0"></p>
    <div class="row" style="margin-top:8px"><label class="note">그때 기분 <select id="tFeel"><option value="">-</option>${["확신", "불안", "조급", "욕심", "공포", "덤덤", "충동"].map((f) => `<option ${t.feel === f ? "selected" : ""}>${f}</option>`).join("")}</select></label></div>
    <textarea id="tMemo" rows="3" placeholder="왜 샀는지/팔았는지, 그때 본 뉴스나 차트" style="margin-top:6px">${esc(t.memo)}</textarea>
    <div class="row" style="margin-top:6px"><input id="tSymFix" value="${esc(t.sym)}" style="width:120px" aria-label="종목코드"><button type="button" class="btn y s" id="tRv">AI 복기</button><button type="button" class="btn g s" id="tDel">이 기록 지우기</button><span class="msg" id="tMsg" style="margin:0"></span></div>
    <div id="tRvBox" style="margin-top:10px"></div>`;
  renderRv(t);
  try {
    const g = await api(`op=chart&s=${encodeURIComponent(t.sym)}&r=5y`);
    const k = Math.max(0, g.rows.findIndex((r) => r.d >= t.date)), part = g.rows.slice(Math.max(0, k - 60), k + 61), mi = Math.min(60, k);
    line($("tChart"), part.map((r) => r.c), { color: css("--ink"), mark: mi, markColor: t.side === "매수" ? css("--up") : css("--down"), pad: 8 });
    const p0 = g.rows[k]?.c; $("tAfter").textContent = `${g.src === "kiwoom" ? "키움 차트 · " : ""}앞뒤 60거래일 · 점이 매매한 날 · 그 뒤 ` + [5, 20, 60].map((n) => (g.rows[k + n] ? `${n}일 ${pct((g.rows[k + n].c / p0 - 1) * 100)}` : `${n}일 -`)).join(" · ");
  } catch { $("tAfter").textContent = "차트를 못 불러왔어요. 종목코드를 고쳐 주세요(한국 6자리, 미국 AAPL)."; }
}
function renderRv(t) {
  const r = t.rv; if (!r) { $("tRvBox").innerHTML = ""; return; }
  $("tRvBox").innerHTML = `<div class="row"><span class="grade">${esc(r.grade)}</span><span class="note">${esc(r.after || "")}</span></div><p style="margin:4px 0"><b>잘한 점</b> ${esc(r.good)}</p><p style="margin:4px 0"><b>아쉬운 점</b> ${esc(r.miss)}</p><p style="margin:4px 0"><b>교훈</b> ${esc(r.lesson)}</p>${(r.masters || []).map((m) => `<p style="margin:4px 0">💬 <b>${esc(m.name)}</b> ${esc(m.say)}</p>`).join("")}<p class="note" style="font-size:12px">대가들 말은 AI가 그 원칙으로 풀어본 것이에요.</p>`;
}
$("tDetail").addEventListener("change", (e) => { const t = TRADES.find((x) => x.id === selT); if (!t) return; if (e.target.id === "tMemo") t.memo = e.target.value; if (e.target.id === "tFeel") t.feel = e.target.value; if (e.target.id === "tSymFix" && e.target.value.trim()) { (async () => { try { const r = await api("op=sym&s=" + encodeURIComponent(e.target.value.trim())); t.sym = r.sym; t.name = r.name || t.name; } catch { t.sym = e.target.value.trim(); } saveTrades().catch(() => {}); renderTrades(); renderTrade(); })(); return; } saveTrades().catch(() => {}); });
$("tDetail").addEventListener("click", async (e) => {
  const t = TRADES.find((x) => x.id === selT); if (!t) return;
  if (e.target.id === "tDel") { if (e.target.dataset.sure !== "1") { e.target.dataset.sure = "1"; e.target.textContent = "한 번 더 누르면 지워요"; return; } TRADES = TRADES.filter((x) => x !== t); selT = null; saveTrades().catch(() => {}); renderTrades(); $("tDetail").innerHTML = `<p class="note">지웠어요.</p>`; }
  if (e.target.id === "tRv") { t.memo = $("tMemo").value; t.feel = $("tFeel").value; e.target.disabled = true; $("tMsg").textContent = "제로(구독 Claude)가 복기하는 중… (최대 1시간)"; try { const r = await api("", { op: "review", t }); if (r.err) throw new Error(r.err); t.rv = r; await saveTrades(); $("tMsg").textContent = ""; renderRv(t); renderTrades(); } catch { $("tMsg").textContent = "복기를 못 했어요. 종목코드가 맞는지 보고 다시 눌러 주세요."; } e.target.disabled = false; }
});
// 키움 영웅문 체결내역 엑셀 → 매매 기록
const pickFile = (drop, input, fn) => { input.onchange = () => input.files[0] && fn(input.files[0]); ["dragover", "dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); if (ev === "drop" && e.dataTransfer.files[0]) fn(e.dataTransfer.files[0]); })); };
pickFile($("xlsDrop"), $("xlsIn"), async (file) => {
  const m = $("xlsMsg"); m.className = "msg"; m.textContent = "읽는 중…";
  try {
    if (!window.XLSX) throw new Error("lib");
    const buf = await file.arrayBuffer(); let wb;
    if (/\.csv$/i.test(file.name)) { let txt; try { txt = new TextDecoder("utf-8", { fatal: true }).decode(buf); } catch { txt = new TextDecoder("euc-kr").decode(buf); } wb = XLSX.read(txt.replace(/^\uFEFF/, ""), { type: "string", raw: true }); } // 키움 CSV는 한글 인코딩(EUC-KR)일 때가 많아요
    else wb = XLSX.read(buf, { type: "array", cellDates: true });
    const sh = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(sh, { header: 1, raw: false, defval: "" });
    const hi = rows.findIndex((r) => r.some((c) => /종목/.test(c)) && r.some((c) => /체결|매매|구분|단가|수량/.test(c))); if (hi < 0) throw new Error("head");
    const H = rows[hi].map((c) => String(c).replace(/\s/g, "")), col = (re) => H.findIndex((c) => re.test(c));
    const cD = col(/체결일|주문일|매매일|일자|날짜/), cN = col(/종목명/), cC = col(/종목코드|코드/), cS = col(/매매구분|구분|매도수|매수도/), cP = col(/체결단가|체결가|단가|평균가/), cQ = col(/체결수량|수량/);
    if (cN < 0 && cC < 0) throw new Error("head");
    const day = (v) => { const s = String(v).replace(/[^\d]/g, ""); return s.length >= 8 ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : ""; };
    const num = (v) => +String(v).replace(/[^\d.-]/g, "") || 0;
    let lastD = "", add = 0, skip = 0; const seen = new Set(TRADES.map((t) => [t.date, t.name, t.side, t.price, t.qty].join("|")));
    for (const r of rows.slice(hi + 1)) {
      const d = cD >= 0 ? day(r[cD]) || lastD : lastD; if (d) lastD = d;
      const name = cN >= 0 ? String(r[cN]).trim() : "", code = cC >= 0 ? String(r[cC]).trim().replace(/^A/, "") : "", sideRaw = cS >= 0 ? String(r[cS]) : "";
      const side = /매도/.test(sideRaw) ? "매도" : /매수/.test(sideRaw) ? "매수" : ""; const price = cP >= 0 ? num(r[cP]) : 0, qty = cQ >= 0 ? num(r[cQ]) : 0;
      if (!d || (!name && !code) || !side || !qty) continue;
      const key = [d, name || code, side, price, qty].join("|"); if (seen.has(key)) { skip++; continue; } seen.add(key);
      TRADES.push({ id: uid(), date: d, sym: /^\d{6}$/.test(code) ? code + ".KS" : code || "", name: name || code, side, price, qty, memo: "", feel: "" }); add++;
    }
    await saveTrades(); renderTrades();
    m.textContent = `${add}건을 더했어요${skip ? ` (이미 있는 ${skip}건은 건너뜀)` : ""}. 종목코드가 비어 있으면 매매를 눌러 코드를 적어 주세요.`;
  } catch (e) { m.className = "msg no"; m.textContent = e.message === "head" ? "체결내역 표의 머리줄(종목명·매매구분·체결단가·체결수량)을 못 찾았어요. 영웅문에서 '체결내역'을 엑셀로 저장해 올려 주세요." : "파일을 못 읽었어요."; }
});

boot();

// 내 계좌 공개/비공개: 열 때마다 비공개로 시작, 비밀번호를 넣어야 공개 (이 탭을 닫으면 다시 비공개)
var PUB = false; try { PUB = sessionStorage.getItem("stk-acct-pub") === "1"; } catch {}
function setPv(on) { PUB = on; try { sessionStorage.setItem("stk-acct-pub", on ? "1" : "0"); } catch {} $("acct").classList.toggle("priv", !on); $("pvPriv").setAttribute("aria-pressed", !on); $("pvPub").setAttribute("aria-pressed", on); if (on) $("pvForm").hidden = true;
  $("hist").classList.toggle("priv", !on); $("hvPriv").setAttribute("aria-pressed", !on); $("hvPub").setAttribute("aria-pressed", on); if (on) $("hvForm").hidden = true; renderAcct(); if (!$("hist").hidden) loadHist(); }
setPv(PUB);
$("pvPriv").onclick = () => { setPv(false); $("pvForm").hidden = true; };
$("pvPub").onclick = async () => { if (PUB) return; $("pvForm").hidden = false; $("pvNew").hidden = true; $("pvMsg").textContent = ""; $("pvPin").value = ""; $("pvPin").focus();
  try { const j = await api("", { op: "acctpin", check: true }); if (!j.set) { $("pvGo").textContent = "이 비밀번호로 정하고 공개"; $("pvMsg").textContent = "처음이에요. 쓸 비밀번호(4자 이상)를 정해 주세요."; } else $("pvGo").textContent = "공개로 전환"; } catch {} };
$("pvChg").onclick = () => { $("pvNew").hidden = !$("pvNew").hidden; $("pvGo").textContent = $("pvNew").hidden ? "공개로 전환" : "비밀번호 바꾸기"; $("pvMsg").textContent = $("pvNew").hidden ? "" : "지금 비밀번호와 새 비밀번호를 넣어 주세요."; };
$("pvForm").onsubmit = async (e) => { e.preventDefault(); const pin = $("pvPin").value, nw = $("pvNew").hidden ? "" : $("pvNew").value;
  try { const j = await api("", { op: "acctpin", pin, newPin: nw || undefined }); $("pvPin").value = $("pvNew").value = ""; $("pvNew").hidden = true; setPv(true); $("pvMsg").textContent = j.changed ? "비밀번호를 바꿨어요." : ""; }
  catch (err) { $("pvMsg").textContent = err?.message === "wrong" ? "비밀번호가 달라요." : err?.message === "short" ? "4자 이상으로 넣어 주세요." : "확인하지 못했어요."; } };

// ── 대가 회의실: 다 같이 묻기
const AK = { cur: null, list: [], off: new Set(), chart: null };
const AKEX = ["지금 시장 상황을 어떻게 보세요? 다시 들어간다면 언제, 얼마쯤에서요?", "필라델피아 반도체가 고점에서 빠졌는데 지금 사도 될까요?", "코스피는 어디까지 보고 언제 비중을 늘릴까요?", "엔비디아를 지금 산다면 어디서 사고 어디서 손절할까요?"];
async function loadAsk() {
  $("akEx").innerHTML = AKEX.map((q, i) => `<button type="button" class="pill" data-akex="${i}">${esc(q)}</button>`).join("");
  try { AK.list = (await api("op=council")).list || []; } catch {} renderAkList();
  if (!AK.cur && AK.list[0]) openAsk(AK.list[0].id); else if (AK.cur) renderAsk();
}
function renderAkList() {
  $("akList").innerHTML = AK.list.map((x) => `<div class="row" style="align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--line)"><span class="note num">${new Date(x.at).toLocaleDateString("ko-KR")}</span><a href="#" data-akopen="${x.id}" style="flex:1">${esc(x.q)}</a><span class="num ${ud(x.avg)}">${x.avg > 0 ? "+" : ""}${x.avg}</span><button type="button" class="btn g s" data-akdel="${x.id}" aria-label="지우기">✕</button></div>`).join("") || `<p class="note">아직 물어본 게 없어요.</p>`;
}
async function openAsk(id) { try { AK.cur = await api("op=council&id=" + id); AK.off = new Set(); renderAsk(); } catch {} }
const akColor = (sc) => (sc >= 0 ? "var(--up)" : "var(--down)");
function renderAsk() {
  const c = AK.cur; if (!c) return; const M = (id) => mName(id), col = (id) => MCOL[id] || "#888";
  const f0 = c.focus[0], cur = f0?.cur === "KRW" || /^\^/.test(f0?.s || "") ? "" : "$";
  const board = c.ans.slice().sort((a, b) => b.score - a.score).map((x) => `<div class="akbar"><span class="nm">${face(x.id)}${esc(M(x.id))}</span><div class="tr"><div class="fl" style="${x.score >= 0 ? `left:50%;width:${x.score / 2}%` : `right:50%;width:${-x.score / 2}%`};background:${akColor(x.score)};opacity:${0.35 + (x.conf / 100) * 0.65}"></div></div><span class="num" style="font-size:13px"><b class="${ud(x.score)}">${esc(x.stance || "")}</b> · 확신 ${x.conf}</span></div>`).join("");
  // 진입 시점 타임라인 (지금 ~ 24개월)
  const rows = c.ans.slice().sort((a, b) => a.eta - b.eta), X = (m) => 2 + (m / 24) * 96;
  const tlLab = `<div style="position:relative;height:18px;font-size:12px;margin-left:150px" class="note">${[["지금", 0], ["3달", 3], ["6달", 6], ["1년", 12], ["2년", 24]].map(([n, m]) => `<span style="position:absolute;left:${X(m)}%;transform:translateX(-50%)">${n}</span>`).join("")}</div>`;
  const tl = rows.map((x) => `<div style="display:flex;align-items:center;gap:8px;height:28px"><span style="width:142px;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(M(x.id))}</span><div style="position:relative;flex:1;height:100%">${[0, 3, 6, 12, 24].map((m) => `<i style="position:absolute;left:${X(m)}%;top:0;bottom:0;width:1px;background:var(--line)"></i>`).join("")}<i style="position:absolute;left:${X(0)}%;width:${X(x.eta) - X(0)}%;top:50%;border-top:2px dashed ${col(x.id)}"></i><b title="${esc(x.when || "")}" style="position:absolute;left:${X(x.eta)}%;top:50%;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:${col(x.id)}"></b><span class="note" style="position:absolute;left:calc(${X(x.eta)}% + 10px);top:50%;transform:translateY(-50%);font-size:12px;white-space:nowrap">${x.eta ? x.eta + "달 뒤" : "지금"}</span></div></div>`).join("");
  const tlNames = "";
  $("akOut").innerHTML = `<section class="box"><h2>“${esc(c.q)}” <span>${new Date(c.at).toLocaleString("ko-KR")} · 대가 ${c.ans.length}명 평균 <b class="${ud(c.avg)}">${c.avg > 0 ? "+" : ""}${c.avg}</b></span></h2>
      ${c.sum?.consensus ? `<div class="advs"><b>공통된 생각</b> ${esc(c.sum.consensus)}${c.sum.split ? `<br><b>갈린 지점</b> ${esc(c.sum.split)}` : ""}${c.sum.tip ? `<br><b>오늘 기억할 것</b> ${esc(c.sum.tip)}` : ""}</div>` : ""}
      <h3 style="margin:10px 0 4px;font-size:15px">입장 비교 <span class="note" style="font-weight:400">왼쪽 약세 · 오른쪽 강세, 진할수록 확신</span></h3>${board}</section>
    <section class="box"><h2>${esc(f0.n)} 차트 위 대가들의 가격대 <span>진입·추가는 실선, 손절·목표는 점선. 이름을 눌러 켜고 끌 수 있어요.</span></h2>
      ${c.focus.length > 1 ? `<div class="row crow">${c.focus.map((f, i) => `<button type="button" class="pill" data-akf="${i}" aria-pressed="${(AK.fi || 0) === i}">${esc(f.n)}</button>`).join("")}</div>` : ""}
      <div class="akleg" id="akLeg" style="margin:6px 0"></div>
      <div id="akCh" style="height:420px;position:relative"></div>
      <p class="note" id="akTech" style="margin:6px 0 0"></p></section>
    <section class="box"><h2>언제 다시 들어가나 <span>대가마다 예상한 진입 시점</span></h2>${tlLab}${tl}${tlNames}</section>
    <div class="akcards">${c.ans.map((x) => `<div class="akc" style="border-top-color:${col(x.id)}"><div class="hd">${face(x.id)}<div><b>${esc(M(x.id))}</b> <span class="fqc" style="color:${akColor(x.score)}">${esc(x.stance || "")}</span><div style="font-weight:600">${esc(x.head || "")}</div></div></div><p>${esc(x.view || "")}</p><p><b>다시 들어간다면</b> ${esc(x.when || "")}</p>${x.levels.length ? `<div class="aklv">${x.levels.map((l) => `<span class="fqc">${esc(l.k)} ${cur}${fmt(l.p, l.p >= 1000 ? 0 : 2)}${c.focus.length > 1 ? ` <span class="note">${esc(l.s)}</span>` : ""}</span>`).join("")}</div>` : ""}${x.watch?.length ? `<div class="note">볼 신호: ${x.watch.map(esc).join(" · ")}</div>` : ""}<div><button type="button" class="btn g s" data-advchat="${x.id}">더 여쭤보기</button></div></div>`).join("")}</div>
    <p class="note">AI가 각 대가의 원칙으로 쓴 답이에요. 실제 발언이 아니고, 가격대는 질문 시점 시세를 근거로 한 예시예요.</p>`;
  drawAkChart();
}
async function drawAkChart() {
  const c = AK.cur, f = c.focus[AK.fi || 0] || c.focus[0], el = $("akCh"); if (!el || !f) return;
  if (typeof LightweightCharts === "undefined") return setTimeout(drawAkChart, 400);
  const t = f.tech; $("akTech").textContent = `${f.n} ${t.d} 기준 ${fmt(t.last, t.last >= 1000 ? 0 : 2)} · 20일선 ${fmt(t.ma20, 0)} · 50일선 ${fmt(t.ma50, 0)} · 200일선 ${fmt(t.ma200, 0)} · 52주 고점 대비 ${t.fromHi}% · RSI ${t.rsi}`;
  let g; try { g = await api(`op=chart&s=${encodeURIComponent(f.s)}&r=2y&i=1d`); } catch { el.innerHTML = `<p class="note">차트를 못 불러왔어요.</p>`; return; }
  const rows = (g.rows || []).filter((r) => r.c != null); try { AK.chart?.remove(); } catch {} AK.chart = null; el.innerHTML = ""; if (!rows.length) return;
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const ch = lwChart(el, { autoSize: true, layout: { background: { color: "transparent" }, textColor: css("--muted") || "#666" }, grid: { vertLines: { color: css("--line") }, horzLines: { color: css("--line") } }, rightPriceScale: { borderVisible: false }, timeScale: { borderVisible: false }, crosshair: { mode: 0 } });
  const up = css("--up") || "#e03131", dn = css("--down") || "#1971c2";
  const cs = ch.addCandlestickSeries({ upColor: up, downColor: dn, borderUpColor: up, borderDownColor: dn, wickUpColor: up, wickDownColor: dn });
  cs.setData(rows.map((r) => ({ time: r.d, open: r.o ?? r.c, high: r.h ?? r.c, low: r.l ?? r.c, close: r.c })));
  [[50, "#2f9e44"], [200, "#7048e8"]].forEach(([n, color]) => { const s = ch.addLineSeries({ color, lineWidth: 1, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false, title: n + "일선" }); const out = []; let sum = 0; rows.forEach((r, i) => { sum += r.c; if (i >= n) sum -= rows[i - n].c; if (i >= n - 1) out.push({ time: r.d, value: sum / n }); }); s.setData(out); });
  const ids = c.ans.filter((x) => x.levels.some((l) => l.s === f.s)).map((x) => x.id);
  $("akLeg").innerHTML = ids.map((id) => `<button type="button" class="pill" data-akm="${id}" aria-pressed="${!AK.off.has(id)}"><i style="background:${MCOL[id] || "#888"}"></i>${esc(mName(id))}</button>`).join("") || `<span class="note">이 종목에 가격대를 준 대가가 없어요.</span>`;
  c.ans.forEach((x) => { if (AK.off.has(x.id)) return; x.levels.filter((l) => l.s === f.s).forEach((l) => cs.createPriceLine({ price: l.p, color: MCOL[x.id] || "#888", lineWidth: /진입|추가/.test(l.k) ? 2 : 1, lineStyle: /진입|추가/.test(l.k) ? 0 : 2, axisLabelVisible: true, title: `${mName(x.id).split(" ").pop()} ${l.k}` })); });
  ch.timeScale().setVisibleRange({ from: rows[Math.max(0, rows.length - 260)].d, to: rows.at(-1).d });
  AK.chart = ch;
}
$("akForm").onsubmit = async (e) => { e.preventDefault(); const t = $("akIn").value.trim(); if (!t) return; const b = e.target.querySelector("button"); b.disabled = true;
  let s = 0; const tick = setInterval(() => ($("akMsg").textContent = `대가 8명에게 질문을 넘겼어요. 제로(구독 Claude)가 처리해요… ${Math.floor(++s / 60)}분 지남 (최대 1시간)`), 1000);
  try { AK.cur = await api("", { op: "council", text: t }); AK.off = new Set(); AK.fi = 0; $("akIn").value = ""; $("akMsg").textContent = ""; AK.list.unshift({ id: AK.cur.id, at: AK.cur.at, q: AK.cur.q, avg: AK.cur.avg }); renderAkList(); renderAsk(); }
  catch (er) { $("akMsg").textContent = `답을 못 받았어요 (${er?.message === "ai" ? "AI 응답 실패" : er?.message || "연결 오류"}). 다시 눌러 주세요.`; }
  clearInterval(tick); b.disabled = false; };
document.addEventListener("click", async (e) => {
  const x = e.target.closest("[data-akex]"); if (x) { $("akIn").value = AKEX[+x.dataset.akex]; $("akIn").focus(); return; }
  const o = e.target.closest("[data-akopen]"); if (o) { e.preventDefault(); AK.fi = 0; return openAsk(o.dataset.akopen); }
  const m = e.target.closest("[data-akm]"); if (m) { const id = m.dataset.akm; AK.off.has(id) ? AK.off.delete(id) : AK.off.add(id); return drawAkChart(); }
  const f = e.target.closest("[data-akf]"); if (f) { AK.fi = +f.dataset.akf; return renderAsk(); }
  const d = e.target.closest("[data-akdel]"); if (d) { if (d.dataset.sure !== "1") { d.dataset.sure = "1"; d.textContent = "한 번 더"; return; } await api("", { op: "council", del: d.dataset.akdel }).catch(() => {}); AK.list = AK.list.filter((y) => y.id !== d.dataset.akdel); if (AK.cur?.id === d.dataset.akdel) { AK.cur = null; $("akOut").innerHTML = ""; } renderAkList(); }
});

// ── 13F 탭
const F3 = { v: ls.get("stk-f13v", "rank"), r: ls.get("stk-f13r", "new"), agg: null, meta: null, fund: null, bt: null, busy: false };
const f3usd = (v) => (v == null ? "-" : v >= 1e9 ? "$" + (v / 1e9).toFixed(2) + "B" : v >= 1e6 ? "$" + (v / 1e6).toFixed(1) + "M" : "$" + Math.round(v).toLocaleString("en-US"));
const f3ch = (c) => (c === "N" || c === "new" ? `<span class="fqc N">새로 삼</span>` : c === "S" ? `<span class="fqc S">다 팖</span>` : typeof c === "number" && c !== 0 ? `<span class="fqc ${c > 0 ? "upc" : "dn"}">${c > 0 ? "+" : ""}${c}%</span>` : "");
const f3fn = (i) => F3.agg?.funds?.[i]?.ko || "?";
const f3sn = (o) => (o.ko ? `<b>${esc(o.ko)}</b> <span class="note">${esc(o.n)}</span>` : `<b>${esc(o.n)}</b>`) + (o.t ? ` <span class="note num">${esc(o.t)}</span>` : "");
async function loadF13(force) {
  try { const j = await api("op=f13"); F3.agg = j.agg; F3.meta = j.meta; } catch { $("fqInfo").textContent = "못 불러왔어요."; return; }
  const a = F3.agg; $("fqInfo").textContent = a ? `기준 ${a.period} 분기 · 유명 펀드 ${a.funds.length}곳 · ${new Date(a.at).toLocaleString("ko-KR")} 정리` : "처음이라 유명 펀드 45곳의 13F를 받아야 해요. 몇 분 걸려요.";
  renderF13();
  if ((!a || force) && !F3.busy) f13Pull(!!force);
}
async function f13Pull(force) {
  F3.busy = true; const b = $("fqRef"); b.disabled = true; let j = null;
  for (let i = 0; i < 15; i++) {
    $("fqInfo").textContent = `SEC에서 13F 받는 중… ${j ? `${j.got}/${j.total}곳` : ""} (${i + 1}번째 묶음, 1분쯤씩)`;
    try { j = await api("", { op: "f13refresh", force: force && i === 0 }); } catch (e) { $("fqInfo").textContent = `받다가 멈췄어요 (${e?.msg || e?.message || "연결 오류"}). '새 공시 확인'을 다시 누르면 이어서 받아요.`; break; }
    if (!j.left) break;
  }
  if (j && !j.left) {
    $("fqInfo").textContent = `${j.got}/${j.total}곳 받았어요. 순위표 만드는 중… (1분쯤)`;
    try { await api("", { op: "f13build" }); await loadF13(); } catch (e) { $("fqInfo").textContent = `순위표를 못 만들었어요 (${e?.msg || e?.message}). '새 공시 확인'을 다시 눌러 주세요.`; }
    const errs = Object.entries(j.err || {}); if (errs.length) $("fqInfo").insertAdjacentHTML("beforeend", ` <details style="display:inline"><summary class="note">못 받은 곳 ${errs.length}곳</summary>${errs.map(([k, v]) => `<div class="note">${esc(k)}: ${esc(v)}</div>`).join("")}</details>`);
  }
  F3.busy = false; b.disabled = false;
}
$("fqRef").onclick = () => f13Pull(false);
function renderF13() {
  const V = [["rank", "스마트머니 순위"], ["stock", "종목으로 찾기"], ["mine", "내 계좌와 겹치기"], ["fund", "기관 보기·따라 하기"]];
  $("fqNav").innerHTML = V.map(([k, n]) => `<button type="button" class="pill" data-fqv="${k}" aria-pressed="${F3.v === k}">${n}</button>`).join("");
  ["rank", "stock", "mine", "fund"].forEach((k) => ($("fq" + k[0].toUpperCase() + k.slice(1)).hidden = F3.v !== k));
  if (F3.v === "rank") renderFqRank(); if (F3.v === "mine") loadFqMine(); if (F3.v === "fund") renderFqStars();
}
function renderFqRank() {
  const a = F3.agg; if (!a) { $("fqRank").innerHTML = `<p class="note">아직 모은 13F가 없어요.</p>`; return; }
  const R = [["new", "새로 산 종목"], ["add", "많이 늘린 종목"], ["cut", "줄이거나 판 종목"], ["own", "많이 들고 있는 종목"]];
  const score = { new: (o) => o.h.filter((h) => h[2] === "N").length, add: (o) => o.h.filter((h) => typeof h[2] === "number" && h[2] >= 10).length, cut: (o) => o.h.filter((h) => h[2] === "S" || (typeof h[2] === "number" && h[2] <= -10)).length, own: (o) => o.h.filter((h) => h[1] > 0).length }[F3.r];
  const keep = { new: (h) => h[2] === "N", add: (h) => typeof h[2] === "number" && h[2] >= 10, cut: (h) => h[2] === "S" || (typeof h[2] === "number" && h[2] <= -10), own: (h) => h[1] > 0 }[F3.r];
  const list = a.list.map((o) => [o, score(o)]).filter(([, n]) => n > 0).sort((x, y) => y[1] - x[1] || y[0].val - x[0].val).slice(0, 30);
  $("fqRank").innerHTML = `<div class="row crow" style="margin-top:8px">${R.map(([k, n]) => `<button type="button" class="pill" data-fqr="${k}" aria-pressed="${F3.r === k}">${n}</button>`).join("")}</div>
    <p class="note" style="margin:4px 0">숫자는 펀드 수예요. 펀드 이름 옆은 그 펀드 안 비중과 지난 분기 대비 변화예요. 줄을 누르면 그 종목을 누가 들고 있는지 다 보여요.</p>`
    + list.map(([o, n]) => `<div class="fqr" data-fqs="${esc(o.t || o.n)}"><div>${f3sn(o)}</div><div class="fqcnt">${n}곳</div><div class="ch">${o.h.filter(keep).sort((x, y) => y[1] - x[1]).map((h) => `<span class="fqc">${esc(f3fn(h[0]))}${h[1] ? ` ${h[1]}%` : ""}</span>${f3ch(h[2])}`).join(" ")}</div></div>`).join("") || `<p class="note">없어요.</p>`;
}
function fqHolders(o) {
  return `<div style="margin-bottom:14px"><div>${f3sn(o)} <span class="note">· 유명 펀드 ${o.h.filter((h) => h[1] > 0).length}곳 보유</span></div><div class="tw"><table><thead><tr><th>기관</th><th class="r">비중</th><th>지난 분기 대비</th></tr></thead><tbody>${o.h.slice().sort((x, y) => y[1] - x[1]).map((h) => `<tr><td><a href="#" data-fqf="${F3.agg.funds[h[0]]?.cik}">${esc(f3fn(h[0]))}</a></td><td class="r">${h[1] ? h[1] + "%" : "-"}</td><td>${f3ch(h[2]) || (h[2] === 0 ? "그대로" : "")}</td></tr>`).join("")}</tbody></table></div></div>`;
}
async function fqStockSearch(q) {
  F3.v = "stock"; ls.set("stk-f13v", "stock"); renderF13(); $("fqSQ").value = q; $("fqSOut").innerHTML = `<p class="note">찾는 중…</p>`;
  try { const j = await api("op=f13stock&q=" + encodeURIComponent(q)); $("fqSOut").innerHTML = j.none ? `<p class="note">아직 모은 13F가 없어요.</p>` : j.list.map(fqHolders).join("") || `<p class="note">유명 펀드 45곳 중에는 들고 있는 곳이 없어요.</p>`; } catch { $("fqSOut").innerHTML = `<p class="msg no">못 찾았어요.</p>`; }
}
$("fqSForm").onsubmit = (e) => { e.preventDefault(); const q = $("fqSQ").value.trim(); if (q) fqStockSearch(q); };
async function loadFqMine() {
  $("fqMine").innerHTML = `<p class="note">내 계좌의 미국 종목을 찾는 중…</p>`;
  try { const j = await api("op=f13mine"); if (j.none) { $("fqMine").innerHTML = `<p class="note">아직 모은 13F가 없어요.</p>`; return; }
    if (!j.rows.length) { $("fqMine").innerHTML = `<p class="note">내 계좌에 미국 종목이 없어요. 거래이력 탭에서 미국 보유를 넣으면 여기서 볼 수 있어요.</p>`; return; }
    $("fqMine").innerHTML = `<p class="note" style="margin:4px 0 10px">내가 가진 미국 종목을 유명 펀드 중 누가 같이 들고 있고, 이번 분기에 늘렸는지 줄였는지예요.</p>` + j.rows.map((r) => r.o ? fqHolders(r.o) : `<div style="margin-bottom:10px"><b>${esc(r.name || r.sym)}</b> <span class="note num">${esc(r.sym)}</span> <span class="note">· 유명 펀드 중엔 없어요</span></div>`).join("");
  } catch { $("fqMine").innerHTML = `<p class="msg no">못 불러왔어요.</p>`; }
}
function renderFqStars() {
  const fs = F3.agg?.funds || []; $("fqStars").innerHTML = fs.map((f) => `<button type="button" class="pill" data-fqf="${f.cik}" aria-pressed="${F3.fund?.cik === f.cik}">${esc(f.ko)}</button>`).join("") || `<span class="note">유명 펀드를 받는 중이에요.</span>`;
  if (F3.fund) renderFqFund();
}
$("fqFForm").onsubmit = async (e) => { e.preventDefault(); const q = $("fqFQ").value.trim(); if (!q) return; $("fqFList").innerHTML = `<span class="note">찾는 중…</span>`;
  try { const j = await api("op=f13find&q=" + encodeURIComponent(q)); $("fqFList").innerHTML = j.list.map((x) => `<button type="button" class="pill" data-fqf="${x.cik}">${esc(x.name)} <span class="note num">${x.cik}</span></button>`).join("") || `<span class="note">못 찾았어요. 영어 이름으로 찾아 주세요.</span>`; } catch { $("fqFList").innerHTML = `<span class="note">못 찾았어요.</span>`; } };
async function openFqFund(cik) {
  F3.v = "fund"; ls.set("stk-f13v", "fund"); F3.bt = null; renderF13(); $("fqFOut").innerHTML = `<p class="note">SEC에서 받는 중…</p>`;
  try { F3.fund = await api("op=f13fund&cik=" + cik); F3.fund.cik = +F3.fund.cik; F3.fN = 60; renderFqStars(); } catch (e) { $("fqFOut").innerHTML = `<p class="msg no">못 받았어요: ${esc(e?.msg || e?.message)}</p>`; }
}
function renderFqFund() {
  const d = F3.fund; if (!d) return; if (d.none) { $("fqFOut").innerHTML = `<p class="note">${esc(d.name)}은(는) 13F를 낸 적이 없어요.</p>`; return; }
  const row = (r) => `<tr><td>${f3sn(r)}${r.pc ? ` <span class="fqc">${esc(r.pc)}</span>` : ""}</td><td class="r">${r.w != null ? r.w + "%" : ""}</td><td class="r">${f3usd(r.val)}</td><td>${f3ch(r.ch)}</td></tr>`;
  $("fqFOut").innerHTML = `<div class="row" style="align-items:baseline;gap:8px"><h3 style="margin:0">${esc(d.star || d.name)}</h3><span class="note">${esc(d.name)} · ${d.period} 분기 (${d.filed} 공시) · 총 ${f3usd(d.total)} · ${d.count}종목</span></div>
    <div class="row" style="margin:8px 0;gap:8px;align-items:center"><button type="button" class="btn y s" id="fqBtGo">따라 하기 백테스트</button><span class="note" style="margin:0">공시가 나온 날 상위 25종목을 비중대로 사서 다음 공시까지 들고 있었다면? (최근 8분기, S&P500과 비교)</span></div><div id="fqBt"></div>
    <div class="tw"><table><thead><tr><th>종목</th><th class="r">비중</th><th class="r">평가액</th><th>${esc(d.prevPeriod || "지난")} 대비</th></tr></thead><tbody>${d.rows.slice(0, F3.fN).map(row).join("")}</tbody></table></div>
    ${d.rows.length > F3.fN ? `<button type="button" class="btn g s" id="fqFMore" style="margin-top:6px">더 보기 (${d.rows.length - F3.fN}개)</button>` : ""}
    ${d.sold?.length ? `<details style="margin-top:10px"><summary><b>다 판 종목 ${d.sold.length}개</b></summary><div class="tw"><table><tbody>${d.sold.map((r) => `<tr><td>${f3sn(r)}</td><td class="r">${f3usd(r.val)}</td><td><span class="fqc S">다 팖</span></td></tr>`).join("")}</tbody></table></div></details>` : ""}`;
  if (F3.bt) renderFqBt();
}
async function runFqBt() {
  $("fqBt").innerHTML = `<p class="note">계산 중… (처음엔 1분쯤)</p>`; $("fqBtGo").disabled = true;
  try { F3.bt = await api("op=f13bt&cik=" + F3.fund.cik); if (F3.bt.err) throw new Error(F3.bt.err); renderFqBt(); } catch (e) { $("fqBt").innerHTML = `<p class="msg no">계산하지 못했어요 (${esc(e?.msg || e?.message)}).</p>`; }
  $("fqBtGo").disabled = false;
}
function renderFqBt() {
  const b = F3.bt; if (!b?.curve) return;
  $("fqBt").innerHTML = `<div class="row" style="gap:8px;margin-bottom:6px"><div class="card" style="flex:1 1 160px"><div class="k">따라 했다면</div><div class="v ${ud(b.ret)}">${pct(b.ret)}</div><div class="c note">${b.from} ~ ${b.to}</div></div><div class="card" style="flex:1 1 160px"><div class="k">S&P500</div><div class="v ${ud(b.spy)}">${pct(b.spy)}</div></div><div class="card" style="flex:1 1 160px"><div class="k">차이</div><div class="v ${ud(b.ret - b.spy)}">${pct(b.ret - b.spy)}</div></div></div>
    <div style="position:relative"><canvas id="fqCv" style="width:100%;height:260px;display:block;touch-action:none"></canvas><div class="tip" id="fqTip" hidden></div></div>
    <div class="tw" style="margin:8px 0 14px"><table><thead><tr><th>공시일</th><th>분기</th><th class="r">그 다음 공시까지</th><th class="r">따라 산 비율</th><th>상위 종목</th></tr></thead><tbody>${b.per.map((p) => `<tr><td class="num">${p.filed}</td><td class="num">${p.period}</td><td class="r ${ud(p.ret)}">${pct(p.ret)}</td><td class="r">${p.cover}%</td><td class="note">${p.top.join(", ")}</td></tr>`).join("")}</tbody></table></div>
    <p class="note" style="margin:-8px 0 12px">'따라 산 비율'은 13F 금액 중 티커를 찾아 실제로 산 비중이에요. 옵션과 못 찾은 종목은 빠지고, 수수료·환율은 계산에 넣지 않았어요.</p>`;
  F3.btD = { days: b.curve.map((x) => x[0]), series: [{ s: "f", label: "따라 하기", color: "#e8590c", vals: b.curve.map((x) => x[1]) }, { s: "spy", label: "S&P500", color: "#868e96", vals: b.curve.map((x) => x[2]) }] };
  requestAnimationFrame(() => paintChart($("fqCv"), $("fqTip"), F3.btD, null, { pct: true, cross: true }));
}
document.addEventListener("pointermove", (e) => { if (e.target.id === "fqCv") paintChart(e.target, $("fqTip"), F3.btD, e.clientX - e.target.getBoundingClientRect().left, { pct: true, cross: true }); });
document.addEventListener("pointerout", (e) => { if (e.target.id === "fqCv") paintChart(e.target, $("fqTip"), F3.btD, null, { pct: true, cross: true }); });
document.addEventListener("click", (e) => {
  const v = e.target.closest("[data-fqv]"); if (v) { F3.v = v.dataset.fqv; ls.set("stk-f13v", F3.v); return renderF13(); }
  const r = e.target.closest("[data-fqr]"); if (r) { F3.r = r.dataset.fqr; ls.set("stk-f13r", F3.r); return renderFqRank(); }
  const f = e.target.closest("[data-fqf]"); if (f) { e.preventDefault(); return openFqFund(f.dataset.fqf); }
  const s = e.target.closest("[data-fqs]"); if (s) return fqStockSearch(s.dataset.fqs);
  if (e.target.id === "fqBtGo") return runFqBt();
  if (e.target.id === "fqFMore") { F3.fN += 100; renderFqFund(); }
});

// ── 거래이력 탭 (키움 위탁종합거래내역 kt00015). 공개/비공개는 내 계좌와 같은 비밀번호·같은 상태
$("hvPriv").onclick = () => { setPv(false); $("hvForm").hidden = true; };
$("hvPub").onclick = () => { if (PUB) return; $("hvForm").hidden = false; $("hvMsg").textContent = ""; $("hvPin").value = ""; $("hvPin").focus(); };
$("hvForm").onsubmit = async (e) => { e.preventDefault();
  try { await api("", { op: "acctpin", pin: $("hvPin").value }); $("hvPin").value = ""; setPv(true); }
  catch (err) { $("hvMsg").textContent = err?.message === "wrong" ? "비밀번호가 달라요." : err?.message === "short" ? "4자 이상으로 넣어 주세요. 처음이면 내 계좌 탭에서 비밀번호를 먼저 정해 주세요." : "확인하지 못했어요."; } };
var HS = { meta: null, rows: [], mk: ls.get("stk-hmk", "all"), y: "all", k: "전체", q: "", n: 300 };
async function loadHist() {
  if (!PUB) { $("hsRows").innerHTML = $("hsStk").innerHTML = $("hsSum").innerHTML = $("hsYears").innerHTML = $("hsKinds").innerHTML = ""; return; }
  if (FX === 1400) api("op=quote&s=").then((j) => { if (j.fx) { FX = j.fx; renderHist(); } }).catch(() => {});
  try { const j = await api("op=hist"); HS.meta = j.meta; const ys = j.meta.years || []; const all = await Promise.all(ys.map((y) => api("op=hist&y=" + y).then((r) => r.rows).catch(() => []))); HS.rows = all.flat(); } catch { $("hsMsg").textContent = "못 불러왔어요."; return; }
  if (!HS.rows.length && !$("hsMsg").textContent) $("hsMsg").textContent = "아직 받은 이력이 없어요. '키움에서 모든 이력 받기'를 눌러 주세요.";
  renderHist();
}
function renderHist() {
  if (!PUB) return;
  const ovs = (r) => (r.cur && r.cur !== "KRW") || (r.code && !/^\d{6}$/.test(r.code)), isUs = HS.mk === "us", isAll = HS.mk === "all";
  const mrows = isAll ? HS.rows : HS.rows.filter((r) => ovs(r) === isUs), nUs = HS.rows.filter(ovs).length;
  $("hsMkt").innerHTML = `<button type="button" class="pill" data-hsm="all" aria-pressed="${isAll}">전체 <span class="note">${HS.rows.length}</span></button><button type="button" class="pill" data-hsm="kr" aria-pressed="${HS.mk === "kr"}">🇰🇷 한국 <span class="note">${HS.rows.length - nUs}</span></button><button type="button" class="pill" data-hsm="us" aria-pressed="${isUs}">🇺🇸 미국·해외 <span class="note">${nUs}</span></button>${isAll && nUs ? `<span class="note" style="margin:0">해외는 지금 환율 ${fmt(FX, 1)}원으로 바꿔 더해요</span>` : ""}`;
  $("hsUs").hidden = !isUs;
  const money = (v) => (isUs ? "$" + fmt(v, 2) : won(v) + "원"), cv = (r, v) => (isAll && r.cur && r.cur !== "KRW" ? v * FX : v);
  const years = [...new Set(mrows.map((r) => r.d.slice(0, 4)))].sort().reverse(), kinds = ["전체", "매수", "매도", "입출금", "배당", "이자", "기타"];
  $("hsYears").innerHTML = ["all", ...years].map((y) => `<button type="button" class="pill" data-hsy="${y}" aria-pressed="${HS.y === y}">${y === "all" ? "전체 기간" : y + "년"}</button>`).join("");
  const inY = mrows.filter((r) => HS.y === "all" || r.d.startsWith(HS.y));
  $("hsKinds").innerHTML = kinds.map((k) => { const n = k === "전체" ? inY.length : inY.filter((r) => r.k === k).length; return n || k === "전체" ? `<button type="button" class="pill" data-hsk="${k}" aria-pressed="${HS.k === k}">${k} <span class="note">${n}</span></button>` : ""; }).join("");
  const q = HS.q.trim().toLowerCase(), rows = inY.filter((r) => (HS.k === "전체" || r.k === HS.k) && (!q || `${r.name} ${r.code} ${r.t}`.toLowerCase().includes(q))).slice().reverse();
  const sum = (k, f = "amt") => inY.filter((r) => r.k === k).reduce((t, r) => t + cv(r, +r[f] || 0), 0), fees = inY.reduce((t, r) => t + cv(r, (+r.fee || 0) + (+r.tax || 0)), 0);
  const days = inY.length ? `${inY[0].d} ~ ${inY.at(-1).d}` : "";
  $("hsSum").innerHTML = [["거래 건수", fmt(inY.length, 0) + "건", days], ["매수 금액", money(sum("매수")), fmt(inY.filter((r) => r.k === "매수").length, 0) + "건"], ["매도 금액", money(sum("매도")), fmt(inY.filter((r) => r.k === "매도").length, 0) + "건"], ["수수료·세금", money(fees), ""], ["배당", money(sum("배당")), ""]]
    .map(([k, v, c]) => `<div class="card" style="flex:1 1 150px"><div class="k">${k}</div><div class="v" style="font-size:18px">${v}</div><div class="c note">${c}</div></div>`).join("");
  const by = new Map(); inY.forEach((r) => { if (r.k !== "매수" && r.k !== "매도" || !(r.name || r.code)) return; const o = by.get(r.name || r.code) || { n: r.name || r.code, b: 0, ba: 0, s: 0, sa: 0, f: 0 }; if (r.k === "매수") { o.b++; o.ba += cv(r, +r.amt || 0); } else { o.s++; o.sa += cv(r, +r.amt || 0); } o.f += cv(r, (+r.fee || 0) + (+r.tax || 0)); by.set(o.n, o); });
  $("hsStk").innerHTML = [...by.values()].sort((a, b) => b.ba + b.sa - a.ba - a.sa).map((o) => `<tr><td><b>${esc(o.n)}</b></td><td class="r">${o.b}</td><td class="r">${money(o.ba)}</td><td class="r">${o.s}</td><td class="r">${money(o.sa)}</td><td class="r ${ud(o.sa - o.ba)}">${o.s ? money(o.sa - o.ba) : "-"}</td><td class="r">${money(o.f)}</td></tr>`).join("") || `<tr><td colspan="7" class="note">매매 기록이 없어요.</td></tr>`;
  const kc = { 매수: "up", 매도: "down" };
  HS.view = rows; $("hsRows").innerHTML = rows.slice(0, HS.n).map((r, ix) => `<tr data-hsraw="${ix}" style="cursor:pointer"><td class="num">${r.d}</td><td><span class="${kc[r.k] || ""}">${esc(r.t || r.k)}</span></td><td>${esc(r.name || "")}${r.code ? `<br><span class="note num">${esc(r.code)}</span>` : ""}</td><td class="r">${r.qty ? fmt(r.qty, 0) : ""}</td><td class="r">${r.price ? fmt(r.price, r.cur !== "KRW" ? 2 : 0) : ""}</td><td class="r">${r.amt ? (r.cur !== "KRW" ? "$" : "") + fmt(r.amt, r.cur !== "KRW" ? 2 : 0) : ""}</td><td class="r">${r.fee || r.tax ? fmt((+r.fee || 0) + (+r.tax || 0), r.cur !== "KRW" ? 2 : 0) : ""}</td><td class="r">${r.cash ? fmt(r.cash, 0) : ""}</td></tr>`).join("") || `<tr><td colspan="8" class="note">없어요.</td></tr>`;
  $("hsMore").innerHTML = rows.length > HS.n ? `${fmt(rows.length, 0)}건 중 ${fmt(HS.n, 0)}건을 보여요. <button type="button" class="btn g s" id="hsMoreB">더 보기</button>` : "";
}
document.addEventListener("click", (e) => {
  const y = e.target.closest("[data-hsy]"); if (y) { HS.y = y.dataset.hsy; HS.n = 300; return renderHist(); }
  const mk = e.target.closest("[data-hsm]"); if (mk) { HS.mk = mk.dataset.hsm; ls.set("stk-hmk", HS.mk); HS.y = "all"; HS.k = "전체"; HS.n = 300; return renderHist(); }
  const k = e.target.closest("[data-hsk]"); if (k) { HS.k = k.dataset.hsk; HS.n = 300; return renderHist(); }
  if (e.target.id === "hsMoreB") { HS.n += 500; renderHist(); }
  const rw = e.target.closest("[data-hsraw]"); if (rw) { const nx = rw.nextElementSibling; if (nx?.classList.contains("hsraw")) return nx.remove(); const r = HS.view[+rw.dataset.hsraw]; rw.insertAdjacentHTML("afterend", `<tr class="hsraw"><td colspan="8" class="note num" style="white-space:normal;word-break:break-all">키움 원본: ${esc(Object.entries(r.raw || {}).map(([k, v]) => `${k}=${v}`).join(" · ") || "없음")}</td></tr>`); }
});
$("hsQ").oninput = (e) => { HS.q = e.target.value; HS.n = 300; renderHist(); };
const dstr = (d) => new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10);
async function histPull(all) {
  const m = $("hsMsg"), bA = $("hsAll"), bN = $("hsNew"); bA.disabled = bN.disabled = true;
  // 오늘부터 3달씩 거꾸로. 기록이 나온 뒤 연속 8구간(2년) 비면, 처음부터 없으면 연속 12구간(3년) 비면 멈춤. 최대 25년
  let end = new Date(), total = 0, added = 0, empty = 0, seen = false, steps = all ? 100 : 1, err = "", cuts = 0;
  // 한 구간이 너무 많아 끝까지 못 받으면(cut) 그 구간을 10일씩 다시 받아요
  const pull = async (from, to) => { const j = await api("", { op: "histsync", from, to }); total += j.got; added += j.added; return j; };
  for (let i = 0; i < steps; i++) {
    const start = new Date(end.getTime() - (all ? 91 : 31) * 864e5), from = dstr(start), to = dstr(end);
    m.textContent = `${from} ~ ${to} 받는 중… (지금까지 ${fmt(total, 0)}건)`;
    try { const j = await pull(from, to);
      if (j.cut) for (let e2 = new Date(end); e2 >= start; e2 = new Date(e2.getTime() - 10 * 864e5)) { const s2 = new Date(Math.max(start.getTime(), e2.getTime() - 9 * 864e5)); m.textContent = `${dstr(s2)} ~ ${dstr(e2)} 나눠 받는 중… (지금까지 ${fmt(total, 0)}건)`; const k = await pull(dstr(s2), dstr(e2)); if (k.cut) cuts++; }
      if (j.got) { seen = true; empty = 0; } else empty++; }
    catch (er) { err = er?.message === "kw_env" ? "키움 키나 프록시가 설정돼 있지 않아요." : `키움 오류: ${er?.msg || er?.message}`; break; }
    if (all && (seen ? empty >= 8 : empty >= 12)) break;
    end = new Date(start.getTime() - 864e5);
  }
  m.textContent = err ? `${err} (그 전까지 ${fmt(total, 0)}건 받았어요)` : `다 받았어요. ${fmt(total, 0)}건 중 새로 ${fmt(added, 0)}건을 넣었어요.${cuts ? ` 거래가 아주 많은 ${cuts}구간은 일부가 빠졌을 수 있어요.` : ""}`;
  bA.disabled = bN.disabled = false; await loadHist();
}
$("hsAll").onclick = () => histPull(true);
$("hsNew").onclick = () => histPull(false);

// 미국 보유 역산 → 내 계좌
let HU = null;
function renderHu() {
  if (!HU) return; const r = (o) => `<tr><td><b>${esc(o.name || o.code)}</b><br><span class="note num">${esc(o.code || "")}</span></td><td class="num">${o.sym ? esc(o.sym) : `<span class="down">못 찾음</span>`}</td><td class="r">${fmt(o.qty, o.qty % 1 ? 4 : 0)}</td><td class="r">${o.qty > 0 ? "$" + fmt(o.avg, 2) : "-"}</td><td class="r">${o.buys}/${o.sells}</td><td class="num">${o.lastBuy || "-"}</td><td class="num">${o.lastSell || "-"}</td></tr>`;
  const head = `<thead><tr><th>종목</th><th>야후 코드</th><th class="r">남은 수량</th><th class="r">평단</th><th class="r">매수/매도</th><th>마지막 매수</th><th>마지막 매도</th></tr></thead>`;
  $("huBox").innerHTML = `<div class="tw" style="margin-top:8px"><table>${head}<tbody>${HU.hold.map(r).join("") || `<tr><td colspan="7" class="note">지금 남아 있는 해외 종목이 없어요.</td></tr>`}</tbody></table></div>`
    + (HU.done?.length ? `<details style="margin-top:6px"><summary class="note">다 판 종목 ${HU.done.length}개</summary><div class="tw"><table>${head}<tbody>${HU.done.map(r).join("")}</tbody></table></div></details>` : "")
    + `<p class="note" style="margin:6px 0 0">평단은 매수할 때마다 이동평균으로, 매도는 평단을 그대로 둔 채 수량만 빼요. 액면분할·주식 이전처럼 이력에 매수·매도로 안 남는 건 빠질 수 있으니 영웅문 글로벌 잔고와 한 번 비교해 주세요. '내 계좌에 넣기'를 하면 그 뒤로 매일 아침 이력이 들어올 때마다 자동으로 다시 계산해요.</p>`;
  $("huApply").hidden = !HU.hold.some((o) => o.sym);
}
$("huCalc").onclick = async () => { const b = $("huCalc"); b.disabled = true; b.textContent = "계산 중…"; try { HU = await api("op=histhold"); renderHu(); } catch { $("huBox").innerHTML = `<p class="msg no">계산하지 못했어요.</p>`; } b.disabled = false; b.textContent = "다시 계산"; };
$("huApply").onclick = async () => { const b = $("huApply"); b.disabled = true; try { const j = await api("", { op: "histhold" }); HU = j; ACCT = { cash: 0, cashUsd: 0, ...j.acct }; renderHu(); $("huBox").insertAdjacentHTML("afterbegin", `<p class="msg">내 계좌에 해외 ${j.applied}종목을 넣었어요.</p>`); } catch { $("huBox").insertAdjacentHTML("afterbegin", `<p class="msg no">넣지 못했어요.</p>`); } b.disabled = false; };

// 일별 DB: 날짜 × 항목 엑셀 표
let DB = null, DBFILL = false;
const DBC = [["us", "미국 증시"], ["kr", "한국 증시"], ["macro", "금리·환율·유가"], ["semi", "반도체·AI"], ["news", "뉴스 많았던 얘기"], ["policy", "연준·정책·관세"], ["talk", "유명인 발언"], ["yt", "유튜버"], ["crowd", "개미 분위기"], ["masters", "대가·포폴"]];
const kday = (ms) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
async function loadDb() {
  try { DB = await api("op=db"); renderDb(); } catch { $("dbMsg").textContent = "못 불러왔어요."; return; }
  const have = new Set((DB.list || []).filter((r) => r.cells).map((r) => r.day)), miss = [1, 2, 3, 4, 5, 6, 7].map((i) => kday(Date.now() - i * 864e5)).filter((d) => !have.has(d));
  if (miss.length && !DBFILL) { DBFILL = true; $("dbMsg").textContent = `지난 7일 중 ${miss.length}일치를 만드는 중이에요… (1~2분)`; try { await api("", { op: "dbfill", n: 7 }); DB = await api("op=db"); $("dbMsg").textContent = ""; renderDb(); } catch (e) { $("dbMsg").textContent = "일부를 못 만들었어요. 다시 열면 이어서 만들어요."; DBFILL = false; } }
}
function renderDb() {
  const L = DB?.list || [], today = kday(Date.now());
  $("dbMake").textContent = L.some((r) => r.day === today && r.cells) ? "오늘 것 다시 만들기" : "오늘 것 지금 만들기";
  const G = { 좋음: "gd", 나쁨: "bd", 중립: "nt" };
  const cell = (c) => (c?.t ? `<td class="${G[c.g] || ""}">${c.g === "좋음" ? "▲ " : c.g === "나쁨" ? "▼ " : ""}${esc(c.t)}</td>` : `<td class="em">-</td>`);
  const rows = L.map((r) => `<tr><th class="num">${r.day.slice(5).replace("-", ".")} <small>${"일월화수목금토"[new Date(r.day + "T00:00:00Z").getUTCDay()]}</small>${r.day === today ? "<small> (진행 중)</small>" : ""}<button type="button" class="redo" data-dbre="${esc(r.day)}" title="이 날 다시 만들기">↻</button></th>
    <td class="one">${r.mood ? `<span class="mood ${esc(r.mood)}">${esc(r.mood)}</span>` : ""}${esc(r.line || "")}</td>${r.cells ? DBC.map(([k]) => cell(r.cells[k])).join("") : `<td colspan="${DBC.length}" class="em">예전 형식이에요. ↻를 누르면 표로 다시 만들어요.</td>`}
    <td class="kw2">${(r.keys || []).map((k) => `#${esc(k)}`).join(" ")}${(r.hot || []).length ? `<br><b>${(r.hot || []).map(esc).join(", ")}</b>` : ""}</td></tr>`).join("");
  $("dbList").innerHTML = L.length ? `<div class="dbt"><table><thead><tr><th>날짜</th><th>한 줄</th>${DBC.map(([, n]) => `<th>${n}</th>`).join("")}<th>키워드 · 많이 나온 종목</th></tr></thead><tbody>${rows}</tbody></table></div><p class="note">▲ 좋음(빨강) · ▼ 나쁨(파랑) · 미국 칸은 그 날짜 미국장 기준이에요.</p>` : `<p class="note">아직 기록이 없어요.</p>`;
}
async function makeDb(d, btn) { btn.disabled = true; const o = btn.textContent; btn.textContent = "…"; $("dbMsg").textContent = "제로(구독 Claude)에게 맡겼어요… (최대 1시간)"; try { await api("", { op: "dbmake", d }); DB = await api("op=db"); $("dbMsg").textContent = ""; } catch (e) { $("dbMsg").textContent = "못 만들었어요: " + (e?.message || ""); } btn.disabled = false; btn.textContent = o; renderDb(); }
$("dbMake").onclick = (e) => makeDb("", e.currentTarget);
document.addEventListener("click", (e) => { const b = e.target.closest("[data-dbre]"); if (b) makeDb(b.dataset.dbre, b); });

// ── 공부: 질문·백테스트 기록
let ST = null, stOpen = ls.get("stk-stopen", "");
const EXQ = ["코스피가 200일선 위에 있을 때만 들고 있었다면 10년 동안 어땠을까?", "삼성전자를 RSI 30 아래에서 사고 70 위에서 팔았다면?", "QQQ 매달 적립식 vs 한 번에 사서 보유, 2015년부터 비교", "VIX가 40 넘었을 때 S&P500을 샀다면 1년 뒤 수익은?", "금리 인하가 시작되면 보통 어떤 업종이 올라?"];
function mdh(t) { // 아주 간단한 마크다운 → HTML (제목·굵게·목록·표·줄바꿈)
  const L = esc(t || "").split("\n"), out = []; let ul = false, tb = false;
  const inl = (x) => x.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`([^`]+)`/g, "<code>$1</code>");
  L.forEach((l) => { const m = l.match(/^(#{1,4})\s+(.*)/), li = l.match(/^\s*(?:[-*]|\d+\.)\s+(.*)/), row = /^\s*\|.*\|\s*$/.test(l);
    if (!li && ul) { out.push("</ul>"); ul = false; } if (!row && tb) { out.push("</table></div>"); tb = false; }
    if (m) out.push(`<h4>${inl(m[2])}</h4>`); else if (li) { if (!ul) { out.push("<ul>"); ul = true; } out.push(`<li>${inl(li[1])}</li>`); }
    else if (row) { if (/^\s*\|[\s:|-]+\|\s*$/.test(l)) return; if (!tb) { out.push('<div class="tw"><table>'); tb = true; } out.push("<tr>" + l.trim().slice(1, -1).split("|").map((c) => `<td>${inl(c.trim())}</td>`).join("") + "</tr>"); }
    else if (l.trim()) out.push(`<p style="margin:4px 0">${inl(l)}</p>`); });
  if (ul) out.push("</ul>"); if (tb) out.push("</table></div>"); return out.join("");
}
// ── 공부 사전: 카테고리 (매크로부터) · 연결 지도 · 흐름 예시 · 항목 카드 → 자세히 (차트·이게 오르면·같이 볼 것)
let dtCat = ls.get("stk-dtcat", "macro"), dtSel = ls.get("stk-dtsel", ""), dtQ = "";
const DT_CATS = [["macro", "🌍 매크로"], ["term", "📘 용어 (준비 중)"], ["guru", "🧓 대가 (준비 중)"], ["ask", "💬 질문 기록"]];
const dtE = (id) => (window.DICT || []).find((x) => x.id === id), dtN = (id) => dtE(id)?.n || (window.DICT_T || {})[id] || id;
const dtArC = (a) => (a === "↑" ? css("--up") : css("--down"));
function dtRender() {
  $("dtCat").innerHTML = DT_CATS.map(([k, n]) => `<button type="button" class="pill" data-dtc="${k}" aria-pressed="${k === dtCat}">${n}</button>`).join("");
  $("stAsk").hidden = dtCat !== "ask"; const B = $("dtBody");
  if (dtCat === "ask") { B.innerHTML = `<p class="note">궁금한 걸 묻거나 전략을 쓰면 과거 시세로 백테스트해 줘요.</p>`; return; }
  if (dtCat !== "macro") { B.innerHTML = `<p class="note">아직 준비 중이에요. 주식 프로그램 스레드에 '${dtCat === "term" ? "용어" : "대가"} 사전 만들어줘'라고 하면 채워요.</p>`; return; }
  const D = window.DICT || [];
  B.innerHTML = `<div class="bw-t">🌍 매크로 연결 지도 <span class="note">항목을 누르면 '이게 오르면' 화살표가 켜지고 아래에 자세히 나와요 · <span style="color:${css("--up")}">빨강 = 오름</span> · <span style="color:${css("--down")}">파랑 = 내림</span></span></div>${dtMap()}
    <div class="bw-t" style="margin-top:12px">🔗 하나가 움직이면 줄줄이</div><div class="dt-chains">${(window.DICT_CHAINS || []).map((c) => `<div class="dt-ch"><b>${esc(c.t)}</b>${c.s.map(([id, a], k) => `${k ? `<span class="a">→</span>` : ""}<span class="dt-chip${dtE(id) ? "" : " t"}" ${dtE(id) ? `data-dts="${id}"` : ""}>${esc(dtN(id))} <b style="color:${dtArC(a)}">${a}</b></span>`).join("")}</div>`).join("")}</div>
    <div id="dtDet"></div>
    <div class="row" style="gap:6px;margin-top:12px"><input id="dtQ" placeholder="찾기 (예: 금리, 달러)" value="${esc(dtQ)}" style="flex:0 1 240px"><span class="note">${D.length}개</span></div>
    <div class="dt-grid" id="dtGrid"></div>`;
  dtGrid(); dtOpen(dtSel && dtE(dtSel) ? dtSel : "", true);
}
function dtGrid() { const q = dtQ.trim(), D = (window.DICT || []).filter((x) => !q || (x.n + x.en + x.g + x.one + x.read).toLowerCase().includes(q.toLowerCase())); const G = [...new Set(D.map((x) => x.g))];
  $("dtGrid").innerHTML = G.map((g) => D.filter((x) => x.g === g).map((x) => `<button type="button" class="dt-c" data-dts="${x.id}" aria-pressed="${x.id === dtSel}"><span class="g">${esc(g)} · ${esc(x.en)}</span><b>${esc(x.n)}</b><p>${esc(x.one)}</p></button>`).join("")).join("") || `<p class="note">없어요. 스레드에 물어보면 추가할게요.</p>`; }
function dtMap() {
  const P = window.DICT_POS || {}, D = window.DICT || [], W = 1040, H = 580, nodes = new Set(D.map((x) => x.id)); D.forEach((x) => x.up.forEach(([t]) => nodes.add(t)));
  const wOf = (id) => Math.max(70, dtN(id).replace(/\s*\(.*\)/, "").length * 13 + 22), lab = (id) => dtN(id).replace(/\s*\(.*\)/, "");
  const edges = D.flatMap((x) => x.up.filter(([t]) => P[t] && P[x.id]).map(([t, a, why]) => ({ f: x.id, t, a, why })));
  const ep = (e, k) => { const [x1, y1] = P[e.f], [x2, y2] = P[e.t], mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - 30 - (k % 3) * 8; return { d: `M${x1 + 20},${y1} Q${mx},${my} ${x2 + 20},${y2}`, lx: mx + 20, ly: my + 10 }; };
  return `<svg class="dt-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="매크로 연결 지도"><defs><marker id="dtAu" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" style="fill:${css("--up")};stroke:none;opacity:1"/></marker><marker id="dtAd" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" style="fill:${css("--down")};stroke:none;opacity:1"/></marker></defs>
    ${edges.map((e, k) => { const g = ep(e, k); return `<path d="${g.d}" data-ef="${e.f}" data-et="${e.t}" stroke="${dtArC(e.a)}" marker-end="url(#${e.a === "↑" ? "dtAu" : "dtAd"})"><title>${esc(dtN(e.f))} ↑ → ${esc(dtN(e.t))} ${e.a} : ${esc(e.why)}</title></path>`; }).join("")}
    ${[...nodes].filter((id) => P[id]).map((id) => { const [x, y] = P[id], w = wOf(id), e = !!dtE(id); return `<g class="nd ${e ? "e" : "t"}" data-nd="${id}" ${e ? `data-dts="${id}"` : ""} transform="translate(${x + 20 - w / 2},${y - 15})"><rect width="${w}" height="30" rx="15"/><text x="${w / 2}" y="15.5">${esc(lab(id))}</text></g>`; }).join("")}</svg>`;
}
async function dtOpen(id, quiet) {
  dtSel = id; ls.set("stk-dtsel", id);
  document.querySelectorAll(".dt-c").forEach((b) => b.setAttribute("aria-pressed", b.dataset.dts === id));
  document.querySelectorAll(".dt-map path").forEach((p) => p.classList.toggle("hl", !!id && (p.dataset.ef === id)));
  document.querySelectorAll(".dt-map .nd").forEach((n) => n.classList.toggle("on", n.dataset.nd === id || (!!id && !!dtE(id)?.up.some(([t]) => t === n.dataset.nd))));
  const box = $("dtDet"), x = dtE(id); if (!box) return; if (!x) { box.innerHTML = ""; return; }
  const chip = (t) => `<span class="dt-chip${dtE(t) ? "" : " t"}" ${dtE(t) ? `data-dts="${t}"` : ""}>${esc(dtN(t))}</span>`;
  box.innerHTML = `<div class="dt-d"><span class="note">${esc(x.g)} · ${esc(x.en)}</span><h3>${esc(x.n)}</h3><div class="one">${esc(x.one)}</div><div class="now" id="dtNow"></div>
    <div id="dtCh">${x.f || x.s ? `<p class="note">차트 불러오는 중…</p>` : ""}</div>
    <div class="bw-t" style="margin-top:10px">📈 이게 오르면</div><div class="dt-up">${x.up.map(([t, a, why]) => `<div>${chip(t)}<span class="ar" style="color:${dtArC(a)}">${a}</span><span>${esc(why)}</span></div>`).join("")}</div>
    <div class="dt-read">${esc(x.read)}</div>
    <div class="row" style="gap:4px;margin-top:6px"><span class="note" style="margin:0">움직이게 하는 것</span>${(x.from || []).map(chip).join("")}<span class="note" style="margin:0 0 0 10px">같이 볼 것</span>${(x.rel || []).map(chip).join("")}</div></div>`;
  if (!quiet) box.scrollIntoView({ behavior: "smooth", block: "nearest" });
  if (!x.f && !x.s) return;
  try {
    const y5 = new Date(Date.now() - (x.yoy ? 6 : 5) * 365 * 864e5).toISOString().slice(0, 10);
    const g = x.f ? await api(`op=fred&id=${x.f}&from=${y5}${x.yoy ? "&yoy=1" : ""}`) : await api(`op=chart&s=${encodeURIComponent(x.s)}&r=5y&i=1d`);
    if (dtSel !== id) return; const rows = (g.rows || []).filter((r) => r.c != null && isFinite(r.c)); if (!rows.length) throw 0;
    const L = rows.at(-1), y1 = rows.find((r) => r.d >= new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10)), unit = x.u === "$B" ? "" : x.u, fv = (v) => (x.u === "$B" ? "$" + fmt(v / 1000, 2) + "T" : x.u === "$M" ? "$" + fmt(v / 1e6, 2) + "T" : fmt(v, v >= 1000 ? 0 : 2) + (unit === "%" || unit === "%p" ? unit : unit === "원" ? "원" : ""));
    const lv = x.u === "%" || x.u === "%p" || x.id === "vix", d1 = y1 ? (lv ? L.c - y1.c : (L.c / y1.c - 1) * 100) : null;
    $("dtNow").innerHTML = `지금 <b style="font-size:20px">${fv(L.c)}</b> <span class="note">${esc(L.d)}</span>${d1 != null ? ` · 1년 전 ${fv(y1.c)} → <b class="${ud(d1)}">${lv ? (d1 > 0 ? "+" : "") + fmt(d1, 2) + (x.id === "vix" ? "p" : "%p") : pct(d1)}</b>` : ""}`;
    const el = $("dtCh"); el.innerHTML = ""; const h = bwChart(el, [{ name: x.n, data: rows.map((r) => ({ time: r.d, value: Math.round(r.c * 100) / 100 })) }], false);
    (x.lines || []).forEach(([v, t]) => h?.srs[0].createPriceLine({ price: v, color: "#f2b632", lineWidth: 2, lineStyle: 2, axisLabelVisible: true, title: t }));
  } catch { const el = $("dtCh"); if (el && dtSel === id) el.innerHTML = `<p class="note">차트 자료를 못 받았어요.</p>`; }
}
document.addEventListener("click", (e) => { const c = e.target.closest("[data-dtc]"); if (c) { dtCat = c.dataset.dtc; ls.set("stk-dtcat", dtCat); dtRender(); if (dtCat === "ask") loadStudyAsk(); return; } const b = e.target.closest("[data-dts]"); if (b && $("study").contains(b)) dtOpen(b.dataset.dts === dtSel && b.closest(".dt-map") ? "" : b.dataset.dts); });
document.addEventListener("input", (e) => { if (e.target.id === "dtQ") { dtQ = e.target.value; dtGrid(); } });
function loadStudy() { setTimeout(() => { dtRender(); if (dtCat === "ask") loadStudyAsk(); }); }
async function loadStudyAsk() {
  $("stEx").innerHTML = EXQ.map((q) => `<button type="button" class="pill" data-stex="${esc(q)}">${esc(q.length > 26 ? q.slice(0, 26) + "…" : q)}</button>`).join("");
  try { ST = await api("op=study"); renderStudy(); } catch { $("stList").innerHTML = `<p class="msg no">기록을 못 불러왔어요.</p>`; }
}
function renderStudy() {
  const q = $("stQ").value.trim(), L = (ST?.list || []).filter((r) => !q || (r.q + r.title + (r.answer || "")).includes(q));
  $("stCnt").textContent = `기록 ${ST?.list?.length || 0}개`;
  $("stList").innerHTML = L.map((r) => { const b = r.bt, d = new Date(r.at);
    return `<details class="stc" data-stid="${esc(r.id)}"${r.id === stOpen ? " open" : ""}><summary><span class="k ${r.kind}">${r.kind === "bt" ? "백테스트" : "질문"}</span><span class="t">${esc(r.title)}</span><span class="note">${d.toLocaleDateString("ko-KR")} ${d.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}</span>${b ? `<span class="num ${b.me.ret > (b.bm?.ret ?? 0) ? "up" : "down"}">${b.me.ret > 0 ? "+" : ""}${b.me.ret}% <span class="note">vs ${esc(b.bench)} ${b.bm?.ret}%</span></span>` : ""}</summary>
      <div class="qq">${esc(r.q)}</div>
      ${r.plain ? `<p class="note" style="margin:6px 0">이렇게 해석해서 계산했어요: ${esc(r.plain)}</p>` : ""}
      ${b ? `<div class="st"><div>총수익<b class="${b.me.ret >= 0 ? "up" : "down"}">${b.me.ret}%</b></div><div>연평균<b>${b.me.cagr}%</b></div><div>최대 낙폭<b class="down">${b.me.mdd}%</b></div><div>거래<b>${b.nTrades}번</b></div><div>비교 ${esc(b.bench)}<b>${b.bm?.ret}%</b><span class="note">연 ${b.bm?.cagr}% · 낙폭 ${b.bm?.mdd}%</span></div><div>기간<b style="font-size:13px">${b.start} ~ ${b.end}</b></div></div>
        <div style="position:relative"><canvas class="stcv" data-stcv="${esc(r.id)}" style="width:100%;height:260px;display:block"></canvas><div class="tip" data-sttip="${esc(r.id)}" hidden></div></div>` : ""}
      ${r.msgs.slice(1).map((m, i) => (m.role === "user" ? `<div class="qq">${esc(m.content)}</div>` : `<div class="md">${mdh(m.content)}</div>`)).join("")}
      ${b?.trades?.length ? `<details style="margin-top:8px"><summary class="note">최근 매매 ${b.trades.length}개 보기</summary><div class="tw"><table><tbody>${b.trades.map((t) => `<tr><td class="num">${t.d}</td><td>${esc(t.s)}</td><td><span class="chip ${t.side}">${t.side}</span></td><td class="num r">${t.p ?? ""}</td><td class="num r ${t.pl > 0 ? "up" : t.pl < 0 ? "down" : ""}">${t.pl != null ? t.pl + "%" : ""}</td><td class="note">${esc(t.why)}</td></tr>`).join("")}</tbody></table></div></details>` : ""}
      <form class="row stf" data-stf="${esc(r.id)}" style="gap:6px;margin-top:10px"><input placeholder="이어서 물어보기 (예: 손절 -10%를 넣으면?)" style="flex:1 1 240px"><button class="btn s">보내기</button><button type="button" class="btn g s" data-stdel="${esc(r.id)}">기록 지우기</button></form></details>`; }).join("") || `<p class="note">아직 기록이 없어요. 위에 물어보세요.</p>`;
  requestAnimationFrame(() => document.querySelectorAll("details.stc[open] canvas.stcv").forEach(drawSt));
}
function drawSt(cv) { const r = ST.list.find((x) => x.id === cv.dataset.stcv), b = r?.bt; if (!b) return; const D = { days: b.curve.map((x) => x[0]), series: [{ s: "me", label: "이 전략", vals: b.curve.map((x) => (x[1] / 1e8 - 1) * 100), color: css("--amber") || "#f2b632", w: 2.4 }, { s: "bm", label: b.bench + " 그냥 보유", vals: b.bcurve.map((x) => (x[1] == null ? null : (x[1] / 1e8 - 1) * 100)), color: css("--muted"), w: 1.4 }] }; paintChart(cv, document.querySelector(`[data-sttip="${CSS.escape(r.id)}"]`), D, null, { pct: true }); }
document.addEventListener("toggle", (e) => { const d = e.target; if (!d.matches?.("details.stc")) return; if (d.open) { stOpen = d.dataset.stid; ls.set("stk-stopen", stOpen); const cv = d.querySelector("canvas.stcv"); if (cv) requestAnimationFrame(() => drawSt(cv)); } }, true);
document.addEventListener("click", async (e) => {
  const ex = e.target.closest("[data-stex]"); if (ex) { $("stIn").value = ex.dataset.stex; $("stIn").focus(); return; }
  const del = e.target.closest("[data-stdel]"); if (del) { if (del.dataset.sure !== "1") { del.dataset.sure = "1"; del.textContent = "정말 지울까요?"; return; } ST = await api("", { op: "study", del: del.dataset.stdel }); renderStudy(); }
});
$("stQ").oninput = () => renderStudy();
$("stForm").onsubmit = async (e) => { e.preventDefault(); const t = $("stIn").value.trim(); if (!t) return; $("stGo").disabled = true; $("stMsg").textContent = "제로(구독 Claude)에게 맡겼어요… 최대 1시간 걸려요";
  try { const r = await api("", { op: "study", text: t }); ST.list.unshift(r); stOpen = r.id; $("stIn").value = ""; $("stMsg").textContent = ""; renderStudy(); } catch (err) { $("stMsg").textContent = "못 했어요: " + (err?.message || ""); } $("stGo").disabled = false; };
document.addEventListener("submit", async (e) => { const f = e.target.closest("[data-stf]"); if (!f) return; e.preventDefault(); const inp = f.querySelector("input"), t = inp.value.trim(); if (!t) return; const btn = f.querySelector("button"); btn.disabled = true; btn.textContent = "생각 중…";
  try { const r = await api("", { op: "study", id: f.dataset.stf, text: t }); const i = ST.list.findIndex((x) => x.id === r.id); if (i >= 0) ST.list[i] = r; stOpen = r.id; renderStudy(); } catch (err) { btn.disabled = false; btn.textContent = "다시"; } });

// 제로가 만들거나 고치는 중일 때 보여 주는 띠 (접수 시각 · 매시 47분 처리 · 예약 작업이 접수함을 본 시각)
const hm = (t) => new Date(t).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
function zeroWait(what, at, seen) {
  const now = Date.now();
  const warn = !seen ? "아직 한 번도 처리한 적 없어요." : `마지막 처리 ${new Date(seen).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}`;
  return `<div class="zw"><b>🕒 제로(구독 Claude)가 ${what} 중이에요</b><span>${at ? hm(at) + " 접수 · " : ""}주식 프로그램 스레드에 '처리해줘'라고 하면 바로 만들어요 (안 하면 다음 날 아침 7:47) · 창을 닫아도 끝나면 저장돼요</span><span class="note" style="margin:0">${warn}</span></div>`;
}

// ── 월례회: 한 달 발표 자료
const MON = { m: null, data: null, chart: null };
const moLabel = (m) => `${m.slice(0, 4)}년 ${+m.slice(5)}월`;
async function loadMon(m) {
  const cur = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 7);
  MON.m = m || MON.m || cur; $("moMsg").textContent = "불러오는 중…";
  let j; try { j = await api("op=mon&m=" + MON.m); } catch { $("moMsg").textContent = "못 불러왔어요."; return; }
  const months = [...new Set([cur, ...(j.list || [])])].sort().reverse();
  $("moPick").innerHTML = months.map((x) => `<button type="button" class="pill" data-mom="${x}" aria-pressed="${x === MON.m}">${moLabel(x)}</button>`).join("");
  MON.seen = j.seen; MON.data = j.mon; $("moMsg").textContent = j.mon ? `${j.mon.from} ~ ${j.mon.upto} 기준 · ${new Date(j.mon.at).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })} 정리` : "";
  const wait = j.pend ? zeroWait(j.mon ? `${moLabel(MON.m)} 자료를 새로 고치는` : `${moLabel(MON.m)} 자료를 만드는`, j.pend.at, j.seen) : "";
  $("moMake").disabled = !!j.pend; $("moMake").textContent = j.pend ? "만드는 중…" : "지금 다시 만들기";
  if (!j.mon) { $("moBody").innerHTML = wait || `<p class="note">${moLabel(MON.m)} 자료가 아직 없어요. '지금 다시 만들기'를 누른 뒤 주식 프로그램 스레드에 '처리해줘'라고 하면 제로(구독 Claude)가 바로 만들어요.</p>`; return; }
  renderMon(j.mon); if (wait) $("moBody").insertAdjacentHTML("afterbegin", wait);
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-mom]"); if (b) loadMon(b.dataset.mom); });
$("moMake").onclick = async () => {
  const b = $("moMake"); b.disabled = true; b.textContent = "만드는 중…"; $("moMsg").textContent = "자료를 모으는 중…";
  const mk = MON.m; setTimeout(() => { if (MON.m === mk && b.disabled) { $("moMsg").textContent = ""; $("moBody").querySelector(".zw")?.remove(); $("moBody").insertAdjacentHTML("afterbegin", zeroWait(`${moLabel(mk)} 자료를 ${MON.data ? "새로 고치는" : "만드는"}`, Date.now(), MON.seen)); } }, 4000);
  try { const r = await api("", { op: "monmake", m: MON.m }); MON.data = r; renderMon(r); $("moMsg").textContent = `${r.from} ~ ${r.upto} 기준 · 방금 정리`; }
  catch (e) { $("moMsg").textContent = e.message === "early" ? "이 달은 아직 지난 날이 없어요." : "만들지 못했어요. 다시 눌러 주세요."; }
  b.disabled = false; b.textContent = "지금 다시 만들기";
};
$("moPrint").onclick = () => window.print();
// 공유하기: 보기 전용 링크 복사 (월례회만 보여요). '링크 새로 만들기'를 누르면 예전 링크는 막혀요
$("moShare").onclick = async () => {
  const box = $("moShareBox"); box.hidden = false; box.innerHTML = `<span class="note">링크 만드는 중…</span>`;
  const draw = (k) => { const url = `${location.origin}/programs/stock/?mon=1&m=${MON.m}&k=${encodeURIComponent(k)}`;
    box.innerHTML = `<b>🔗 보기 전용 링크</b> <span class="note">(이 링크를 받은 사람은 월례회만 볼 수 있어요. 다른 탭·만들기 버튼은 안 보여요)</span><div class="row" style="gap:6px;margin-top:6px"><input readonly value="${esc(url)}" style="flex:1;min-width:200px" onclick="this.select()"><button type="button" class="btn y s" data-msc="1">복사</button><button type="button" class="btn g s" data-msn="1">링크 새로 만들기</button></div><span class="note" id="moShMsg"></span>`;
    box.querySelector("[data-msc]").onclick = async () => { try { await navigator.clipboard.writeText(url); $("moShMsg").textContent = "복사했어요. 카톡 등에 붙여 넣어 보내면 돼요."; } catch { box.querySelector("input").select(); $("moShMsg").textContent = "Ctrl+C로 복사해 주세요."; } };
    box.querySelector("[data-msn]").onclick = async () => { const j = await api("op=monshare&new=1").catch(() => null); if (j?.k) { draw(j.k); $("moShMsg").textContent = "새 링크를 만들었어요. 예전 링크는 이제 안 열려요."; } };
    navigator.clipboard?.writeText(url).then(() => { const m = $("moShMsg"); if (m && !m.textContent) m.textContent = "링크를 복사해 뒀어요."; }).catch(() => {}); };
  const j = await api("op=monshare").catch(() => null); if (j?.k) draw(j.k); else box.innerHTML = `<span class="msg no">링크를 못 만들었어요.</span>`;
};
const MWD = ["일", "월", "화", "수", "목", "금", "토"], mdw = (d) => `${+d.slice(5, 7)}/${+d.slice(8, 10)} (${MWD[new Date(d + "T00:00:00Z").getUTCDay()]})`;
const MO_REV = ["^VIX", "^TNX", "KRW=X"];
function renderMon(o) {
  const st = (o.stats || []).filter((x) => !x.err), TL = o.timeline || [], DY = o.daily || [], TH = o.themes || [], SK = o.stocks || [];
  const nm = (sym) => st.find((x) => x.s === sym)?.n || SK.find((x) => x.s === sym)?.n || sym;
  const tile = (x) => `<div class="mo-tile"><span class="note">${esc(x.n)}</span><b class="${MO_REV.includes(x.s) ? ud(-x.chg) : ud(x.chg)}">${pct(x.chg)}</b><span class="note">${fmt(x.end, x.end > 1000 ? 0 : 2)} · 최고 ${x.hi.d.slice(5)}</span></div>`;
  const clip = (q) => `<a class="mo-clip" href="${esc(q.link || "#")}" target="_blank" rel="noopener"><small>${esc(q.src || "기사")} · ${esc(q.d || "")}</small>“${esc(q.t)}”</a>`;
  const dayChips = (d) => st.map((x) => { const v = x.daily.find((y) => y.d === d); return v ? `<span class="mo-dc ${MO_REV.includes(x.s) ? ud(-v.p) : ud(v.p)}${Math.abs(v.p) >= 1.8 ? " big" : ""}"><small>${esc(x.n)}</small>${pct(v.p)}</span>` : ""; }).join("");
  const MDAYS = [...new Set([...(st[0]?.daily || []).map((x) => x.d), ...TL.map((t) => t.d), ...DY.map((x) => x.d)])].sort();
  MON.days = MDAYS; MON.st = st; MON.dayHtml = (d) => { const evs = TL.map((t, i) => ({ t, i })).filter((x) => x.t.d === d), dy = DY.find((x) => x.d === d);
    return `<div class="mo-day"><div class="hd"><span class="dt">${esc(mdw(d))}</span><h4>${esc(dy?.title || evs[0]?.t.title || "")}</h4></div><div class="mo-dcs">${dayChips(d)}</div>
      ${evs.map(({ t, i }) => `<div class="mo-ev"><span class="no">${i + 1}</span> <span class="tag">${esc(t.tag || "")}</span><h4>${esc(t.title)}</h4>${t.what ? `<p class="mo-p" style="margin:0 0 4px">${esc(t.what)}</p>` : ""}${t.why ? `<p class="mo-p" style="margin:0"><b>왜:</b> ${esc(t.why)}</p>` : ""}${t.move?.length ? `<div class="row" style="gap:4px;margin-top:6px">${t.move.map((v) => `<span class="chip ${ud(v.p)}" style="font-weight:700">${esc(v.n || v.s)} ${pct(v.p)}</span>`).join("")}</div>` : ""}${(t.quotes || []).map(clip).join("")}</div>`).join("")}
      ${dy?.story ? `<p class="mo-p">${esc(dy.story)}</p>` : ""}${dy?.idx?.length ? `<ul class="mo-idx">${dy.idx.map((v) => { const s0 = st.find((y) => y.s === v.s), dv = s0?.daily.find((y) => y.d === d); return `<li><b>${esc(nm(v.s))}${dv ? ` <span class="${MO_REV.includes(v.s) ? ud(-dv.p) : ud(dv.p)}">${pct(dv.p)}</span>` : ""}</b> ${esc(v.why || "")}</li>`; }).join("")}</ul>` : ""}${(dy?.quotes || []).map(clip).join("")}
      ${!evs.length && !dy ? `<p class="note">이날 따로 정리된 사건은 없어요.</p>` : ""}</div>`; };
  const pxOf = (sym) => o.px?.[sym] || (() => { const x = st.find((y) => y.s === sym); return x ? { chg: x.chg, rows: x.daily } : null; })();
  $("moBody").innerHTML = `
  <div class="mo-hero"><div class="k">MONTHLY MEETING · ${esc(moLabel(o.m))} · ${esc(o.from)} ~ ${esc(o.upto)}</div><h3>${esc(o.title || "")}</h3>${o.sub ? `<p style="color:#f2b632;margin-top:0">${esc(o.sub)}</p>` : ""}${o.summary ? `<p>${esc(String(o.summary).split(/(?<=[.다요])\s+/)[0])}</p>` : ""}</div>
  <nav class="mo-nav noprint"><a href="#moS1">성적표</a><a href="#moS2">한 달 흐름</a><a href="#moS2b">종목 겹쳐 보기</a>${TH.length ? `<a href="#moS4">사건 테마</a>` : ""}${SK.length ? `<a href="#moS5">화제 종목</a>` : ""}<a href="#moS6">숫자·다음 달</a></nav>
  <div class="mo-sec" id="moS1"><h3>지수·매크로 이달 성적표 <span class="note" id="moTilesAt"></span></h3><div class="mo-tiles" id="moTiles"></div></div>
  <div class="mo-sec" id="moS2"><h3>한 달 흐름</h3>
    ${o.phases?.length ? `<div class="mo-ph">${o.phases.map((p) => `<span><b>${esc(p.name)}</b> <span class="note">${esc(p.from.slice(5))}~${esc(p.to.slice(5))}</span></span>`).join("")}</div>` : ""}
    <div class="mo-scrub noprint"><button type="button" class="btn g s" data-mosc="-1" aria-label="전날">◀</button><input type="range" id="moRange" min="0" max="${Math.max(0, MDAYS.length - 1)}" value="${Math.max(0, MDAYS.length - 1)}"><button type="button" class="btn g s" data-mosc="1" aria-label="다음 날">▶</button><button type="button" class="btn y s" id="moPlay">▶ 재생</button><b id="moScD"></b><span class="note" id="moScT"></span></div>
    <div class="mo-g2"><div>
    <div class="row" id="moLegM" style="gap:4px;margin:6px 0"></div><div class="row mo-xrow" data-xrow="main"></div><div id="moChart" style="height:360px"></div>
    <h4 class="mo-h4">매크로 <span class="note">실선 = 월초 대비 % (오른쪽) · 점선 = 월초 대비 포인트 (왼쪽)</span></h4>
    <div class="row mo-xrow" data-xrow="mac"></div><div id="moMacro" style="height:300px"></div></div>
    <div class="mo-snap" id="moSnap"></div></div>
    <div id="moDay"></div>
    <div class="mo-mx" id="moMx"><p class="note">매크로 불러오는 중…</p></div>
    <div class="mo-dl noprint">${MDAYS.map((d) => { const k2 = TL.findIndex((t) => t.d === d), dy = DY.find((x) => x.d === d); return `<button type="button" class="pill${k2 >= 0 ? " ev" : ""}" data-mod="${d}">${k2 >= 0 ? `<b>${k2 + 1}</b> ` : ""}${esc(mdw(d))}${dy?.title ? ` · ${esc(dy.title.slice(0, 14))}` : ""}</button>`; }).join("")}</div></div>
  <div class="mo-sec" id="moS2b"><h3>이달 거론된 종목 겹쳐 보기</h3>
    <div class="row" id="moOvLeg" style="gap:4px;margin:6px 0"></div><div class="row mo-xrow" data-xrow="ov"></div><div id="moOv" style="height:420px"></div>
    <div class="mo-evl">${TL.map((x, i) => `<span><b>${i + 1}</b> ${esc(mdw(x.d))} ${esc(x.title)}</span>`).join("")}</div></div>
  ${TH.length ? `<div class="mo-sec" id="moS4"><h3>이달의 사건 테마</h3>
    ${TH.map((t, i) => { const P = pxOf(t.sym); return `<div class="mo-big"><div class="hd"><span class="no">테마 ${i + 1}</span><h4>${esc(t.name)}</h4>${P ? `<span class="chip ${ud(P.chg)}" style="font-weight:700">${esc(nm(t.sym))} 이달 ${pct(P.chg)}</span>` : ""}</div>
      <p class="mo-p">${esc(t.desc || "")}</p>${P ? `<div class="mo-pc" id="moTc${i}"></div>${t.steps?.length ? `<p class="note" style="margin:2px 0 8px">${esc(nm(t.sym))} 종가 · 노란 번호 = 아래 날짜</p>` : `<ol class="mo-evl">${TL.map((v) => `<li><span class="dt">${esc(mdw(v.d))}</span> ${esc(v.title)}</li>`).join("")}</ol>`}` : ""}
      ${t.steps?.length ? `<ol class="mo-steps">${t.steps.map((v) => { const r = P?.rows.find((y) => y.d === v.d); return `<li><span class="dt">${esc(mdw(v.d))}</span>${r ? ` <span class="${ud(r.p)}" style="font-weight:700">${pct(r.p)}</span>` : ""}<div>${esc(v.what || "")}</div></li>`; }).join("")}</ol>` : ""}
      ${t.impact ? `<p class="mo-p"><b>시장에 준 영향</b><br>${esc(t.impact)}</p>` : ""}${t.watch ? `<p class="mo-p"><b>앞으로 볼 점</b><br>${esc(t.watch)}</p>` : ""}${(t.quotes || []).map(clip).join("")}</div>`; }).join("")}</div>` : ""}
  ${SK.length ? `<div class="mo-sec" id="moS5"><h3>이달 화제 종목</h3>
    ${SK.map((x, i) => { const P = pxOf(x.s), mv = (v) => Math.abs(P?.rows.find((y) => y.d === v.d)?.p || 0), srt = [...(x.events || [])].sort((a1, b1) => mv(b1) - mv(a1)), KEY = srt.filter((v) => mv(v) >= 3).slice(0, 3); if (!KEY.length) KEY.push(...srt.slice(0, 2)); return `<div class="mo-big"><div class="hd"><span class="no">종목 ${i + 1}</span><h4>${esc(x.n)} <span class="note">${esc(x.s)}</span></h4>${P ? `<span class="chip ${ud(P.chg)}" style="font-weight:700;font-size:15px">이달 ${pct(P.chg)}</span>` : ""}</div>
      ${x.why ? `<p class="mo-p" style="font-weight:700">${esc(x.why)}</p>` : ""}${KEY.length ? `<div class="mo-key">${[...KEY].sort((a1, b1) => (a1.d < b1.d ? -1 : 1)).map((v) => { const r = P?.rows.find((y) => y.d === v.d); return `<div class="${r ? ud(r.p) : ""}"><small>${esc(mdw(v.d))}</small>${r ? `<b>${pct(r.p)}</b>` : ""}<span>${esc(String(v.what || "").split(/(?<=[.다요])\s+/)[0].slice(0, 60))}</span></div>`; }).join("")}</div>` : ""}${x.about ? `<p class="mo-p"><b>어떤 회사?</b> ${esc(x.about)}</p>` : ""}
      <div class="mo-pc" id="moSc${i}"></div>${x.events?.length ? "" : `<ol class="mo-evl">${TL.map((v) => `<li><span class="dt">${esc(mdw(v.d))}</span> ${esc(v.title)}</li>`).join("")}</ol>`}
      ${x.story ? `<p class="mo-p">${esc(x.story)}</p>` : ""}
      ${x.events?.length ? `<ol class="mo-steps">${x.events.map((v) => { const r = P?.rows.find((y) => y.d === v.d), hot = KEY.includes(v); return `<li class="${hot ? "hot" : "dim"}"><span class="dt">${esc(mdw(v.d))}</span>${r ? ` <span class="${ud(r.p)}" style="font-weight:800">${pct(r.p)}</span>` : ""}${hot ? " ⭐" : ""}<div>${esc(v.what || "")}</div></li>`; }).join("")}</ol>` : ""}
      ${x.watch ? `<p class="mo-p"><b>앞으로 볼 점</b><br>${esc(x.watch)}</p>` : ""}</div>`; }).join("")}</div>` : ""}
  <div id="moS6">${o.numbers?.length ? `<div class="mo-sec"><h3>숫자로 본 이달</h3><div class="mo-tiles">${o.numbers.map((n) => `<div class="mo-tile"><span class="note">${esc(n.k)}</span><b>${esc(n.v)}</b></div>`).join("")}</div></div>` : ""}
  ${o.next?.length ? `<div class="mo-sec"><h3>다음 달에 확인할 것</h3><ul class="mo-p">${o.next.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></div>` : ""}</div>
  <p class="note" style="margin-top:16px">자료: 그날그날의 오늘의 정리·일별 DB·야후 파이낸스 종가·구글 뉴스 기사 제목을 제로가 정리 · 공부용, 투자 권유 아님 · 출처 AI이현</p>`;
  MON.cut = null; drawTiles(); drawMonChart(o); monDay(MDAYS.at(-1)); loadMonMac(o);
  const tlEv = TL.map((x) => ({ d: x.d, what: x.title }));
  TH.forEach((t, i) => { const P = pxOf(t.sym); if (P) monPx($("moTc" + i), P.rows, t.steps?.length ? t.steps : tlEv); });
  monOverlay(o);
  SK.forEach(async (x, i) => {
    let P = pxOf(x.s);
    if (!P) { try { const g = await api(`op=chart&s=${encodeURIComponent(x.s)}&r=3mo&i=1d`); const rows = (g.rows || []).filter((r) => r.d >= o.from && r.d <= o.upto && r.c != null); if (rows.length) P = { rows }; } catch {} }
    if (P) monPx($("moSc" + i), P.rows, x.events?.length ? x.events : tlEv);
  });
}
// 종목·테마 차트: 이달 종가 선 + 사건 날짜에 번호
function monPx(el, rows, evs) {
  if (!el || !window.LightweightCharts || !rows?.length) return; el.innerHTML = "";
  const dark = getComputedStyle(document.documentElement).getPropertyValue("--ink").trim().toLowerCase() === "#e8ecf1";
  const up = rows.at(-1).c >= rows[0].c;
  const ch = lwChart(el, { autoSize: true, layout: { background: { color: "transparent" }, textColor: dark ? "#cbd5e1" : "#374151" }, grid: { vertLines: { visible: false }, horzLines: { color: dark ? "#2d3440" : "#eef0f3" } }, timeScale: { borderVisible: false }, rightPriceScale: { borderVisible: false }, handleScroll: false, handleScale: false });
  const s = ch.addAreaSeries({ lineColor: up ? css("--up") : css("--down"), topColor: (up ? css("--up") : css("--down")) + "33", bottomColor: "transparent", lineWidth: 2, priceLineVisible: false });
  s.setData(rows.map((r) => ({ time: r.d, value: r.c })));
  const days = rows.map((r) => r.d);
  // 글자는 번호만 (내용은 차트 아래 목록) → 겹치거나 잘리지 않게. 주말 사건은 다음 거래일에 붙고, 같은 날이면 "6·7"로 묶음
  const G = new Map(); evs.forEach((v, i) => { const d = days.find((x) => x >= v.d); if (d) G.set(d, [...(G.get(d) || []), i + 1]); });
  s.setMarkers([...G].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([d, ns]) => ({ time: d, position: "aboveBar", color: "#d97706", shape: "arrowDown", text: ns.join("·") })));
  ch.timeScale().fitContent();
}
// 이달 거론된 종목 겹쳐 보기 (달 시작 0%)
// ── 월례회 매크로: 이달 매일 값 (op=monmac). 세 차트(지수·매크로·종목 겹쳐 보기)에 켜고 끄는 줄
const MAC_COL = ["#0ea5e9", "#16a34a", "#9333ea", "#dc2626", "#ea580c", "#0d9488", "#db2777", "#ca8a04", "#a16207", "#f97316", "#4f46e5"];
MON.xon = { main: new Set(), mac: new Set(["^TNX", "DX-Y.NYB", "^VIX", "BAMLH0A0HYM2", "FG"]), ov: new Set() };
const macOk = () => (MON.mac?.list || []).filter((x) => !x.err);
const macV = (x, c) => (x.lv ? Math.round((c - x.base) * 100) / 100 : Math.round((c / x.base - 1) * 10000) / 100);
const macTxt = (x, v) => (v == null ? "-" : x.lv ? `${v > 0 ? "+" : ""}${fmt(v, 2)}${x.u === "%" || x.u === "%p" ? "%p" : "p"}` : pct(v));
const macNum = (x, c) => (c == null ? "-" : x.u === "$B" ? "$" + fmt(c / 1000, 2) + "T" : fmt(c, c >= 1000 ? 0 : 2) + (x.u === "%" ? "%" : x.u === "%p" ? "%p" : x.u === "원" ? "원" : ""));
async function loadMonMac(o) {
  if (!MON.mac || MON.mac.m !== o.m) { MON.mac = null; try { MON.mac = await api("op=monmac&m=" + o.m); } catch { MON.mac = { list: [] }; } }
  if (MON.data !== o) return; if (PR.open) setTimeout(() => presDraw(true), 0); drawMacRows(); drawMacChart(); drawMacCards(); drawMonChart(o); if (MON.ovAll) drawOverlay(o); const cur = document.querySelector("[data-mod][aria-pressed=true]")?.dataset.mod; if (cur) monDay(cur);
}
function drawMacRows() { const L = macOk(); document.querySelectorAll("[data-xrow]").forEach((r) => { const w = r.dataset.xrow, on = MON.xon[w]; r.innerHTML = L.length ? `<span class="note" style="margin:0 4px 0 0">매크로</span>` + L.map((x, i) => `<button type="button" class="pill" data-xm="${w}|${esc(x.k)}" aria-pressed="${on.has(x.k)}" style="border-color:${MAC_COL[i % MAC_COL.length]}${x.lv ? ";border-style:dashed" : ""}"><span style="color:${MAC_COL[i % MAC_COL.length]}">●</span> ${esc(x.n)} ${(() => { const r = atCut(x.rows), v = r ? macV(x, r.c) : x.lv ? x.dif : x.chg; return `<span class="${ud(v)}">${macTxt(x, v)}</span>`; })()}</button>`).join("") : ""; }); }
function macLines(ch, w) {
  const L = macOk(), on = MON.xon[w]; let left = false;
  L.forEach((x, i) => { if (!on.has(x.k)) return; if (x.lv) left = true;
    const sr = ch.addLineSeries({ color: MAC_COL[i % MAC_COL.length], lineWidth: 2, lineStyle: x.lv ? 2 : 0, priceScaleId: x.lv ? "left" : "right", priceLineVisible: false, title: x.n });
    sr.setData(cutData([{ time: new Date(Date.parse(x.rows[0].d) - 864e5).toISOString().slice(0, 10), value: 0 }, ...x.rows.map((r) => ({ time: r.d, value: macV(x, r.c) }))].filter((v, k, a) => !k || v.time > a[k - 1].time))); });
  ch.applyOptions({ leftPriceScale: { visible: left, borderVisible: false } });
}
function drawMacChart() {
  const el = $("moMacro"); if (!el || !window.LightweightCharts) return; el.innerHTML = ""; MON.mch?.remove?.();
  if (!macOk().length) { el.style.height = "auto"; el.innerHTML = `<p class="note">매크로 자료를 못 받았어요.</p>`; return; }
  const dk = getComputedStyle(document.documentElement).getPropertyValue("--ink").trim().toLowerCase() === "#e8ecf1";
  const ch = lwChart(el, { autoSize: true, layout: { background: { color: "transparent" }, textColor: dk ? "#cbd5e1" : "#374151" }, grid: { vertLines: { visible: false }, horzLines: { color: dk ? "#2d3440" : "#eef0f3" } }, timeScale: { borderVisible: false }, rightPriceScale: { borderVisible: false }, handleScroll: false, handleScale: false });
  MON.mch = ch; ch.subscribeClick((p) => { const d = lwDay(p?.time); if (d) { monDay(d); $("moDay")?.scrollIntoView({ behavior: "smooth", block: "nearest" }); } });
  macLines(ch, "mac"); ch.timeScale().fitContent();
}
function drawMacCards() {
  const box = $("moMx"); if (!box) return; const L = macOk(), miss = (MON.mac?.list || []).filter((x) => x.err);
  box.innerHTML = L.map((x, i) => { const r = atCut(x.rows) || { c: x.end }, end = r.c, dv = x.lv ? Math.round((end - x.base) * 100) / 100 : Math.round((end / x.base - 1) * 10000) / 100; return `<div class="mo-mc" data-xm="mac|${esc(x.k)}" aria-pressed="${MON.xon.mac.has(x.k)}"><div class="t"><span style="color:${MAC_COL[i % MAC_COL.length]}">●</span> ${esc(x.n)}</div><div class="v"><b>${macNum(x, end)}</b> <span class="${ud(dv)}">${macTxt(x, dv)}</span></div><div class="note" style="margin:0">월초 ${macNum(x, x.base)}${x.k === "FG" ? ` · ${end < 25 ? "극단적 공포" : end < 45 ? "공포" : end <= 55 ? "중립" : end <= 75 ? "탐욕" : "극단적 탐욕"}` : ""}</div><div class="sp" id="moMs${i}"></div></div>`; }).join("") + (miss.length ? `<p class="note" style="grid-column:1/-1">못 받은 자료: ${miss.map((x) => esc(x.n)).join(", ")}</p>` : "") + `<p class="note" style="grid-column:1/-1">글로벌 M2는 매일 나오는 무료 자료가 없어서 미국 M2(매주)로 대신 보여줘요.</p>`;
  L.forEach((x, i) => { const el = $("moMs" + i); if (!el || !window.LightweightCharts) return;
    const ch = lwChart(el, { autoSize: true, layout: { background: { color: "transparent" }, textColor: "#6b7280", fontSize: 10, attributionLogo: false }, grid: { vertLines: { visible: false }, horzLines: { visible: false } }, timeScale: { visible: false, borderVisible: false }, rightPriceScale: { visible: false }, handleScroll: false, handleScale: false, crosshair: { horzLine: { visible: false } } });
    const sr = ch.addAreaSeries({ lineColor: MAC_COL[i % MAC_COL.length], topColor: MAC_COL[i % MAC_COL.length] + "33", bottomColor: "transparent", lineWidth: 2, priceLineVisible: false, lastValueVisible: false });
    sr.setData(cutData(x.rows.map((r) => ({ time: r.d, value: r.c })))); ch.timeScale().fitContent(); });
}
function macDayHtml(d) { const L = macOk(); if (!L.length) return ""; const it = L.map((x) => { const k = x.rows.findIndex((r) => r.d === d); if (k < 0) return ""; const r = x.rows[k], pv = k ? x.rows[k - 1].c : x.base, ch1 = x.lv ? Math.round((r.c - pv) * 100) / 100 : Math.round((r.c / pv - 1) * 10000) / 100; return `<span class="chip">${esc(x.n)} <b>${macNum(x, r.c)}</b> <span class="${ud(ch1)}">${macTxt(x, ch1)}</span></span>`; }).filter(Boolean); return it.length ? `<div class="row mo-dmac" style="gap:4px;margin-top:8px"><span class="note" style="margin:0">그날 매크로 (전날 대비)</span>${it.join("")}</div>` : ""; }
document.addEventListener("click", (e) => { const b = e.target.closest("[data-xm]"); if (!b || !MON.data) return; const [w, k] = b.dataset.xm.split("|"), on = MON.xon[w]; on.has(k) ? on.delete(k) : on.add(k); drawMacRows(); if (w === "main") drawMonChart(MON.data); else if (w === "ov") drawOverlay(MON.data); else { drawMacChart(); document.querySelectorAll(".mo-mc").forEach((c) => c.setAttribute("aria-pressed", MON.xon.mac.has(c.dataset.xm.split("|")[1]))); } });
MON.ov = null;
async function monOverlay(o) {
  const el = $("moOv"); if (!el) return;
  const st = (o.stats || []).filter((x) => !x.err), names = { ...(o.pxn || {}) }; (o.stocks || []).forEach((x) => (names[x.s] = x.n));
  const P = { ...(o.px || {}) };
  const want = [...new Set([...(o.stocks || []).map((x) => x.s), ...(o.themes || []).map((x) => x.sym)])].filter((x) => x && !P[x] && !st.some((y) => y.s === x));
  await Promise.all(want.map(async (x) => { try { const g = await api(`op=chart&s=${encodeURIComponent(x)}&r=3mo&i=1d`); const rows = (g.rows || []).filter((r) => r.c != null), pre = rows.filter((r) => r.d < o.from).at(-1), inM = rows.filter((r) => r.d >= o.from && r.d <= o.upto); if (inM.length) P[x] = { base: pre?.c ?? inM[0].c, chg: ((inM.at(-1).c / (pre?.c ?? inM[0].c)) - 1) * 100, rows: inM }; } catch {} }));
  const all = [...st.filter((x) => ["^IXIC", "^SOX", "^KS11"].includes(x.s)).map((x) => ({ s: x.s, n: x.n, base: x.base, chg: x.chg, rows: x.daily, idx: true })), ...Object.entries(P).map(([s0, v]) => ({ s: s0, n: names[s0] || s0, base: v.base ?? v.rows[0].c, chg: v.chg, rows: v.rows }))];
  if (!MON.ovOn) MON.ovOn = new Set([...(o.stocks || []).map((x) => x.s), "^SOX"]);
  MON.ovAll = all; drawOverlay(o);
}
function drawOverlay(o) {
  const el = $("moOv"), all = MON.ovAll || []; if (!el || !window.LightweightCharts) return; el.innerHTML = ""; MON.ov?.remove?.();
  const dk = getComputedStyle(document.documentElement).getPropertyValue("--ink").trim().toLowerCase() === "#e8ecf1";
  const col = (i) => BWC[i % BWC.length];
  $("moOvLeg").innerHTML = all.map((x, i) => `<button type="button" class="pill" data-moov="${esc(x.s)}" aria-pressed="${MON.ovOn.has(x.s)}" style="border-color:${col(i)}"><span style="color:${col(i)}">●</span> ${esc(x.n)} <span class="${ud(x.chg)}">${pct(x.chg)}</span></button>`).join("") + `<button type="button" class="pill" data-moov="*">다 켜기</button><button type="button" class="pill" data-moov="-">다 끄기</button>`;
  const ch = lwChart(el, { autoSize: true, layout: { background: { color: "transparent" }, textColor: dk ? "#cbd5e1" : "#374151" }, grid: { vertLines: { visible: false }, horzLines: { color: dk ? "#2d3440" : "#eef0f3" } }, timeScale: { borderVisible: false }, rightPriceScale: { borderVisible: false }, handleScroll: false, handleScale: false });
  MON.ov = ch; let first = true; ch.subscribeClick((p) => { const d = lwDay(p?.time); if (d && $("moDay")) { monDay(d); $("moS2")?.scrollIntoView({ behavior: "smooth" }); } });
  all.forEach((x, i) => { if (!MON.ovOn.has(x.s)) return;
    const sr = ch.addLineSeries({ color: col(i), lineWidth: x.idx ? 3 : 2, lineStyle: x.idx ? 2 : 0, priceLineVisible: false, title: x.n });
    const data = [{ time: new Date(Date.parse(x.rows[0].d) - 864e5).toISOString().slice(0, 10), value: 0 }, ...x.rows.map((r) => ({ time: r.d, value: Math.round((r.c / x.base - 1) * 10000) / 100 }))];
    sr.setData(cutData(data));
    if (first) { const days = data.map((d) => d.time); sr.setMarkers((o.timeline || []).map((t, k) => { const d = days.find((z) => z >= t.d); return d && (!MON.cut || d <= MON.cut) ? { time: d, position: "aboveBar", color: "#d97706", shape: "circle", text: String(k + 1) } : null; }).filter(Boolean).sort((a, b) => (a.time < b.time ? -1 : 1))); first = false; }
  });
  macLines(ch, "ov");
  ch.timeScale().fitContent();
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-moov]"); if (!b || !MON.data) return; const s0 = b.dataset.moov; if (s0 === "*") (MON.ovAll || []).forEach((x) => MON.ovOn.add(x.s)); else if (s0 === "-") MON.ovOn.clear(); else MON.ovOn.has(s0) ? MON.ovOn.delete(s0) : MON.ovOn.add(s0); drawOverlay(MON.data); });
const MO_COL = { "^IXIC": "#2563eb", "^GSPC": "#7c3aed", "^SOX": "#f59e0b", "^KS11": "#e11d48", "^KQ11": "#10b981" };
MON.on = new Set(["^IXIC", "^SOX", "^KS11", "^KQ11"]);
// ── 날짜 넘겨 보기: 고른 날까지만 선을 그리고(가로축은 한 달 그대로), 성적표·매크로 카드·오른쪽 표를 그날 기준으로
const cutData = (data) => (!MON.cut ? data : data.map((v) => (v.time <= MON.cut ? v : { time: v.time })));
const atCut = (rows) => { const r = rows.filter((y) => y.c != null && (!MON.cut || y.d <= MON.cut)); return r.at(-1) || null; };
function monDay(d) {
  if (!d || !MON.dayHtml) return; const box = $("moDay"); if (!box) return;
  const last = MON.days?.at(-1), nc = d >= last ? null : d, ch = nc !== MON.cut; MON.cut = nc; MON.sel = d;
  box.innerHTML = MON.dayHtml(d) + macDayHtml(d); document.querySelectorAll("[data-mod]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.mod === d));
  const k = (MON.days || []).indexOf(d), rg = $("moRange"); if (rg && k >= 0) rg.value = k;
  if ($("moScD")) $("moScD").textContent = mdw(d); if ($("moScT")) $("moScT").textContent = MON.cut ? "이날까지" : "이달 끝까지";
  drawSnap(d); if (typeof PR !== "undefined" && PR.open) { presDraw(!ch); if (ch) requestAnimationFrame(() => presChart()); } if (ch) { cancelAnimationFrame(MON.raf); MON.raf = requestAnimationFrame(() => { drawTiles(); drawMacRows(); if (MON.data) drawMonChart(MON.data); if (MON.mac) { drawMacChart(); drawMacCards(); } if (MON.ovAll && MON.data) drawOverlay(MON.data); }); }
}
function drawTiles() {
  const box = $("moTiles"); if (!box) return; const st = MON.st || [];
  box.innerHTML = st.map((x) => { const r = atCut(x.daily || []); if (!r) return ""; const chg = (r.c / x.base - 1) * 100, hi = (x.daily || []).filter((y) => y.c != null && (!MON.cut || y.d <= MON.cut)).reduce((a, y) => (!a || y.c > a.c ? y : a), null);
    return `<div class="mo-tile"><span class="note">${esc(x.n)}</span><b class="${MO_REV.includes(x.s) ? ud(-chg) : ud(chg)}">${pct(chg)}</b><span class="note">${fmt(r.c, r.c > 1000 ? 0 : 2)}${hi ? ` · 최고 ${hi.d.slice(5)}` : ""}</span></div>`; }).join("");
  if ($("moTilesAt")) $("moTilesAt").textContent = MON.cut ? `· ${mdw(MON.cut)}까지` : "";
}
function drawSnap(d) {
  const box = $("moSnap"); if (!box) return; const st = MON.st || [], L = macOk();
  const row = (n, val, day, mo, rev) => `<tr><th>${esc(n)}</th><td>${val}</td><td class="${rev ? ud(-day) : ud(day)}">${day == null ? `<span class="note">휴장</span>` : pct(day)}</td><td class="${rev ? ud(-mo) : ud(mo)}"><b>${pct(mo)}</b></td></tr>`;
  const idx = st.map((x) => { const r = atCut(x.daily || []); if (!r) return ""; return row(x.n, fmt(r.c, r.c > 1000 ? 0 : 2), r.d === d ? r.p : null, (r.c / x.base - 1) * 100, MO_REV.includes(x.s)); }).join("");
  const mac = L.filter((x) => !st.some((y) => y.s === x.k)).map((x) => { const rs = x.rows.filter((y) => !MON.cut || y.d <= MON.cut), r = rs.at(-1); if (!r) return ""; const pv = rs.length > 1 ? rs.at(-2).c : x.base, rev = MO_REV.includes(x.k) || ["BAMLH0A0HYM2", "DX-Y.NYB"].includes(x.k);
    const d1 = r.d === d ? (x.lv ? r.c - pv : (r.c / pv - 1) * 100) : null, mo = x.lv ? r.c - x.base : (r.c / x.base - 1) * 100;
    return `<tr><th>${esc(x.n)}</th><td>${macNum(x, r.c)}</td><td class="${rev ? ud(-d1) : ud(d1)}">${d1 == null ? `<span class="note">-</span>` : macTxt(x, Math.round(d1 * 100) / 100)}</td><td class="${rev ? ud(-mo) : ud(mo)}"><b>${macTxt(x, Math.round(mo * 100) / 100)}</b></td></tr>`; }).join("");
  box.innerHTML = `<div class="hd"><b>${esc(mdw(d))}</b> 기준</div><table><thead><tr><th></th><th>값</th><th>그날</th><th>월초 대비</th></tr></thead><tbody>${idx}${mac ? `<tr class="sep"><td colspan="4">매크로</td></tr>${mac}` : ""}</tbody></table>`;
}
document.addEventListener("input", (e) => { if (e.target.id !== "moRange") return; const d = MON.days?.[+e.target.value]; if (d) monDay(d); });
document.addEventListener("click", (e) => { const b = e.target.closest("[data-mosc]"); if (!b || !MON.days) return; const k = Math.max(0, Math.min(MON.days.length - 1, MON.days.indexOf(MON.sel) + +b.dataset.mosc)); monDay(MON.days[k]); });
document.addEventListener("click", (e) => { if (e.target.id !== "moPlay" || !MON.days) return; const b = e.target;
  if (MON.play) { clearInterval(MON.play); MON.play = null; b.textContent = "▶ 재생"; return; }
  let k = MON.days.indexOf(MON.sel); if (k >= MON.days.length - 1) k = -1; b.textContent = "⏸ 멈춤";
  MON.play = setInterval(() => { k++; if (k >= MON.days.length || !document.body.contains(b)) { clearInterval(MON.play); MON.play = null; b.textContent = "▶ 재생"; return; } monDay(MON.days[k]); }, 900); });
const lwDay = (t) => (typeof t === "string" ? t : t && typeof t === "object" ? `${t.year}-${String(t.month).padStart(2, "0")}-${String(t.day).padStart(2, "0")}` : t ? new Date(t * 1000).toISOString().slice(0, 10) : null);
document.addEventListener("click", (e) => { const b = e.target.closest("[data-mod]"); if (b) monDay(b.dataset.mod); });
function drawMonChart(o) {
  const el = $("moChart"); if (!el || !window.LightweightCharts) return; el.innerHTML = ""; MON.chart?.remove?.();
  const dark = getComputedStyle(document.documentElement).getPropertyValue("--ink").trim().toLowerCase() === "#e8ecf1";
  const ch = lwChart(el, { autoSize: true, layout: { background: { color: "transparent" }, textColor: dark ? "#cbd5e1" : "#374151" }, grid: { vertLines: { visible: false }, horzLines: { color: dark ? "#1f2937" : "#eef0f3" } }, rightPriceScale: { borderVisible: false }, timeScale: { borderVisible: false }, handleScroll: false, handleScale: false });
  MON.chart = ch; ch.subscribeClick((p) => { const d = lwDay(p?.time); if (d) { monDay(d); $("moDay")?.scrollIntoView({ behavior: "smooth", block: "nearest" }); } }); const st = (o.stats || []).filter((x) => !x.err && MO_COL[x.s]);
  $("moLegM").innerHTML = st.map((x) => `<button type="button" class="pill" data-mol="${x.s}" aria-pressed="${MON.on.has(x.s)}" style="border-color:${MO_COL[x.s]}"><span style="color:${MO_COL[x.s]}">●</span> ${esc(x.n)} ${(() => { const r = atCut(x.daily || []); return pct(r ? (r.c / x.base - 1) * 100 : x.chg); })()}</button>`).join("");
  let first = true;
  st.filter((x) => MON.on.has(x.s)).forEach((x) => {
    const s = ch.addLineSeries({ color: MO_COL[x.s], lineWidth: 2, priceLineVisible: false, lastValueVisible: true, title: x.n });
    const data = [{ time: x.daily[0] ? new Date(Date.parse(x.daily[0].d) - 864e5).toISOString().slice(0, 10) : o.from, value: 0 }, ...x.daily.map((d) => ({ time: d.d, value: Math.round((d.c / x.base - 1) * 10000) / 100 }))].filter((v, i, a) => !i || v.time > a[i - 1].time);
    s.setData(cutData(data));
    if (first) { // 사건 번호를 첫 선에 표시 (그날 거래가 없으면 다음 거래일에)
      const days = data.map((d) => d.time);
      s.setMarkers((o.timeline || []).map((t, i) => { const d = days.find((x) => x >= t.d); return d && (!MON.cut || d <= MON.cut) ? { time: d, position: "aboveBar", color: "#f2b632", shape: "circle", text: String(i + 1) } : null; }).filter(Boolean).sort((a, b) => (a.time < b.time ? -1 : 1)));
      first = false;
    }
  });
  macLines(ch, "main");
  ch.timeScale().fitContent();
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-mol]"); if (!b || !MON.data) return; const s = b.dataset.mol; MON.on.has(s) ? MON.on.delete(s) : MON.on.add(s); drawMonChart(MON.data); });

// ── 월례회 발표 모드: 한 화면(스크롤 없음). 아래 날짜 막대로 날을 넘기면 왼쪽 차트(지수·매크로·종목)는 그날까지, 오른쪽 칸(숫자·마감 리포트·인기글·전문가·퀴즈·이야기)은 그날 것으로
const PR = { topic: null, open: false, ct: "idx", rt: "num", ch: null, play: null, gd: true, lastD: null, mode: "step", si: 0, fi: 0 };
const prGuide = (d) => { const dy = (MON.data?.daily || []).find((x) => x.d === d); if (dy?.guide) return dy.guide; const g = MON.data?.m === "2026-11" && window.MONGUIDE?.[d]; return g ? { tab: g[0], look: g[1], pts: g[2], say: g[3], next: g[4], key: !!g[5] } : null; };
MON.xon.pres = new Set(["^TNX", "DX-Y.NYB", "^VIX", "KRW=X"]);
function presOpen() {
  if (!MON.data || !MON.days) return; PR.topic = null; PR.open = true; let el = $("pres");
  if (!el) { el = document.createElement("div"); el.id = "pres"; document.body.appendChild(el); }
  el.hidden = false; document.body.style.overflow = "hidden";
  el.innerHTML = `<div class="pr-top"><div class="pr-t"><small>${esc(moLabel(MON.data.m))} 월례회</small><b>${esc(MON.data.title || "")}</b></div><div class="pr-day"><b id="prD"></b><span id="prH"></span></div><div class="pr-mode" id="prMode"></div><button type="button" class="btn g s" id="prX">✕ 닫기</button></div>
  <div class="pr-gd" id="prGd"></div><div class="pr-main"><div class="pr-l"><div class="pr-tabs" id="prCt">${[["idx", "📈 지수"], ["mac", "🌐 매크로"], ["stk", "🏷️ 종목"]].map(([k, n]) => `<button type="button" class="pill" data-prc="${k}">${n}</button>`).join("")}</div><div class="row pr-leg" id="prLeg"></div><div id="prChart"></div><div class="mo-dcs pr-chips" id="prChips"></div></div>
  <div class="pr-r"><div class="pr-tabs" id="prRt"></div><div class="pr-body" id="prBody"></div><div class="ps" id="prStep"></div></div></div>
  <div class="pr-bot ps-bar" id="prSb"></div>
  <div class="pr-bot" id="prBot"><button type="button" class="btn g s" data-prs="-1">◀</button><input type="range" id="prRange" min="0" max="${MON.days.length - 1}"><button type="button" class="btn g s" data-prs="1">▶</button><button type="button" class="btn y s" id="prPlay">▶ 재생</button><button type="button" class="btn g s" id="prKey" title="N">⏭ 다음 핵심 날</button><button type="button" class="btn g s" id="prGT" title="G">🎤 안내</button><div class="pr-ev" id="prEv"></div></div>`;
  if (!psData()) PR.mode = "day"; if (PR.mode !== "day") return psGo(PR.si, PR.fi);
  presDraw(true);
}
function presClose() { PR.open = false; clearInterval(PR.play); PR.play = null; PR.ch?.remove?.(); PR.ch = null; const el = $("pres"); if (el) el.hidden = true; document.body.style.overflow = ""; }
function presDraw(chart = true) {
  if (!PR.open) return; const d = MON.sel || MON.days.at(-1), o = MON.data, TL = o.timeline || [], dy = (o.daily || []).find((x) => x.d === d), ev = TL.findIndex((t) => t.d === d);
  $("prD").textContent = mdw(d); $("prH").textContent = dy?.title || (ev >= 0 ? TL[ev].title : "");
  $("prRange").value = MON.days.indexOf(d);
  $("prEv").innerHTML = TL.map((t, i) => `<button type="button" class="pill${t.d === d ? " on" : ""}" data-prd="${t.d}" title="${esc(t.title)}"><b>${i + 1}</b> ${esc(t.d.slice(5).replace("-", "/"))}</button>`).join("");
  const SM = (PR.mode === "step" || PR.mode === "theme") && !!psData(); $("prMode").innerHTML = psSrc("step") ? [["step", "🌊 큰 흐름"], ...(psSrc("theme") ? [["theme", "🎨 업종 테마"]] : []), ["day", "📅 날짜별"]].map(([k, n]) => `<button type="button" class="pill" data-prmode="${k}" aria-pressed="${PR.mode === k}">${n}</button>`).join("") : "";
  ["prRt", "prBody", "prBot", "prCt", "prChips"].forEach((k) => ($(k).hidden = SM)); $("prStep").hidden = $("prSb").hidden = !SM;
  if (SM) { $("prGd").hidden = true; psDraw(); }
  const G = prGuide(d); if (!SM && G && PR.lastD !== d) { PR.lastD = d; if (G.tab && G.tab !== PR.ct) { PR.ct = G.tab; chart = true; } }
  const keys = MON.days.filter((x) => prGuide(x)?.key), ki = keys.indexOf(d);
  $("prGd").hidden = SM || !PR.gd; $("prGT").setAttribute("aria-pressed", PR.gd);
  $("prGd").innerHTML = !G ? `<span class="note">이날 발표 안내는 아직 없어요.</span>` : `<div class="pr-gk">${G.key ? `<b>★ 핵심 ${ki + 1}/${keys.length}</b>` : `<small>흐름</small>`}</div>
    <div class="pr-gp">${(G.pts || []).map((t, i) => `<div><b>${"①②③④"[i]}</b> ${esc(t)}</div>`).join("")}</div>
    <div class="pr-gs">${G.say ? `<div>💬 <b>${esc(G.say)}</b></div>` : ""}${G.look ? `<div>👀 ${esc(G.look)}</div>` : ""}${G.next ? `<div class="nx">➡️ ${esc(G.next)}</div>` : ""}</div>`;
  document.querySelectorAll("[data-prc]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.prc === PR.ct));
  const has = window.MONFMT?.has(d);
  const RT = [["num", "🔢 숫자"], ["brief", "📰 마감 리포트", has], ["top", "🔥 인기글", has], ["talk", "🌡️ 전문가", has], ["quiz", "❓ 퀴즈", has], ["story", "📝 그날 이야기"]];
  $("prRt").innerHTML = RT.map(([k, n, dot]) => `<button type="button" class="pill" data-prr="${k}" aria-pressed="${k === PR.rt}">${n}${dot ? " •" : ""}</button>`).join("");
  let body = "";
  if (PR.rt === "num") { drawSnap(d); body = $("moSnap")?.innerHTML || ""; }
  else if (PR.rt === "story") body = MON.dayHtml(d);
  else body = window.MONFMT ? window.MONFMT[PR.rt](d) : "";
  $("prBody").innerHTML = body;
  const st = MON.st || []; $("prChips").innerHTML = st.map((x) => { const v = x.daily.find((y) => y.d === d); return v ? `<span class="mo-dc ${MO_REV.includes(x.s) ? ud(-v.p) : ud(v.p)}${Math.abs(v.p) >= 1.8 ? " big" : ""}"><small>${esc(x.n)}</small>${pct(v.p)}</span>` : ""; }).join("") || `<span class="note">이날은 휴장이에요.</span>`;
  if (chart) presChart();
}
// 단계별: 큰 그림 → 사건 6개(지난달부터 이어진 일 포함, 차트는 두 달) → 정리. 사건 안에서 ←/→ 로 하나씩
const psSrc = (md) => PR.topic != null ? window.PTOPICS?.[PR.topic] : md === "theme" ? window.MONTHEMES?.[MON.data?.m] || MON.data?.themes2 : window.MONSTEPS?.[MON.data?.m] || MON.data?.steps;
const psData = () => psSrc(PR.mode === "theme" ? "theme" : "step") || null;
const psList = () => { const S = psData(); return S?.dash && PR.topic != null ? [{ k: "big" }] : S ? [{ k: "big" }, ...S.ev.map((e, i) => ({ k: i, e: PR.topic != null && e[4].at(-1)[0] < psToday() && !e[4].at(-1)[5] ? [...e.slice(0, 4), [...e[4], [psToday(), "📍 오늘 기준 보기", e[5], "", 1]], ...e.slice(5)] : e })), ...(S.end ? [{ k: "end" }] : [])] : []; };
const PS = { rows: {}, load: {}, r: {}, cur: {}, cut: null };
const PS_N = { SPY: "S&P500 (SPY)", QQQ: "나스닥100 (QQQ)", "069500.KS": "코스피200 (KODEX 200)", BIL: "미 단기국채 (1~3개월)", SHY: "미 국채 1~3년", IEF: "미 국채 7~10년", "148070.KS": "한국 국채10년", "439870.KS": "한국 국채30년", "^FVX": "미 5년물 금리", "^TYX": "미 30년물 금리", "009150.KS": "삼성전기", SNDK: "샌디스크", STX: "시게이트", WDC: "웨스턴디지털", DELL: "델", SMR: "뉴스케일", OKLO: "오클로", ASTS: "AST스페이스모바일", INTU: "인튜이트", NOW: "서비스나우", ADBE: "어도비", COIN: "코인베이스", MSTR: "스트래티지", "042660.KS": "한화오션", "064350.KS": "현대로템", "012450.KS": "한화에어로", SPCX: "스페이스X", SKHY: "하이닉스 ADR", "SI=F": "은", "BTC-USD": "비트코인", "DX-Y.NYB": "달러 지수", XOM: "엑손모빌", LMT: "록히드마틴", TSLA: "테슬라", MU: "마이크론", "000660.KS": "SK하이닉스", "005930.KS": "삼성전자", AMD: "AMD", AVGO: "브로드컴", CRWV: "코어위브", NBIS: "네비우스", IREN: "아이렌", IONQ: "아이온큐", RGTI: "리게티", QBTS: "디웨이브", ZS: "지스케일러", CRWD: "크라우드스트라이크", PANW: "팔로알토", WMT: "월마트", COST: "코스트코", TGT: "타겟", ANT: "앤트로픽", "^IXIC": "나스닥", "^SOX": "반도체", "^KS11": "코스피", "^KQ11": "코스닥", "^GSPC": "S&P500", "^TNX": "미 10년물", "CL=F": "WTI 유가", NVDA: "엔비디아", "^VIX": "VIX", "KRW=X": "원/달러", "GC=F": "금", "@SAVE": "국내 적금", "@FED": "연준 기준금리", "@PF100": "🔥 공격 100%", "@PF70": "공격7 · 안전3", "@PF50": "공격5 · 안전5", "@PF30": "공격3 · 안전7", "@PF0": "🛡️ 안전 100%", TLT: "미 장기국채", "114820.KS": "한국 국채3년" };
const PS_WC = ["#dc2626", "#7c3aed", "#0891b2", "#ea580c", "#16a34a", "#db2777", "#2563eb", "#a16207"];
const PS_C = ["#2563eb", "#f59e0b", "#e11d48", "#10b981", "#7c3aed", "#0891b2", "#db2777", "#65a30d", "#ea580c"];
const psToday = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
// 흐름을 보려고 차트는 최소 1년 전부터: 첫 사건(큰 그림·정리는 오늘) 1년 전과 정해 둔 시작일 중 이른 쪽
// 지난 사건은 차트 위에 짧은 글씨로 (노란 점만 있으면 뭔지 모르니까)
const psShort = (t) => { t = String(t).replace(/^[▲▼⛰]\s*/, ""); return t.length > 14 ? t.slice(0, 13) + "…" : t; };
const psYr = (d) => (+d.slice(0, 4) - 1) + d.slice(4);
// 기간 직접 고르기 (주제마다, 이 브라우저에 기억): 고르면 그 기간 전체를 보여주고 사건 날짜로 자르지 않아요
const psRng = () => PSX.rng?.[PR.topic ?? PR.mode] || null;
const psWin = (st = psList()[PR.si]) => { const R = psRng(); if (R) return { from: R.from, to: R.to || psToday() }; if (PR.focus) return { from: "2026-01-01", to: psToday() }; { const S = psData(); if (S?.dash && S.zoom && PR.dsel != null && PR.topic != null) { const E = S.ev[PR.dsel]; return { from: E[6], to: E[7]?.to || psToday() }; } } const io = st?.e?.[4][PR.fi]?.[5]; if (io?.from) return { from: io.from, to: io.to || psToday() }; const f0 = (st?.e ? st.e[6] : psData()?.big?.from) || "2025-12-01", a = psYr(st?.e ? st.e[4][0][0] : psToday()); return { from: a < f0 ? a : f0, to: (st?.e?.[4][PR.fi]?.[4] ? null : st?.e?.[7]?.to) || psToday() }; };
const psR = (from) => { const d = (Date.parse(psToday()) - Date.parse(from)) / 864e5; return d > 3600 ? "max" : d > 1800 ? "10y" : d > 700 ? "5y" : d > 170 ? "2y" : "6mo"; };
const PS_RK = { "6mo": 1, "2y": 2, "5y": 3, "10y": 4, max: 5 }, psNeed = (s, r) => !PS.rows[s] || (PS_RK[PS.r[s]] || 0) < PS_RK[r];
const psOpt = (st) => (st?.e ? st.e[7] : psData()?.big) || {};
// 기준가(공모가 등)가 있으면 그 대비, 없으면 올해 대비
// 고른 기간이 있으면 그 기간 등락 (시작 전날 종가 → 끝날 종가)
const psRngRet = (s) => { const R = psRng(), r = PS.rows[s] || []; if (!R) return null; const a = r.filter((x) => x.d < R.from).at(-1) || r.find((x) => x.d >= R.from), b = r.filter((x) => x.d <= (R.to || psToday())).at(-1); return a && b ? (b.c / a.c - 1) * 100 : null; };
// 단위: 지수·달러지수 = pt, 금리 = %, 원/달러 = 원, 나머지는 통화
const psUnit = (s) => ["^TNX", "^IRX", "^FVX", "^TYX", "@FED"].includes(s) ? "%" : /^\^|DX-Y/.test(s) ? "pt" : s === "KRW=X" ? "원" : PS.cur[s] === "KRW" || /\.K[SQ]$/.test(s) ? "원" : "$";
const psUB = () => `<span class="ps-unit">${[["pct", "% 등락률"], ["px", "가격 ($·원·pt)"]].map(([k, n]) => `<button type="button" class="pill" data-psu="${k}" aria-pressed="${(PSX.unit || "pct") === k}">${n}</button>`).join("")}</span>`;
function psView(V) {
  const cap = V.cap ? `<div class="pv-cap">${esc(V.cap)}</div>` : "", tt = V.title ? `<div class="pv-t">${esc(V.title)}</div>` : "";
  if (V.type === "slide") return `<div class="pv-sl"><div class="pv-si">${esc(V.icon || "")}</div><div class="pv-sh">${esc(V.head)}</div>${Array.isArray(V.text) ? `<ul>${V.text.map((x) => Array.isArray(x) ? `<li>${esc(x[0])} <a class="pv-sa" href="${esc(x[1])}" target="_blank" rel="noopener">🔗 ${esc(x[1].replace(/^https?:\/\/(www\.)?/, "").split("/")[0])}</a></li>` : `<li>${esc(x)}</li>`).join("")}</ul>` : `<div class="pv-st">${esc(V.text || "")}</div>`}${V.n ? `<div class="pv-sn">${V.n} / ${V.of} · ← → 로 넘기기</div>` : ""}</div>`;
  if (V.type === "cards") return tt + `<div class="pv-cards">${V.rows.map(([k, v]) => `<div><b>${esc(k)}</b><span>${esc(v)}</span></div>`).join("")}</div>` + cap;
  if (V.type === "table") return tt + `<div class="pv-tw"><table class="pv-tb"><thead><tr>${V.head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${V.rows.map((r) => `<tr>${r.map((c, i) => { const n = typeof c === "number"; return `<td class="${n ? ud(c) + " n" : ""}">${n ? pct(c) : esc(c)}</td>`; }).join("")}</tr>`).join("")}</tbody></table></div>` + cap;
  if (V.type === "quotes") return tt + `<div class="pv-qs">${V.rows.map(([who, q, d, src]) => `<figure><blockquote>“${esc(q)}”</blockquote><figcaption><b>${esc(who)}</b>${d ? ` · ${esc(psMd(d))}` : ""}${src ? ` <small>${esc(src)}</small>` : ""}</figcaption></figure>`).join("")}</div>` + cap;
  if (V.type === "hello") { setTimeout(() => helloLoad()); return helloHtml(); }
  if (V.type === "etf") return etfHtml();
  if (V.type === "bt") return btHtml();
  if (V.type === "themes") { const mx = Math.max(...V.rows.flatMap((t) => t[3].map((r) => Math.abs(r[2])))), tm = Math.max(...V.rows.map((t) => Math.abs(t[2])));
    const bar = (v, m) => `<u><s class="${v >= 0 ? "up" : "dn"}" style="width:${Math.min(100, Math.abs(v) / m * 100)}%"></s></u>`;
    return tt + `<div class="pv-thr">${V.rows.map(([ic, n, av], i) => `<a href="#pvth${i}" class="pv-thb"><i>${i + 1}</i><span>${ic} ${esc(n)}</span>${bar(av, tm)}<em class="${ud(av)}">${pct(av)}</em></a>`).join("")}</div><div class="pv-thg">${V.rows.map(([ic, n, av, L], i) => `<div class="pv-thc" id="pvth${i}"><div class="pv-thh"><b>${i + 1}. ${ic} ${esc(n)}</b><em class="${ud(av)}">평균 ${pct(av)}</em></div>${L.map(([sy, nm, y, hi, hd, fh], k) => { PS_N[sy] ||= nm; return `<button type="button" class="pv-thr2" data-psfocus="${esc(sy)}" title="고점 ${pct(hi)} (${hd}) → 지금 고점 대비 ${pct(fh)}"><i>${k + 1}</i><b>${esc(nm)}</b>${bar(y, mx)}<em class="${ud(y)}">${pct(y)}</em></button>`; }).join("")}</div>`).join("")}</div>` + cap; }
  if (V.type === "rank") { const col = (L, up) => { const mx = Math.max(...L.map((r) => Math.abs(r[2]))); return `<div class="pv-rk"><div class="pv-rh">${up ? V.uh || `🚀 올해 폭등 TOP ${L.length}` : V.dh || `💥 올해 폭락 TOP ${L.length}`}</div>${L.map(([sy, n, y, hi, hd, fh], i) => { PS_N[sy] ||= n; return `<button type="button" class="pv-r" data-psfocus="${esc(sy)}"><i>${i + 1}</i><b>${esc(n)}</b><u><s class="${up ? "up" : "dn"}" style="width:${Math.abs(y) / mx * 100}%"></s></u><em class="${ud(y)}">${pct(y)}</em><small>고점 ${pct(hi)} → 지금 ${pct(fh)}</small></button>`; }).join("")}</div>`; };
    return tt + `<div class="pv-rks">${col(V.up, true)}${col(V.dn, false)}</div>` + cap; }
  return "";
}
// 빗각 · % 재기: 차트 위 SVG 층 (논리 인덱스 + 값으로 저장 → 다시 그려도 제자리)
const psChg = (a, b) => (PR.px ? b / a - 1 : (1 + b / 100) / (1 + a / 100) - 1) * 100;
function psLayer() {
  const el = $("prChart"), ch = PR.ch, sr = PR.sr0; if (!el) return; let sv = el.querySelector("svg.ps-svg");
  if (!ch || !sr) { sv?.remove(); return; }
  if (!sv) { sv = document.createElementNS("http://www.w3.org/2000/svg", "svg"); sv.setAttribute("class", "ps-svg"); el.style.position = "relative"; el.appendChild(sv);
    const pt = (e) => { const r = sv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, l = PR.ch.timeScale().coordinateToLogical(x), v = PR.sr0.coordinateToPrice(y); return l == null || v == null ? null : { l, v }; };
    sv.addEventListener("pointerdown", (e) => { if (!PR.tool) return; const p = pt(e); if (!p) return; sv.setPointerCapture(e.pointerId); PR.tmp = { k: PR.tool, a: p, b: p, pts: [p] }; psLayer(); });
    sv.addEventListener("pointermove", (e) => { if (!PR.tmp) return; const p = pt(e); if (p) { PR.tmp.b = p; if (PR.tmp.k === "brush") PR.tmp.pts.push(p); psLayer(); } });
    sv.addEventListener("pointerup", () => { if (!PR.tmp) return; const d = PR.tmp; PR.tmp = null; if (d.k === "brush" ? d.pts.length > 1 : Math.abs(d.b.l - d.a.l) > 0.5 || d.a.v !== d.b.v) { if (d.k !== "brush") delete d.pts; (PR.draws ||= []).push(d); } psLayer(); });
    if (!el._ro) { el._ro = new ResizeObserver(() => psLayer()); el._ro.observe(el); } }
  if (!el._zl) { el._zl = 1; let z0 = null; const rx = (e) => e.clientX - el.getBoundingClientRect().left;
    el.addEventListener("pointerdown", (e) => { if (PR.tool || !PR.sr0 || e.button !== 0) return; z0 = rx(e); PR.zr = null; });
    el.addEventListener("pointermove", (e) => { if (z0 == null) return; const x = rx(e); if (Math.abs(x - z0) > 6) { PR.zr = [z0, x]; psLayer(); } });
    const end = (e) => { if (z0 == null) return; const x = rx(e), a = z0; z0 = null; PR.zr = null; const ts = PR.ch?.timeScale(); if (!ts) return psLayer();
      if (x - a > 12) { const l1 = ts.coordinateToLogical(a), l2 = ts.coordinateToLogical(x); if (l1 != null && l2 != null) ts.setVisibleLogicalRange({ from: l1, to: l2 }); }
      else if (a - x > 12) ts.fitContent();
      psLayer(); };
    el.addEventListener("pointerup", end); el.addEventListener("pointerleave", (e) => { if (z0 != null) end(e); }); }
  if (el._ch !== ch) { el._ch = ch; ch.timeScale().subscribeVisibleLogicalRangeChange(() => psLayer()); }
  sv.style.pointerEvents = PR.tool ? "auto" : "none"; sv.style.cursor = PR.tool ? "crosshair" : "";
  const ts = ch.timeScale(), W = el.clientWidth - (ch.priceScale("right").width?.() || 0);
  const X = (l) => ts.logicalToCoordinate(l), Y = (v) => sr.priceToCoordinate(v);
  const zr = PR.zr ? (() => { const [a, b] = PR.zr, f = b > a; return `<rect x="${Math.min(a, b)}" y="0" width="${Math.abs(b - a)}" height="100%" fill="${f ? "#2563eb" : "#e11d48"}" fill-opacity=".1" stroke="${f ? "#2563eb" : "#e11d48"}" stroke-dasharray="4 3"/><text x="${(a + b) / 2}" y="22" text-anchor="middle" font-size="13" font-weight="800" fill="${f ? "#2563eb" : "#e11d48"}">${f ? "🔍 이 구간 확대" : "↩ 전체로"}</text>`; })() : "";
  sv.innerHTML = zr + [...(PR.draws || []), ...(PR.tmp ? [PR.tmp] : [])].map((d) => {
    if (d.k === "brush") { const P = d.pts.map((q) => [X(q.l), Y(q.v)]).filter(([x, y]) => x != null && y != null); return P.length > 1 ? `<polyline points="${P.map((q) => q.join(",")).join(" ")}" fill="none" stroke="#e11d48" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>` : ""; }
    const x1 = X(d.a.l), y1 = Y(d.a.v), x2 = X(d.b.l), y2 = Y(d.b.v); if ([x1, y1, x2, y2].some((z) => z == null)) return "";
    const c = psChg(d.a.v, d.b.v), up = c >= 0, col = up ? "#e11d48" : "#2563eb", n = Math.round(Math.abs(d.b.l - d.a.l)), lab = `${c >= 0 ? "+" : ""}${c.toFixed(1)}% · ${n}거래일`;
    if (d.k === "measure") { const x = Math.min(x1, x2), y = Math.min(y1, y2), w = Math.abs(x2 - x1), h = Math.abs(y2 - y1);
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${col}" fill-opacity=".12" stroke="${col}" stroke-dasharray="4 3"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="2"/><g transform="translate(${x + w / 2},${up ? y - 8 : y + h + 22})"><rect x="-62" y="-16" width="124" height="22" rx="6" fill="${col}"/><text text-anchor="middle" y="0" fill="#fff" font-size="13" font-weight="800">${lab}</text></g>`; }
    const k = x2 === x1 ? 0 : (y2 - y1) / (x2 - x1), xe = W, ye = y2 + k * (xe - x2);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#7c3aed" stroke-width="2.5"/>${x2 < xe && x2 !== x1 ? `<line x1="${x2}" y1="${y2}" x2="${xe}" y2="${ye}" stroke="#7c3aed" stroke-width="1.5" stroke-dasharray="6 4" opacity=".7"/>` : ""}<circle cx="${x1}" cy="${y1}" r="4" fill="#7c3aed"/><circle cx="${x2}" cy="${y2}" r="4" fill="#7c3aed"/><g transform="translate(${x2 + 6},${y2 - 8})"><rect x="0" y="-15" width="122" height="21" rx="6" fill="#7c3aed"/><text x="61" y="0" text-anchor="middle" fill="#fff" font-size="12.5" font-weight="800">${lab}</text></g>`;
  }).join("");
}
const psNum = (s, v) => { const u = psUnit(s), n = Math.abs(v) >= 1000 ? Math.round(v).toLocaleString() : (+v.toFixed(2)).toLocaleString(); return u === "$" ? "$" + n : u === "%" ? n + "%" : n + u; };
const psRet = (s, b) => { if (psRng()) return psRngRet(s); if (b == null) return psYtd(s); const l = (PS.rows[s] || []).at(-1); return l ? (l.c / b - 1) * 100 : null; };
const psYtd = (s) => { const r = PS.rows[s] || [], b = r.filter((x) => x.d < psToday().slice(0, 4) + "-01-01").at(-1), l = r.at(-1); return b && l ? (l.c / b.c - 1) * 100 : null; };
// 국내 적금(@SAVE): 가격이 없어서 그해 은행 예·적금 평균 금리(대략, 한국은행 저축성수신 기준)로 이자가 쌓이는 선을 만든다
const SAVE_R = { 2015: 1.7, 2016: 1.5, 2017: 1.6, 2018: 1.9, 2019: 1.7, 2020: 1.0, 2021: 1.1, 2022: 2.8, 2023: 3.7, 2024: 3.5, 2025: 2.6, 2026: 3.1 };
function saveRows() {
  const out = [], end = psToday(); let c = 100, d = new Date(Date.UTC(2015, 0, 1));
  for (;;) { const k = d.toISOString().slice(0, 10); if (k > end) break; const wd = d.getUTCDay(); if (wd && wd < 6) out.push({ d: k, c: Math.round(c * 1e4) / 1e4 }); c *= 1 + (SAVE_R[d.getUTCFullYear()] ?? 3.1) / 100 / 365; d = new Date(d.getTime() + 864e5); }
  return out;
}
// 연준 기준금리(@FED): 목표 범위 윗값, 연준 발표 날짜 기준 계단 선
const FED_CH = [["2008-12-16", 0.25], ["2015-12-16", 0.5], ["2016-12-14", 0.75], ["2017-03-15", 1], ["2017-06-14", 1.25], ["2017-12-13", 1.5], ["2018-03-21", 1.75], ["2018-06-13", 2], ["2018-09-26", 2.25], ["2018-12-19", 2.5], ["2019-07-31", 2.25], ["2019-09-18", 2], ["2019-10-30", 1.75], ["2020-03-03", 1.25], ["2020-03-15", 0.25], ["2022-03-16", 0.5], ["2022-05-04", 1], ["2022-06-15", 1.75], ["2022-07-27", 2.5], ["2022-09-21", 3.25], ["2022-11-02", 4], ["2022-12-14", 4.5], ["2023-02-01", 4.75], ["2023-03-22", 5], ["2023-05-03", 5.25], ["2023-07-26", 5.5], ["2024-09-18", 5], ["2024-11-07", 4.75], ["2024-12-18", 4.5], ["2025-09-17", 4.25], ["2025-10-29", 4], ["2025-12-10", 3.75], ["2026-09-16", 4], ["2026-12-09", 4.25]];
function fedRows() { const out = [], end = psToday(); let d = new Date(Date.UTC(2008, 11, 16)), k = 0;
  for (;;) { const s = d.toISOString().slice(0, 10); if (s > end) break; while (k + 1 < FED_CH.length && FED_CH[k + 1][0] <= s) k++; const wd = d.getUTCDay(); if (wd && wd < 6) out.push({ d: s, c: FED_CH[k][1] }); d = new Date(d.getTime() + 864e5); } return out; }
async function psLoad(sy, r) {
  if (sy.includes("@FED") && !PS.rows["@FED"]) { PS.rows["@FED"] = fedRows(); PS.r["@FED"] = "max"; PS.cur["@FED"] = "USD"; }
  sy.forEach((x) => { if (/^@PF/.test(x) && !PS.rows[x] && window.PFROWS?.[x]) { PS.rows[x] = PFROWS[x].map(([d, c]) => ({ d, c })); PS.r[x] = "max"; PS.cur[x] = "KRW"; } });
  if (sy.includes("@SAVE") && !PS.rows["@SAVE"]) { PS.rows["@SAVE"] = saveRows(); PS.r["@SAVE"] = "max"; PS.cur["@SAVE"] = "KRW"; }
  const one = (s) => { const k = s + r; if (!PS.load[k]) PS.load[k] = api("op=chart&s=" + encodeURIComponent(s) + "&r=" + r).then((j) => { if (!PS.rows[s] || (j.rows || []).length >= PS.rows[s].length) { PS.rows[s] = j.rows || []; PS.r[s] = r; PS.cur[s] = j.cur || ""; } }).catch(() => { PS.rows[s] = PS.rows[s] || []; }); return PS.load[k]; };
  await Promise.all(sy.filter((s) => psNeed(s, r)).map(one)); }
// 같이 볼 종목: 단계마다 검색해서 더하고(✕로 빼기), 선은 눌러서 끄고 켜기. 이 브라우저에 기억
const psKey = () => `${PR.topic ?? PR.mode}|${PR.si}`;
const PSX = (() => { try { return JSON.parse(localStorage.getItem("ps-x") || "{}"); } catch { return {}; } })(); PSX.add ||= {}; PSX.off ||= {}; PSX.nm ||= {};
Object.assign(PS_N, PSX.nm);
const psSave = () => { try { localStorage.setItem("ps-x", JSON.stringify(PSX)); } catch {} };
// 지수 이름은 헷갈리지 않게 정확히
Object.assign(PS_N, { "^IRX": "3개월 국채 금리 (≈기준금리)", "^SOX": "필라델피아 반도체 지수", "^IXIC": "나스닥 지수", "^GSPC": "S&P500 지수", "^KS11": "코스피 지수", "^KQ11": "코스닥 지수", "^TNX": "미 10년물 금리", "KRW=X": "원/달러 환율", "^VIX": "VIX 공포지수", "^DJI": "다우 지수", "^RUT": "러셀2000 지수" });
const psRec = () => { const T = window.PTOPICS?.[PR.topic], R = T && window.PTREC?.[T.id]; if (!R) return []; const st = psList()[PR.si]; return (st?.e ? R[PR.si - 1] : R.big) || []; };
const psSel = () => { const S = psData(); return S?.dash && PR.topic != null && PR.dsel != null ? S.ev[PR.dsel] : null; };
const psPX = () => PSX.unit === "px" || !!psDC()?.[2] || !!(PR.topic != null && !psList()[PR.si]?.e && psData()?.big?.px) || !!(psData()?.swap && psSel()?.[7]?.px) || !!(PR.topic != null && psList()[PR.si]?.e?.[4][PR.fi]?.[5]?.px);
const psDC = () => psSel()?.[7]?.charts?.[PR.dchart];
const psSy = (st) => PR.focus ? [PR.focus] : psDC() && !st.e ? [...psDC()[1], ...(PSX.add[psKey()] || [])] : psData()?.swap && psSel() && !st.e ? [...psSel()[3], ...(PSX.add[psKey()] || [])] : [...((st.e ? st.e[4][PR.fi]?.[5]?.sy || st.e[3] : psData().big.sy) || ["^IXIC", "^SOX", "^KS11", "^KQ11"]), ...(PSX.add[psKey()] || [])];
function psGo(si, fi = 0) {
  const L = psList(); if (!L.length) return; si = Math.max(0, Math.min(L.length - 1, si)); const st = L[si]; fi = st.e ? Math.max(0, Math.min(st.e[4].length - 1, fi)) : 0;
  PR.si = si; PR.fi = fi; PR.whoSel = null; PR.focus = null; PR.dsel = null; PR.dslide = null; PR.dchart = null; PR.dmark = null; PR.draws = []; { const S0 = psData(); if (S0?.dash && PR.topic != null && S0.ev.length === 1) PR.dsel = 0; } const it = st.e?.[4][fi]; PS.cut = it ? (it[5] ? null : it[0]) : null;
  if (PR.topic != null) { psDraw(); return psChart(); }
  const d = it ? MON.days.find((x) => x >= it[0]) || MON.days.at(-1) : MON.days.at(-1);
  if (!it || it[0] < MON.days[0] || it[0] > MON.days.at(-1) || d === MON.sel) { presDraw(true); } else monDay(d);
}
function psMove(dir) {
  { const SL = psSel()?.[7]?.slides; if (SL && PR.dslide != null) { const k = PR.dslide + dir; PR.dslide = k >= SL.length ? null : Math.max(0, k); psDraw(); return psChart(); } if (SL && dir < 0 && PR.dslide == null) { PR.dslide = SL.length - 1; psDraw(); return psChart(); } } const L = psList(), st = L[PR.si]; const n = st?.e ? st.e[4].length : 1; const f = PR.fi + dir;
  if (f >= 0 && f < n) return psGo(PR.si, f); const ns = PR.si + dir; if (ns < 0 || ns >= L.length) return; const nx = L[ns]; psGo(ns, dir > 0 ? 0 : (nx.e ? nx.e[4].length - 1 : 0)); }
const psMd = (d) => `${d.slice(0, 4) !== psToday().slice(0, 4) ? `'${d.slice(2, 4)}.` : ""}${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
function psDraw() {
  const S = psData(), L = psList(), st = L[PR.si];
  $("prSb").innerHTML = `<button type="button" class="btn g s" data-psm="-1">◀</button>` + L.map((x, i) => `<button type="button" class="pill ps-p${i === PR.si ? " on" : ""}" data-psi="${i}">${x.k === "big" ? "🗺️ 큰 그림" : x.k === "end" ? "✅ 정리" : `${x.e[0]} ${esc(x.e[1])}`}</button>`).join("") + `<button type="button" class="btn y s" data-psm="1">다음 ▶</button>`;
  $("prSb").hidden = !!(S.dash && PR.topic != null);
  $("prSb").querySelector(".ps-p.on")?.scrollIntoView({ block: "nearest", inline: "center" });
  const TH = PR.mode === "theme", yr = psToday().slice(0, 4);
  const tl = (!psRng() && S.big.tiles) || (S.big.sy || []).slice(0, S.big.tn || 4).map((x) => [PS_N[x] || x, psRet(x, S.big.base?.[x]), x]);
  const RG = psRng(), rgCap = RG ? `고른 기간 ${psMd(RG.from)} ~ ${RG.to ? psMd(RG.to) : "오늘"}` : null;
  const tiles = `<div class="ps-cap">${esc(rgCap || S.big.cap || `${yr}년 (오늘까지)`)}</div><div class="ps-res" id="psRes">${tl.map(([n, v, x]) => x === "@FED" ? `<div><small>${esc(n)} 지금</small><b>${(PS.rows["@FED"] || fedRows()).at(-1).c.toFixed(2)}%</b></div>` : `<div><small>${esc(n)}</small><b class="${ud(v)}">${v == null ? "…" : pct(v)}</b></div>`).join("")}</div>`;
  let h = "";
  if (st.k === "big") {
    $("prD").textContent = `${+psToday().slice(5, 7)}/${+psToday().slice(8, 10)} 기준`; $("prH").textContent = PR.topic != null ? `${S.icon} ${S.name}${S.dash || !S.ev.length ? "" : ` · ${S.ev.length}단계`}` : TH ? `업종 테마 ${S.ev.length}개` : `지금 참고할 큰 흐름 ${S.ev.length}개`;
    const avg = (e) => { const v = e[3].map(psYtd).filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }, mx = Math.max(10, ...S.ev.map((e) => Math.abs(avg(e) || 0)));
    h = `<div class="ps-h"><span class="ps-i">${PR.topic != null ? S.icon : TH ? "🎨" : "🗺️"}</span><b>${PR.topic != null ? esc(S.name) : TH ? `테마별 ${yr}년` : "큰 흐름"}</b></div>${TH ? "" : tiles}
    <div class="ps-evs${TH ? " th" : ""}${S.dash ? " dash" : ""}">${S.ev.map((e, i) => { const v = TH ? avg(e) : null; return (S.dash ? `<button type="button" class="ps-ev${PR.dsel === i ? " on" : ""}" data-psds="${i}">` : `<button type="button" class="ps-ev" data-psi="${i + 1}">`) + `<span>${e[0]}</span><b>${esc(e[1])}</b>${TH ? `<i class="ps-bar2"><u class="${v >= 0 ? "up" : "dn"}" style="width:${v == null ? 0 : Math.abs(v) / mx * 100}%"></u></i><em class="${ud(v)}">${v == null ? "…" : pct(v)}</em>` : ""}</button>`; }).join("")}</div>${S.dash && PR.dsel != null ? (() => { const E = S.ev[PR.dsel]; return `${E[7]?.slides || E[7]?.charts ? `<div class="ps-sln">${E[7].slides ? `<b>📖 ${esc(E[1])} 설명</b>${E[7].slides.map((v, k) => `<button type="button" class="pill" data-psdsl="${k}" aria-pressed="${PR.dslide === k}" title="${esc(v.head)}">${k + 1}. ${esc(v.icon || "")} ${esc(v.head)}</button>`).join("")}` : ""}${E[7].charts ? `<b>📈 차트로 보기</b>${E[7].charts.map((c, k) => `<button type="button" class="pill" data-psdsl="c${k}" aria-pressed="${PR.dslide == null && PR.dchart === k}">${esc(c[0])}</button>`).join("")}` : `<button type="button" class="pill" data-psdsl="c" aria-pressed="${PR.dslide == null}">📈 차트 보기</button>`}</div>` : ""}${E[7]?.pts ? `<div class="ps-pts2"><div class="ps-nh">${E[0]} ${esc(E[1])} 올해 할 말</div>${E[7].pts.map(([ic, h, t]) => `<div><span>${ic}</span><p><b>${esc(h)}</b>${esc(t)}</p></div>`).join("")}</div>` : ""}<div class="ps-news"><div class="ps-nh">${E[0]} ${esc(E[1])} 주요 날짜</div>${E[4].map((x, k) => `<button type="button" class="ps-nw${k === PR.dmark ? " on" : ""}${/^▲/.test(x[1]) ? " up" : /^▼/.test(x[1]) ? " dn" : ""}" data-psdm="${k}"><em>${psMd(x[0])}</em><span><b>${esc(x[1])}</b>${x[2] ? `<i>${esc(x[2])}</i>` : ""}${x[3] ? `<small>${esc(x[3])}</small>` : ""}</span></button>`).join("")}${E[5] ? `<div class="ps-now">⏳ ${esc(E[5])}</div>` : ""}</div>`; })() : ""}
    ${S.dash && PR.dsel != null ? "" : `<div class="ps-big">${esc(S.big.say)}</div>`}`;
  } else if (st.k === "end") { const E = S.end;
    $("prD").textContent = "정리"; $("prH").textContent = "배운 것과 앞으로 볼 것";
    h = `<div class="ps-h"><span class="ps-i">✅</span><b>배운 것</b></div><div class="ps-pts">${E.learn.map((t, i) => `<div><b>${"①②③④⑤"[i]}</b> ${esc(t)}</div>`).join("")}</div>${tiles}
    <div class="ps-h sm"><span class="ps-i">📅</span><b>앞으로 볼 것</b></div><div class="ps-dec">${E.dec.map(([d, t]) => `<div><em>${esc(d)}</em> ${esc(t)}</div>`).join("")}</div>`;
  } else { const e = st.e, it = e[4][PR.fi], G = PR.topic != null ? null : prGuide(it[0]), say = it[2] || G?.say || "";
    $("prD").textContent = psMd(it[0]); $("prH").textContent = `${e[0]} ${e[1]}`;
    h = `<div class="ps-h"><span class="ps-i">${e[0]}</span><div><small>${PR.topic != null ? "단계" : PR.mode === "theme" ? "테마" : "흐름"} ${PR.si}/${S.ev.length}</small><b>${esc(e[1])}</b></div></div>
    <div class="ps-q">${esc(e[2])}</div>${e[7]?.ex ? `<div class="ps-ex">${e[7].ex.map(([k, v]) => `<div><b>${esc(k)}</b><span>${esc(v)}</span></div>`).join("")}</div>` : ""}${RG ? `<div class="ps-ytd">${psSy(st).map((x) => { const v = psRngRet(x); return `<span>${esc(PS_N[x] || x)} <b class="${ud(v)}">${v == null ? "…" : pct(v)}</b></span>`; }).join("")}<small>${esc(rgCap)}</small></div>` : ""}${PR.mode === "theme" ? `<div class="ps-ytd">${e[3].map((x) => { const v = psYtd(x); return `<span>${esc(PS_N[x] || x)} <b class="${ud(v)}">${v == null ? "…" : pct(v)}</b></span>`; }).join("")}<small>${yr}년</small></div>` : ""}
    <div class="ps-fl">${e[4].map((x, i) => `<button type="button" class="ps-f${/^▲/.test(x[1]) ? " up" : /^▼/.test(x[1]) ? " dn" : ""}${i === PR.fi ? " on" : ""}${i < PR.fi ? " done" : ""}" data-psf="${i}"><em>${psMd(x[0])}</em>${esc(x[1])}</button>`).join("")}</div>
    <div class="ps-big"><b>${esc(it[1])}</b>${say ? `<span>${esc(say)}</span>` : ""}${it[3] ? `<small class="ps-src">출처 · ${esc(it[3])}</small>` : ""}</div>
    ${it[5]?.who ? (() => { const W = it[5].who, nm = [...new Set(W.map((r) => r[0]))], off = PR.whoOff || new Set(); return `<div class="ps-who"><div class="ps-whoc">${nm.map((x, i) => `<button type="button" class="pill" data-pswho="${esc(x)}" aria-pressed="${!off.has(x)}" style="--wc:${PS_WC[i % PS_WC.length]}">● ${esc(x)}</button>`).join("")}<button type="button" class="pill" data-pswho="*">${off.size ? "모두 켜기" : "모두 끄기"}</button></div>${W.map((r, i) => off.has(r[0]) ? "" : `<button type="button" class="ps-whoq${PR.whoSel === i ? " on" : ""}" data-pswq="${i}" style="--wc:${PS_WC[nm.indexOf(r[0]) % PS_WC.length]}"><em>${psMd(r[2])}</em><b>${esc(r[0])}</b><span>“${esc(r[1])}”</span>${r[3] ? `<small>${esc(r[3])}</small>` : ""}<i>그 뒤 지금까지 · <span data-pswr="${i}">…</span></i></button>`).join("")}</div>`; })() : ""}
    ${PR.fi === e[4].length - 1 && !it[4] ? `<div class="ps-now">⏳ ${esc(e[5])}</div>` : ""}`;
  }
  $("prStep").innerHTML = h;
}
async function psChart() {
  if (PR.topic != null && $("prView")) { const st0 = psList()[PR.si], V = PR.focus ? null : st0?.e ? st0.e[4][PR.fi]?.[5]?.view : (psSel()?.[7]?.slides && PR.dslide != null ? psSel()[7].slides[PR.dslide] : psData()?.big?.view);
    ["prRng", "prLeg", "prChart"].forEach((id) => { if ($(id)) $(id).hidden = !!V; }); $("prView").hidden = !V; document.querySelector("#pres .pr-main")?.classList.toggle("full", !!V?.full);
    if (V) { PR.ch?.remove?.(); PR.ch = null; $("prView").innerHTML = psView(V); if (V.type === "bt") btRun(); if (V.type === "etf") etfRun(); styleWho(); return; } }
  const el = $("prChart"); if (!el || !window.LightweightCharts) return; const st = psList()[PR.si], sy = psSy(st), key = PR.si + "|" + PR.fi;
  const w0 = psWin(st), r = psR(w0.from), need = st.k === "big" ? [...new Set([...sy, ...psData().ev.flatMap((e) => (PR.mode === "theme" ? e[3] : []))])] : sy;
  if (need.some((s) => psNeed(s, r))) { $("prLeg").innerHTML = `<span class="note">차트 불러오는 중…</span>`;
    await psLoad(need, r); if (PR.si + "|" + PR.fi !== key || !PR.open) return; if (st.k === "big" || PR.mode === "theme") psDraw(); }
  PR.ch?.remove?.(); el.innerHTML = "";
  const dk = getComputedStyle(document.documentElement).getPropertyValue("--ink").trim().toLowerCase() === "#e8ecf1", w = psWin(), cut = psRng() ? null : PS.cut;
  const ch = lwChart(el, { autoSize: true, layout: { background: { color: "transparent" }, textColor: dk ? "#cbd5e1" : "#374151", fontSize: 14 }, grid: { vertLines: { visible: false }, horzLines: { color: dk ? "#2d3440" : "#eef0f3" } }, timeScale: { borderVisible: false, minBarSpacing: 0.05 }, rightPriceScale: { borderVisible: false }, handleScroll: false, handleScale: false });
  if (psPX()) ch.applyOptions({ leftPriceScale: { visible: true, borderVisible: false } });
  PR.ch = ch; let leg = "", HL = "", NS = 0; const items = st.e ? st.e[4] : [], SR = [];
  sy.forEach((s, i) => { const all = PS.rows[s] || [], rows = all.filter((r) => r.d >= w.from && r.d <= w.to); if (!rows.length) return;
    const pre = all.filter((r) => r.d < w.from).at(-1), ob = psOpt(st).base?.[s], d0 = psOpt(st).base && st.e?.[4][0][0], at0 = d0 && all.filter((r) => r.d <= d0).at(-1), base = ob || at0?.c || (pre || rows[0]).c, col = PS_C[i % PS_C.length];
    const PX = psPX(), data = rows.map((r) => ({ time: r.d, value: PX ? r.c : Math.round((r.c / base - 1) * 10000) / 100 }));
    const hi = data.reduce((m, x) => (x.value > m.value ? x : m), data[0]), lo = data.reduce((m, x) => (x.value < m.value ? x : m), data[0]);
    const hp = (x) => (PX ? x.value / base - 1 : x.value / 100) * 100, hv = (x) => psNum(s, PX ? x.value : base * (1 + x.value / 100));
    HL += `<div><b style="color:${col}">● ${esc(PS_N[s] || s)}</b> <span>최고 <em class="up">${hv(hi)}</em> <small>${pct(hp(hi))} · ${psMd(hi.time)}</small></span> <span>최저 <em class="dn">${hv(lo)}</em> <small>${pct(hp(lo))} · ${psMd(lo.time)}</small></span> <span>최고→최저 <em>${pct(((1 + hp(lo) / 100) / (1 + hp(hi) / 100) - 1) * 100)}</em></span></div>`;
    const off = (PSX.off[psKey()] || []).includes(s), mine = (PSX.add[psKey()] || []).includes(s);
    const at = cut ? rows.filter((r) => r.d <= cut).at(-1) : rows.at(-1), v = at ? (at.c / base - 1) * 100 : null;
    leg += `<span class="pill ps-lg${off ? " off" : ""}" style="border-color:${col}"><button type="button" data-pson="${esc(s)}" title="눌러서 끄기·켜기"><span style="color:${col}">●</span> ${esc(PS_N[s] || s)} ${(PX || s === "^TNX") && at ? `<b>${psNum(s, at.c)}</b> ` : ""}${v == null || s === "@FED" ? "" : `<span class="${ud(v)}">${pct(v)}</span>`}</button>${mine ? `<button type="button" data-psdel="${esc(s)}" title="빼기">✕</button>` : ""}</span>`;
    if (off) return;
    const sid = !PX || psDC()?.[2] ? "right" : NS === 0 ? "right" : NS === 1 ? "left" : "o" + i; NS++;
    const sr = ch.addLineSeries({ color: col, lineWidth: i ? 2 : 4, priceLineVisible: false, lastValueVisible: true, title: PS_N[s] || s, priceScaleId: sid, priceFormat: { type: "custom", formatter: (v) => (PX ? psNum(s, v) : (v > 0 ? "+" : "") + v.toFixed(1) + "%"), minMove: 0.01 } });
    sr.setData(cut ? data.map((v) => (v.time <= cut ? v : { time: v.time })) : data);
    SR.push({ sr, s, ds: data.map((x) => x.time) });
  });
  // 사건 표시: 그날 데이터가 있는 첫 선(대표 종목 우선)에. 지난 사건은 짧은 글씨, 지금 사건은 빨간 화살표 + 제목
  const mk = SR.map(() => []);
  if (psData()?.dash && st.k === "big" && PR.dsel != null) { const E = psData().ev[PR.dsel], o = SR.find((z) => z.s === E[3][0]) || SR[0], j = SR.indexOf(o);
    if (o) E[4].forEach((x, k) => { const t = o.ds.find((z) => z >= x[0]); if (!t || x[0] < w.from || x[0] > w.to) return; const on = k === PR.dmark;
      if (!on) return; mk[j].push({ time: t, position: on || k % 2 === 0 ? "aboveBar" : "belowBar", color: on ? "#e11d48" : "#b7791f", shape: on ? "arrowDown" : "circle", text: on ? `${psMd(x[0])} ${x[1]}` : psShort(x[1]) }); }); }
  const WHO = items[PR.fi]?.[5]?.who; PR.whoOff ||= new Set();
  if (WHO && SR[0]) { const nm = [...new Set(WHO.map((r) => r[0]))], o = SR.find((z) => z.s === "^SOX") || SR[0], j = SR.indexOf(o); let n = 0;
    WHO.forEach((r, i) => { if (PR.whoOff.has(r[0]) || r[2] < w.from || r[2] > w.to) return; const t = o.ds.find((z) => z >= r[2]); if (!t) return; const on = PR.whoSel === i, up = n++ % 2 === 0;
      mk[j].push({ time: t, position: up ? "aboveBar" : "belowBar", color: on ? (css("--ink") || "#111") : PS_WC[nm.indexOf(r[0]) % PS_WC.length], shape: up ? "arrowDown" : "arrowUp", size: on ? 2 : 1, text: (on ? `${psMd(r[2])} ` : "") + r[0].replace(/\s*\(.*\)/, "") }); });
    const after = (sy, d) => { const R = PS.rows[sy] || [], a = R.find((x) => x.d >= d), b = R.at(-1); return a && b ? (b.c / a.c - 1) * 100 : null; };
    document.querySelectorAll("[data-pswr]").forEach((el) => { const r = WHO[+el.dataset.pswr]; el.innerHTML = [["^GSPC", "S&P"], ["^SOX", "반도체"]].map(([x, l]) => { const v = after(x, r[2]); return `${l} <b class="${ud(v)}">${v == null ? "…" : pct(v)}</b>`; }).join(" · "); }); }
  if (!WHO) items.forEach((x, k) => { if (x[5]?.view || (k > PR.fi && !psRng()) || x[0] < w.from || x[0] > w.to) return; const j = SR.findIndex((o) => o.ds[0] <= x[0] && o.ds.at(-1) >= x[0]); const o = SR[j < 0 ? 0 : j]; if (!o) return;
    const t = o.ds.find((z) => z >= x[0]); if (!t || (cut && t > cut && k !== PR.fi)) return;
    mk[SR.indexOf(o)].push({ time: t, position: k === PR.fi || (PR.fi - k) % 2 === 0 ? "aboveBar" : "belowBar", color: k === PR.fi ? "#e11d48" : "#b7791f", shape: k === PR.fi ? "arrowDown" : "circle", text: k === PR.fi ? (x[5]?.end ? x[5].st || "🎅 산타 시작" : x[1]) : psShort(x[1]) }); });
  { const io = items[PR.fi]?.[5]; if (io?.end && SR[0]) { const t = SR[0].ds.find((z) => z >= io.end); if (t) mk[0].push({ time: t, position: "aboveBar", color: "#16a34a", shape: "arrowDown", text: io.endt || "🏁 산타 끝" }); } }
  if (PR.focus && SR[0]) { const rows = (PS.rows[PR.focus] || []).filter((r) => r.d >= w.from), b0 = (PS.rows[PR.focus] || []).filter((r) => r.d < w.from).at(-1)?.c || rows[0]?.c;
    if (rows.length) { const hi = rows.reduce((m, r) => (r.c > m.c ? r : m)), lo = rows.reduce((m, r) => (r.c < m.c ? r : m)), now = rows.at(-1);
      mk[0].push({ time: hi.d, position: "aboveBar", color: "#e11d48", shape: "arrowDown", text: `⛰ 고점 ${pct((hi.c / b0 - 1) * 100)} (${psMd(hi.d)})` }, { time: lo.d, position: "belowBar", color: "#2563eb", shape: "arrowUp", text: `최저 ${pct((lo.c / b0 - 1) * 100)}` });
      PR.fstat = `<div class="ps-fst"><button type="button" class="pill" data-psfocus="">← 순위로</button><b>${esc(PS_N[PR.focus] || PR.focus)}</b><span>올해 <em class="${ud(now.c / b0 - 1)}">${pct((now.c / b0 - 1) * 100)}</em></span><span>고점 <em class="up">${pct((hi.c / b0 - 1) * 100)}</em> <small>${psMd(hi.d)}</small></span><span>고점 대비 지금 <em class="dn">${pct((now.c / hi.c - 1) * 100)}</em></span><span>최저 <em class="${ud(lo.c / b0 - 1)}">${pct((lo.c / b0 - 1) * 100)}</em> <small>${psMd(lo.d)}</small></span></div>`; } }
  SR.forEach((o, j) => o.sr.setMarkers(mk[j].sort((a, b) => (a.time < b.time ? -1 : 1))));
  leg += `<span class="note" style="margin:0">${psOpt(st).base ? "공모가 대비" : psMd(w.from) + " 대비"} · ${w.to < psToday() ? psMd(w.to) + "까지" : "오늘까지"}</span>`;
  const R = psRng(), tp = PR.topic ?? PR.mode;
  if ($("prRng")) $("prRng").innerHTML = `📅 <input type="date" id="psF" value="${w.from}" max="${psToday()}"> ~ <input type="date" id="psT" value="${w.to}" max="${psToday()}">${[["1y", "1년"], ["3y", "3년"], ["5y", "5년"], ["ytd", "올해"]].map(([k, n]) => `<button type="button" class="pill" data-psr="${k}">${n}</button>`).join("")}${R ? `<button type="button" class="pill" data-psr="x">↺ 원래대로</button>` : ""}<span class="ps-unit">${[["pct", "% 등락률"], ["px", "가격 ($·원·pt)"]].map(([k, n]) => `<button type="button" class="pill" data-psu="${k}" aria-pressed="${(PSX.unit || "pct") === k}">${n}</button>`).join("")}</span><span class="ps-tools">${[["none", "✋ 기본"], ["line", "╱ 빗각"], ["measure", "📏 % 재기"], ["brush", "🖌️ 브러쉬"], ["clear", "🧹"]].map(([k, n], i) => `<button type="button" class="pill" data-pstool="${k}" aria-pressed="${k === "clear" ? false : (PR.tool || "none") === k}" title="단축키 ${i + 1}${k === "clear" ? " · 그린 것 지우기" : ""}"><kbd>${i + 1}</kbd> ${n}</button>`).join("")}</span>`;
  { let hb = $("psHL"); if (!hb && $("prStep")) { hb = document.createElement("div"); hb.id = "psHL"; $("prStep").appendChild(hb); } if (hb) hb.innerHTML = HL ? `<details class="ps-hl ps-hlr"${R ? " open" : ""}><summary>↕ 기간 최고·최저</summary>${HL}</details>` : ""; }
  styleWho();
  PR.sr0 = SR[0]?.sr || null; PR.px = psPX(); psLayer();
  $("prLeg").innerHTML = (PR.focus ? PR.fstat || "" : "") + ($("prRng") ? "" : psUB()) + leg + `<span class="ps-addw"><input id="psAdd" placeholder="+ 같이 볼 종목 검색" autocomplete="off"><span id="psAddL" class="ps-addl"></span></span>${(() => { const have = new Set(sy), R = psRec().filter(([x]) => !have.has(x)); return R.length ? `<div class="ps-rec"><b>👀 같이 보면 좋은</b>${R.map(([x, n, why]) => `<button type="button" class="pill" data-psadd="${esc(x)}" data-psn="${esc(n)}" title="${esc(why)}">+ ${esc(n)} <small>${esc(why)}</small></button>`).join("")}</div>` : ""; })()}`; ch.timeScale().fitContent();
}
async function psFind(q) {
  const L = $("psAddL"); if (!L) return; L.innerHTML = `<span class="note">찾는 중…</span>`;
  const j = await api("op=find&q=" + encodeURIComponent(q)).catch(() => null), list = (j?.list || []).slice(0, 6);
  L.innerHTML = list.length ? list.map((x) => `<button type="button" class="pill" data-psadd="${esc(x.s)}" data-psn="${esc(x.n || x.s)}">${esc(x.n || x.s)} <small>${esc(x.s)}</small></button>`).join("") : `<span class="note">못 찾았어요</span>`;
}
document.addEventListener("keydown", (e) => { if (e.target.id !== "psAdd") return; e.stopPropagation(); if (e.key === "Enter" && e.target.value.trim()) psFind(e.target.value.trim()); if (e.key === "Escape") { e.target.value = ""; $("psAddL").innerHTML = ""; } }, true);
const psSetRng = (from, to) => { PR.draws = []; const tp = PR.topic ?? PR.mode; PSX.rng ||= {}; if (!from) delete PSX.rng[tp]; else PSX.rng[tp] = { from, to: to && to < psToday() ? to : "" }; psSave(); psDraw(); psChart(); };
document.addEventListener("change", (e) => { if (e.target.id === "psF" || e.target.id === "psT") { const f = $("psF").value, t = $("psT").value; if (f && (!t || f < t)) psSetRng(f, t); } });
document.addEventListener("click", (e) => {
  const t = e.target; if (!PR.open) return; const k = psKey();
  const ub = t.closest("[data-psu]"); if (ub) { PSX.unit = ub.dataset.psu; psSave(); PR.draws = []; return presChart(); }
  const rb = t.closest("[data-psr]"); if (rb) { const v = rb.dataset.psr, td = psToday(); if (v === "x") return psSetRng(null); if (v === "ytd") return psSetRng(td.slice(0, 4) + "-01-01"); const n = +v[0]; return psSetRng((+td.slice(0, 4) - n) + td.slice(4)); }
  const on = t.closest("[data-pson]"); if (on) { const s = on.dataset.pson, a = PSX.off[k] ||= []; a.includes(s) ? a.splice(a.indexOf(s), 1) : a.push(s); psSave(); return psChart(); }
  const dl = t.closest("[data-psdel]"); if (dl) { const s = dl.dataset.psdel; PSX.add[k] = (PSX.add[k] || []).filter((x) => x !== s); psSave(); return psChart(); }
  const ad = t.closest("[data-psadd]"); if (ad) { const s = ad.dataset.psadd; if (!PS_N[s]) PS_N[s] = PSX.nm[s] = ad.dataset.psn.slice(0, 14); const a = PSX.add[k] ||= []; if (!a.includes(s)) a.push(s); psSave(); return psChart(); }
});
function presChart() {
  if ((PR.mode === "step" || PR.mode === "theme") && psData()) return psChart();
  const el = $("prChart"); if (!el || !window.LightweightCharts) return; PR.ch?.remove?.(); el.innerHTML = "";
  const o = MON.data, dk = getComputedStyle(document.documentElement).getPropertyValue("--ink").trim().toLowerCase() === "#e8ecf1";
  const ch = lwChart(el, { autoSize: true, layout: { background: { color: "transparent" }, textColor: dk ? "#cbd5e1" : "#374151", fontSize: 13 }, grid: { vertLines: { visible: false }, horzLines: { color: dk ? "#2d3440" : "#eef0f3" } }, timeScale: { borderVisible: false }, rightPriceScale: { borderVisible: false }, handleScroll: false, handleScale: false });
  PR.ch = ch; ch.subscribeClick((p) => { const d = lwDay(p?.time); if (d && MON.days.includes(d)) monDay(d); });
  const base0 = (rows) => new Date(Date.parse(rows[0].d) - 864e5).toISOString().slice(0, 10);
  const marks = (sr, data) => { const days = data.map((v) => v.time); sr.setMarkers((o.timeline || []).map((t, i) => { const d = days.find((z) => z >= t.d); return d && (!MON.cut || d <= MON.cut) ? { time: d, position: "aboveBar", color: "#f2b632", shape: "circle", text: String(i + 1) } : null; }).filter(Boolean).sort((a, b) => (a.time < b.time ? -1 : 1))); };
  let leg = ""; const PX = PSX.unit === "px" && PR.ct !== "mac"; let NS = 0;
  const pxOpt = (s) => { if (!PX) return {}; const sid = NS === 0 ? "right" : NS === 1 ? "left" : "o" + NS; NS++; return { priceScaleId: sid, priceFormat: { type: "custom", formatter: (v) => psNum(s, v), minMove: 0.01 } }; };
  if (PX) ch.applyOptions({ leftPriceScale: { visible: true, borderVisible: false } });
  if (PR.ct === "idx") {
    const st = (MON.st || []).filter((x) => MO_COL[x.s]); let first = true;
    leg = st.map((x) => { const r = atCut(x.daily); return `<button type="button" class="pill" data-mol="${x.s}" aria-pressed="${MON.on.has(x.s)}" style="border-color:${MO_COL[x.s]}"><span style="color:${MO_COL[x.s]}">●</span> ${esc(x.n)} ${r ? pct((r.c / x.base - 1) * 100) : ""}</button>`; }).join("");
    st.filter((x) => MON.on.has(x.s)).forEach((x) => { const sr = ch.addLineSeries({ color: MO_COL[x.s], lineWidth: 3, priceLineVisible: false, title: x.n, ...pxOpt(x.s) });
      const data = [{ time: base0(x.daily), value: PX ? x.base : 0 }, ...x.daily.map((v) => ({ time: v.d, value: PX ? v.c : Math.round((v.c / x.base - 1) * 10000) / 100 }))].filter((v, i, a) => !i || v.time > a[i - 1].time);
      sr.setData(cutData(data)); if (first) { marks(sr, data); first = false; } });
  } else if (PR.ct === "mac") {
    const L = macOk(), on = MON.xon.pres;
    leg = L.length ? L.map((x, i) => { const r = atCut(x.rows), v = r ? macV(x, r.c) : null; return `<button type="button" class="pill" data-prm="${esc(x.k)}" aria-pressed="${on.has(x.k)}" style="border-color:${MAC_COL[i % MAC_COL.length]}${x.lv ? ";border-style:dashed" : ""}"><span style="color:${MAC_COL[i % MAC_COL.length]}">●</span> ${esc(x.n)} <b>${r ? macNum(x, r.c) : ""}</b> <span class="${ud(v)}">${v == null ? "" : macTxt(x, v)}</span></button>`; }).join("") : `<span class="note">매크로 불러오는 중…</span>`;
    macLines(ch, "pres");
  } else {
    const all = MON.ovAll || [], col = (i) => BWC[i % BWC.length]; let first = true;
    leg = all.length ? all.map((x, i) => { const r = atCut(x.rows); return `<button type="button" class="pill" data-moov="${esc(x.s)}" aria-pressed="${MON.ovOn?.has(x.s)}" style="border-color:${col(i)}"><span style="color:${col(i)}">●</span> ${esc(x.n)} ${r ? `<span class="${ud(r.c / x.base - 1)}">${pct((r.c / x.base - 1) * 100)}</span>` : ""}</button>`; }).join("") : `<span class="note">종목 불러오는 중…</span>`;
    all.forEach((x, i) => { if (!MON.ovOn?.has(x.s)) return; const sr = ch.addLineSeries({ color: col(i), lineWidth: x.idx ? 3 : 2, lineStyle: x.idx ? 2 : 0, priceLineVisible: false, title: x.n, ...pxOpt(x.s) });
      const data = [{ time: base0(x.rows), value: PX ? x.base : 0 }, ...x.rows.map((r) => ({ time: r.d, value: PX ? r.c : Math.round((r.c / x.base - 1) * 10000) / 100 }))].filter((v, k, a) => !k || v.time > a[k - 1].time);
      sr.setData(cutData(data)); if (first) { marks(sr, data); first = false; } });
  }
  $("prLeg").innerHTML = (PR.ct !== "mac" ? psUB() : "") + leg; ch.timeScale().fitContent();
}
function psTool(k) {
  if (k === "clear") { PR.draws = []; PR.tool = null; } else if (k === "none") PR.tool = null; else PR.tool = PR.tool === k ? null : k;
  document.querySelectorAll("[data-pstool]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pstool === (PR.tool || "none")))); psLayer();
}
// ── 인사: 투자 이름 · 성향 · 가장 좋아하는 주식 (발표 때 이현님이 적음, stk:hello) → 분포 + 복리에서 '우리 주식'
const HL_ST = [["🔥", "공격형"], ["📈", "성장형"], ["⚖️", "균형형"], ["💰", "가치 · 배당형"], ["🛡️", "안정형"], ["⚡", "단타형"]];
const HL_LV = [["🐣", "왕초보", "투자 1년 미만 · 남이 추천한 걸 따라 사요"], ["🌱", "초보", "1~3년 · 직접 고르지만 언제 팔지 기준이 없어요"], ["🌿", "중수", "3년+ · 나만의 사고파는 기준이 있고 손절도 해 봤어요"], ["🌳", "고수", "큰 하락장을 겪고도 꾸준히 벌어요 · 실적 · 금리까지 보고 판단"]];
const HELLO = { list: null, busy: false, t: null };
const SW_G = [["🔥", "공격 쪽", ["공격형", "성장형", "단타형"]], ["⚖️", "섞는 쪽", ["균형형"]], ["🛡️", "안전 쪽", ["가치 · 배당형", "안정형"]]];
function styleWho() {
  let el = $("psWho"); const on = PTOPICS[PR.topic]?.id === "style";
  if (!on) { el?.remove(); return; } if (!el && $("prStep")) { el = document.createElement("div"); el.id = "psWho"; $("prStep").appendChild(el); } if (!el) return;
  if (!HELLO.list) { el.innerHTML = `<p class="note">👋 인사 불러오는 중…</p>`; helloLoad(); return; }
  const L = HELLO.list, lv = (x) => (x.lv ? `<small>${HL_LV.find((z) => z[1] === x.lv)?.[0] || ""}${esc(x.lv)}</small>` : ""), ic = (n) => HL_ST.find((z) => z[1] === n)?.[0] || "";
  const G = [...SW_G.map(([i, n, ks]) => [i, n, L.filter((x) => ks.includes(x.st))]), ["❔", "성향 안 적음", L.filter((x) => !SW_G.some((g) => g[2].includes(x.st)))]].filter((g, k) => k < 3 || g[2].length);
  el.innerHTML = L.length ? `<div class="sw"><b class="etf-ph">👋 우리 중엔 누가?</b>${G.map(([i, n, xs]) => `<div class="sw-g"><div class="sw-h">${i} ${n} <em>${xs.length}명</em></div><div class="sw-p">${xs.length ? xs.map((x) => `<span class="sw-c" title="${esc(x.st)}">${ic(x.st)} <b>${esc(x.n)}</b> ${lv(x)}</span>`).join("") : `<small class="note">없음</small>`}</div></div>`).join("")}</div>` : `<p class="note">👋 인사에 아직 아무도 없어요</p>`;
}
async function helloLoad(force) { if (HELLO.list && !force) { helloPaint(); return; } if (HELLO.busy) return; HELLO.busy = true; try { HELLO.list = (await api("op=hello")).list || []; } catch { HELLO.list ||= []; } HELLO.busy = false; helloPaint(); styleWho(); }
const helloSave = () => { clearTimeout(HELLO.t); HELLO.t = setTimeout(() => api("", { op: "hello", list: HELLO.list }).catch(() => { const m = $("hlMsg"); if (m) m.textContent = "⚠️ 저장 못 했어요"; }), 400); };
function helloHtml() {
  return `<div class="hl"><div class="pv-t">👋 반가워요! 투자 이름 · 성향 · 가장 좋아하는 주식</div>
  <div class="hl-f"><input id="hlN" placeholder="투자 이름" autocomplete="off"><span class="hl-st">${HL_LV.map(([ic, n, d], i) => `<button type="button" class="pill" data-hllv="${i}" title="${d}">${ic} ${n}</button>`).join("")}</span><span class="hl-st">${HL_ST.map(([ic, n], i) => `<button type="button" class="pill" data-hlst="${i}">${ic} ${n}</button>`).join("")}</span><input id="hlF" placeholder="가장 좋아하는 주식 (예: 엔비디아)" autocomplete="off"><button type="button" class="btn y s" id="hlAdd">+ 추가</button><span id="hlMsg" class="note"></span></div>
  <div class="hl-lv">${HL_LV.map(([ic, n, d]) => `<span><b>${ic} ${n}</b> ${d}</span>`).join("")}</div>
  <div id="hlBody"><p class="note">불러오는 중…</p></div></div>`;
}
function helloPaint() {
  const el = $("hlBody"); if (!el || !HELLO.list) return; const L = HELLO.list;
  if (!L.length) { el.innerHTML = `<p class="note">아직 아무도 없어요. 위에 적고 + 추가 (엔터)</p>`; return; }
  const cnt = (f) => { const m = new Map(); L.forEach((x) => { const k = f(x); if (k) m.set(k, (m.get(k) || 0) + 1); }); return [...m].sort((a, b) => b[1] - a[1]); };
  const st = cnt((x) => x.st), lvc = cnt((x) => x.lv), lm = Math.max(...lvc.map((x) => x[1]), 1), fv = cnt((x) => x.fav.trim()), mx = Math.max(...st.map((x) => x[1]), 1), fm = Math.max(...fv.map((x) => x[1]), 1);
  const ic = (n) => HL_ST.find((x) => x[1] === n)?.[0] || "•";
  el.innerHTML = `<div class="hl-g"><div class="hl-c"><b>🧭 성향 분포 (${L.length}명)</b>${st.map(([k, v]) => `<div class="hl-b"><span>${ic(k)} ${esc(k)}</span><u><s style="width:${v / mx * 100}%"></s></u><em>${v}명 · ${Math.round(v / L.length * 100)}%</em></div>`).join("")}</div>
  ${lvc.length ? `<div class="hl-c"><b>🎓 실력</b>${HL_LV.filter(([, n]) => lvc.some((x) => x[0] === n)).map(([i, n]) => { const v = lvc.find((x) => x[0] === n)[1]; return `<div class="hl-b"><span>${i} ${n}</span><u><s style="width:${v / lm * 100}%"></s></u><em>${v}명 · ${Math.round(v / L.length * 100)}%</em></div>`; }).join("")}</div>` : ""}<div class="hl-c"><b>⭐ 가장 좋아하는 주식</b>${fv.map(([k, v]) => `<div class="hl-b"><span>${esc(k)}</span><u><s class="f" style="width:${v / fm * 100}%"></s></u><em>${v}명</em></div>`).join("")}</div></div>
  <div class="pv-tw"><table class="pv-tb hl-tb"><thead><tr><th>#</th><th>투자 이름</th><th>실력</th><th>성향</th><th>가장 좋아하는 주식</th><th></th></tr></thead><tbody>${L.map((x, i) => `<tr><td>${i + 1}</td><td><b>${esc(x.n)}</b></td><td>${x.lv ? (HL_LV.find((z) => z[1] === x.lv)?.[0] || "") + " " + esc(x.lv) : ""}</td><td>${ic(x.st)} ${esc(x.st)}</td><td>${esc(x.fav)}${x.sym ? ` <small class="note">${esc(x.sym)}</small>` : ""}</td><td style="white-space:nowrap"><button type="button" class="btn g s" data-hled="${esc(x.id)}" title="고치기">✏️</button> <button type="button" class="btn g s" data-hldel="${esc(x.id)}" title="빼기">✕</button></td></tr>`).join("")}</tbody></table></div>`;
}
async function helloAdd() {
  const n = $("hlN")?.value.trim(), f = $("hlF")?.value.trim(), sb = document.querySelector("[data-hlst][aria-pressed=true]"), st = sb ? HL_ST[+sb.dataset.hlst][1] : "", lb = document.querySelector("[data-hllv][aria-pressed=true]"), lv = lb ? HL_LV[+lb.dataset.hllv][1] : "";
  if (!n && !f) return; const old = HELLO.edit && (HELLO.list || []).find((y) => y.id === HELLO.edit); HELLO.edit = null; if ($("hlAdd")) $("hlAdd").textContent = "+ 추가";
  const x = old ? Object.assign(old, { n: n || "익명", st, lv, fav: f || "", sym: old.fav === (f || "") ? old.sym : "" }) : { id: Date.now().toString(36), n: n || "익명", st, lv, fav: f || "", sym: "", at: Date.now() };
  if (!old) HELLO.list = [...(HELLO.list || []), x]; else if (x.sym) { $("hlN").value = ""; $("hlF").value = ""; document.querySelectorAll("[data-hlst],[data-hllv]").forEach((b) => b.setAttribute("aria-pressed", "false")); helloPaint(); helloSave(); return; } $("hlN").value = ""; $("hlF").value = ""; document.querySelectorAll("[data-hlst],[data-hllv]").forEach((b) => b.setAttribute("aria-pressed", "false")); $("hlN").focus(); helloPaint(); helloSave();
  if (f) { try { const j = await api("op=find&q=" + encodeURIComponent(f)); const s = j?.list?.[0]?.s; if (s) { x.sym = s; PS_N[s] ||= f; helloPaint(); helloSave(); } } catch {} }
}
document.addEventListener("click", (e) => { const t = e.target;
  const sb = t.closest("[data-hlst]"); if (sb) { const on = sb.getAttribute("aria-pressed") === "true"; document.querySelectorAll("[data-hlst]").forEach((b) => b.setAttribute("aria-pressed", "false")); sb.setAttribute("aria-pressed", String(!on)); return; }
  const lb = t.closest("[data-hllv]"); if (lb) { const on = lb.getAttribute("aria-pressed") === "true"; document.querySelectorAll("[data-hllv]").forEach((b) => b.setAttribute("aria-pressed", "false")); lb.setAttribute("aria-pressed", String(!on)); return; }
  if (t.closest("#hlAdd")) return helloAdd();
  const ed = t.closest("[data-hled]"); if (ed) { const x = HELLO.list.find((y) => y.id === ed.dataset.hled); if (!x) return; HELLO.edit = x.id; $("hlN").value = x.n; $("hlF").value = x.fav;
    document.querySelectorAll("[data-hlst]").forEach((b) => b.setAttribute("aria-pressed", String(HL_ST[+b.dataset.hlst][1] === x.st))); document.querySelectorAll("[data-hllv]").forEach((b) => b.setAttribute("aria-pressed", String(HL_LV[+b.dataset.hllv][1] === x.lv)));
    $("hlAdd").textContent = "💾 고친 것 저장"; $("hlN").focus(); $("hlN").scrollIntoView({ block: "center" }); return; }
  const d = t.closest("[data-hldel]"); if (d) { HELLO.list = HELLO.list.filter((x) => x.id !== d.dataset.hldel); helloPaint(); helloSave(); } });
document.addEventListener("keydown", (e) => { if ((e.target.id === "hlN" || e.target.id === "hlF") && e.key === "Enter" && !e.isComposing) { e.preventDefault(); if (e.target.id === "hlN" && !$("hlF").value.trim()) return $("hlF").focus(); helloAdd(); } });
// ── 우리들의 ETF: 인사에서 적은 종목(중복은 하나로)을 똑같은 비율로 담아 그대로 들고 있었다면
const ETF = { p: (() => { try { return localStorage.getItem("etf-p") || "ytd"; } catch { return "ytd"; } })() };
const ETF_P = [["ytd", "올해"], ["1", "1년"], ["3", "3년"], ["5", "5년"]];
function etfHtml() { return `<div class="bt"><div class="pv-t">🧺 우리들의 ETF <small class="note">인사에서 고른 종목을 똑같은 비율로</small></div><div class="bt-r"><b>기간</b>${ETF_P.map(([k, n]) => `<button type="button" class="pill" data-etfp="${k}" aria-pressed="${ETF.p === k}">${n}</button>`).join("")}</div><div id="etfOut"><p class="note">계산 중…</p></div><div id="etfCh" class="bt-ch"></div><div class="pv-cap">처음에 종목마다 같은 금액을 사서 그대로 들고 있었다고 계산 · 가격 기준 (배당 · 환율 뺌) · 같은 종목을 여러 명이 골라도 한 번만 담아요</div></div>`; }
async function etfRun() {
  const out = $("etfOut"); if (!out) return; if (!HELLO.list) await helloLoad();
  const H = (HELLO.list || []).filter((x) => x.sym), U = [...new Map(H.map((x) => [x.sym, x])).values()];
  if (!U.length) { out.innerHTML = `<p class="note">먼저 '👋 인사'에서 좋아하는 주식을 적어 주세요.</p>`; return; }
  const today = psToday(), from = ETF.p === "ytd" ? `${today.slice(0, 4)}-01-01` : (() => { const d = new Date(today); d.setFullYear(d.getFullYear() - +ETF.p); return d.toISOString().slice(0, 10); })();
  const ref = [["^GSPC", "S&P500"], ["^KS11", "코스피"]], all = await Promise.all([...U.map((x) => x.sym), ...ref.map((r) => r[0])].map(btGet));
  const ser = (rows) => { const b = rows.filter((r) => r.d < from).at(-1) || rows.find((r) => r.d >= from); return b ? { b: b.c, late: !(rows[0] && rows[0].d < from), rows: rows.filter((r) => r.d >= from) } : null; };
  const S = all.map(ser), days = [...new Set(S.flatMap((x, i) => (i < U.length && x ? x.rows.map((r) => r.d) : [])))].sort();
  const ok = U.map((x, i) => ({ ...x, s: S[i] })).filter((x) => x.s && x.s.rows.length), late = U.filter((x, i) => !S[i] || !S[i].rows.length || S[i].late);
  if (!ok.length) { out.innerHTML = `<p class="note">자료를 못 받았어요.</p>`; return; }
  const ptr = ok.map(() => 0), last = ok.map((x) => x.s.b), line = days.map((d) => { ok.forEach((x, k) => { const R = x.s.rows; while (ptr[k] < R.length && R[ptr[k]].d <= d) last[k] = R[ptr[k]++].c; }); return { time: d, value: (ok.reduce((a, x, k) => a + last[k] / x.s.b, 0) / ok.length - 1) * 100 }; });
  const fin = line.at(-1).value, ret = (x) => { const r = x.s.rows.at(-1); return (r.c / x.s.b - 1) * 100; };
  let pk = 100, mdd = 0; line.forEach((p) => { const v = 100 + p.value; if (v > pk) pk = v; mdd = Math.min(mdd, v / pk - 1); });
  const who = (sym) => H.filter((y) => y.sym === sym).map((y) => y.n).join(", ");
  const rows = ok.map((x) => ({ x, r: ret(x) })).sort((a, b) => b.r - a.r);
  out.innerHTML = `<div class="ps-res" style="grid-template-columns:repeat(4,1fr)"><div><small>🧺 우리들의 ETF</small><b class="${ud(fin)}">${pct(fin)}</b></div>${ref.map(([s0, n], j) => { const R = S[U.length + j]; const v = R && R.rows.length ? (R.rows.at(-1).c / R.b - 1) * 100 : null; return `<div><small>${n}</small><b class="${ud(v)}">${v == null ? "-" : pct(v)}</b></div>`; }).join("")}<div><small>꼭대기→바닥</small><b class="dn">${pct(mdd * 100)}</b></div></div>
  <div class="pv-tw"><table class="pv-tb bt-tb"><thead><tr><th>#</th><th>종목 (비중 ${Math.round(1000 / ok.length) / 10}%)</th><th>고른 사람</th><th>수익률</th><th>ETF에 보탠 몫</th></tr></thead><tbody>${rows.map(({ x, r }, i) => `<tr><td>${i + 1}</td><td><b>${esc(x.fav)}</b> <small class="note">${esc(x.sym)}</small></td><td>${esc(who(x.sym))}</td><td class="${ud(r)} n">${pct(r)}</td><td class="${ud(r)} n">${pct(r / ok.length)}p</td></tr>`).join("")}</tbody></table></div>${late.length ? `<div class="note">⚠️ ${late.map((x) => esc(x.fav)).join(", ")}: 그 기간 중간에 상장해서 상장일부터 계산</div>` : ""}`;
  { let pb = $("etfPpl"); if (!pb && $("prStep")) { pb = document.createElement("div"); pb.id = "etfPpl"; $("prStep").appendChild(pb); }
    const P = H.map((y) => { const x = ok.find((z) => z.sym === y.sym); return { y, r: x ? ret(x) : null }; }).filter((o) => o.r != null).sort((a, b) => b.r - a.r), mx = Math.max(1, ...P.map((o) => Math.abs(o.r)));
    if (pb) pb.innerHTML = `<div class="etf-pp"><b class="etf-ph">🙋 한 사람씩 수익률 <small>(${{ ytd: "올해", 1: "1년", 3: "3년", 5: "5년" }[ETF.p]})</small></b>${P.map((o, i) => `<div class="etf-pr"><span class="etf-pn">${i + 1}. <b>${esc(o.y.n)}</b> <small>${esc(o.y.fav)}</small></span><span class="etf-pb"><i class="${ud(o.r)}" style="width:${Math.abs(o.r) / mx * 100}%"></i></span><b class="${ud(o.r)} n">${pct(o.r)}</b><small class="${o.r >= fin ? "up" : "down"}">${o.r >= fin ? "ETF보다 ↑" : "ETF보다 ↓"}</small></div>`).join("")}<div class="etf-pr etf-pt"><span class="etf-pn">🧺 <b>우리들의 ETF</b></span><span></span><b class="${ud(fin)} n">${pct(fin)}</b><small></small></div></div>`; }
  const el = $("etfCh"); PR.etc?.remove?.(); PR.etc = null; if (!el || !window.LightweightCharts) return;
  const dk = matchMedia("(prefers-color-scheme: dark)").matches, ch = lwChart(el, { autoSize: true, layout: { background: { color: "transparent" }, textColor: dk ? "#cbd5e1" : "#374151", fontSize: 13 }, grid: { vertLines: { visible: false }, horzLines: { color: dk ? "#2d3440" : "#eef0f3" } }, rightPriceScale: { borderVisible: false }, timeScale: { borderVisible: false, minBarSpacing: 0.01 } });
  PR.etc = ch; const fmt = { type: "custom", formatter: (v) => (v > 0 ? "+" : "") + v.toFixed(1) + "%", minMove: 0.01 };
  ref.forEach(([s0, n], j) => { const R = S[U.length + j]; if (!R) return; const sr = ch.addLineSeries({ color: j ? "#10b981" : "#2563eb", lineWidth: 2, lineStyle: 2, title: n, priceFormat: fmt, priceLineVisible: false }); sr.setData(R.rows.map((r) => ({ time: r.d, value: (r.c / R.b - 1) * 100 }))); });
  const me = ch.addLineSeries({ color: "#e11d48", lineWidth: 4, title: "🧺 우리들의 ETF", priceFormat: fmt, priceLineVisible: false }); me.setData(line); ch.timeScale().fitContent();
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-etfp]"); if (!b) return; ETF.p = b.dataset.etfp; try { localStorage.setItem("etf-p", ETF.p); } catch {} $("prView").innerHTML = etfHtml(); etfRun(); });
// ── 복리 백테스트: 거치식(한 번에) + 적립식(매달), 기간 5·10·20년 또는 시작일
const BT_P = [["SPY", "S&P500 (SPY)"], ["QQQ", "나스닥100 (QQQ)"], ["069500.KS", "코스피200 (KODEX 200)"], ["005930.KS", "삼성전자"], ["000660.KS", "SK하이닉스"], ["AAPL", "애플"], ["NVDA", "엔비디아"], ["MSFT", "마이크로소프트"], ["BRK-B", "버크셔"], ["GC=F", "금"], ["BTC-USD", "비트코인"], ["TLT", "미 장기국채"]];
const CB = (() => { let o = {}; try { o = JSON.parse(localStorage.getItem("bt-x") || "{}"); } catch {} return { syms: ["SPY", "QQQ", "069500.KS"], yrs: "10", from: "", lump: 10000000, mon: 500000, mode: "both", ...o }; })();
const btSave = () => { try { localStorage.setItem("bt-x", JSON.stringify(CB)); } catch {} };
const cbRows = {}; const btGet = (s) => (cbRows[s] ||= api(`op=chart&s=${encodeURIComponent(s)}&r=max&i=1d`).then((g) => (g.rows || []).filter((r) => r.c > 0)).catch(() => []));
const cbWon = (v) => (Math.abs(v) >= 1e8 ? (v / 1e8).toFixed(2) + "억" : Math.abs(v) >= 1e4 ? Math.round(v / 1e4).toLocaleString() + "만" : Math.round(v).toLocaleString()) + "원";
function btHtml() {
  const nm = (s) => BT_P.find((x) => x[0] === s)?.[1] || (HELLO.list || []).find((x) => x.sym === s)?.fav || PS_N[s] || s;
  return `<div class="bt"><div class="pv-t">💰 그때 넣었다면, 지금 얼마?</div>
  <div class="bt-f"><div class="bt-r"><b>종목</b>${BT_P.map(([s, n]) => `<button type="button" class="pill" data-bts="${esc(s)}" aria-pressed="${CB.syms.includes(s)}">${esc(n)}</button>`).join("")}${CB.syms.filter((s) => !BT_P.some((x) => x[0] === s)).map((s) => `<button type="button" class="pill" data-bts="${esc(s)}" aria-pressed="true">${esc(nm(s))} ✕</button>`).join("")}<input id="btAdd" placeholder="+ 종목 코드 (예: TSLA, 035420.KS)" autocomplete="off"></div>
  ${(() => { const H = (HELLO.list || []).filter((x) => x.sym), U = [...new Map(H.map((x) => [x.sym, x])).values()]; if (!HELLO.list) helloLoad().then(() => { if ($("btOut") && (HELLO.list || []).some((x) => x.sym)) $("prView").innerHTML = btHtml(), btRun(); }); return U.length ? `<div class="bt-r"><b>👋 우리</b>${U.map((x) => `<button type="button" class="pill" data-bts="${esc(x.sym)}" aria-pressed="${CB.syms.includes(x.sym)}" title="${esc(H.filter((y) => y.sym === x.sym).map((y) => y.n).join(", "))}">${esc(x.fav)} <small>${H.filter((y) => y.sym === x.sym).length}명</small></button>`).join("")}</div>` : ""; })()}<div class="bt-r"><b>기간</b>${[["5", "5년"], ["10", "10년"], ["20", "20년"]].map(([k, n]) => `<button type="button" class="pill" data-bty="${k}" aria-pressed="${!CB.from && CB.yrs === k}">${n}</button>`).join("")}<label>시작일 <input type="date" id="btFrom" value="${CB.from}" max="${psToday()}"></label></div>
  <div class="bt-r"><b>방식</b>${[["lump", "한 번에 (거치식)"], ["mon", "매달 (적립식)"], ["both", "둘 다"]].map(([k, n]) => `<button type="button" class="pill" data-btm="${k}" aria-pressed="${CB.mode === k}">${n}</button>`).join("")}<label ${CB.mode === "mon" ? "hidden" : ""}>처음에 <input type="number" id="btLump" value="${CB.lump}" step="1000000" min="0"> 원</label><label ${CB.mode === "lump" ? "hidden" : ""}>매달 <input type="number" id="btMon" value="${CB.mon}" step="100000" min="0"> 원</label></div></div>
  <div id="btOut"><p class="note">계산 중…</p></div><div id="btCh" class="bt-ch"></div>
  <div class="pv-cap">가격 기준 (배당 · 환율 · 세금 · 수수료 뺌) · 적립식은 매달 첫 거래일에 사요 · 연평균은 넣은 날짜까지 따진 수익률(IRR)</div></div>`;
}
function btIrr(flows, endV, endD) { // flows: [[date, amount]] → 연 수익률
  const T = (d) => (Date.parse(endD) - Date.parse(d)) / 864e5 / 365.25, f = (r) => flows.reduce((a, [d, x]) => a + x * Math.pow(1 + r, T(d)), 0) - endV;
  let lo = -0.99, hi = 5; if (f(lo) * f(hi) > 0) return null; for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2; if (f(lo) * f(m) <= 0) hi = m; else lo = m; } return (lo + hi) / 2 * 100;
}
async function btRun() {
  const out = $("btOut"); if (!out) return; out.innerHTML = `<p class="note">계산 중…</p>`;
  const from = CB.from || (() => { const d = new Date(psToday()); d.setFullYear(d.getFullYear() - +CB.yrs); return d.toISOString().slice(0, 10); })();
  const L = CB.mode === "mon" ? 0 : +CB.lump || 0, M = CB.mode === "lump" ? 0 : +CB.mon || 0;
  const res = await Promise.all(CB.syms.map(async (s) => { const all = await btGet(s), rows = all.filter((r) => r.d >= from); if (rows.length < 20) return { s, err: all.length ? `${all[0].d}부터 자료가 있어요` : "자료 없음" };
    let sh = 0, inv = 0, mk = "", fl = [], pk = 0, mdd = 0, mddD = "", worst = 0, worstD = "", ser = [];
    rows.forEach((r, i) => { if (i === 0 && L) { sh += L / r.c; inv += L; fl.push([r.d, -L]); } const m = r.d.slice(0, 7); if (M && m !== mk) { sh += M / r.c; inv += M; fl.push([r.d, -M]); } mk = m;
      const v = sh * r.c; ser.push({ time: r.d, value: Math.round(v), inv }); if (r.c > pk) pk = r.c; const dd = r.c / pk - 1; if (dd < mdd) { mdd = dd; mddD = r.d; } const g = inv ? v / inv - 1 : 0; if (g < worst) { worst = g; worstD = r.d; } });
    const last = rows.at(-1), V = sh * last.c, yrs = (Date.parse(last.d) - Date.parse(rows[0].d)) / 864e5 / 365.25;
    return { s, ser, inv, V, gain: (V / inv - 1) * 100, irr: btIrr(fl.map(([d, x]) => [d, -x]), V, last.d), cagr: (Math.pow(last.c / rows[0].c, 1 / yrs) - 1) * 100, mdd: mdd * 100, mddD, worst: worst * 100, worstD, d0: rows[0].d, d1: last.d }; }));
  const nm = (s) => BT_P.find((x) => x[0] === s)?.[1] || (HELLO.list || []).find((x) => x.sym === s)?.fav || PS_N[s] || s, ok = res.filter((r) => !r.err).sort((a, b) => b.V - a.V);
  out.innerHTML = `<div class="pv-tw"><table class="pv-tb bt-tb"><thead><tr><th>종목</th><th>넣은 돈</th><th>지금</th><th>수익</th><th>연평균</th><th>주가 연평균</th><th>내 돈 최저</th><th>주가 최대 낙폭</th></tr></thead><tbody>${ok.map((r, i) => `<tr><td><span style="color:${PS_C[CB.syms.indexOf(r.s) % PS_C.length]}">●</span> <b>${esc(nm(r.s))}</b></td><td class="n">${cbWon(r.inv)}</td><td class="n"><b>${cbWon(r.V)}</b></td><td class="${ud(r.gain)} n">${pct(r.gain)}</td><td class="${ud(r.irr)} n">${r.irr == null ? "-" : pct(r.irr)}</td><td class="${ud(r.cagr)} n">${pct(r.cagr)}</td><td class="${ud(r.worst)} n">${pct(r.worst)}<small> ${r.worstD ? psMd(r.worstD) : ""}</small></td><td class="dn n">${pct(r.mdd)}<small> ${psMd(r.mddD)}</small></td></tr>`).join("")}${res.filter((r) => r.err).map((r) => `<tr><td>${esc(nm(r.s))}</td><td colspan="7" class="note">${esc(r.err)}</td></tr>`).join("")}</tbody></table></div><div class="note" style="margin:4px 0">${ok[0] ? `${psMd(ok[0].d0)} → ${psMd(ok[0].d1)}` : ""} · 내 돈 최저 = 넣은 돈 대비 가장 많이 잃었던 때 · 주가 최대 낙폭 = 꼭대기에서 바닥까지</div>`;
  const el = $("btCh"); PR.btc?.remove?.(); PR.btc = null; if (!el || !ok.length || !window.LightweightCharts) return;
  const dk = matchMedia("(prefers-color-scheme: dark)").matches, ch = lwChart(el, { autoSize: true, layout: { background: { color: "transparent" }, textColor: dk ? "#cbd5e1" : "#374151", fontSize: 13 }, grid: { vertLines: { visible: false }, horzLines: { color: dk ? "#2d3440" : "#eef0f3" } }, rightPriceScale: { borderVisible: false }, timeScale: { borderVisible: false, minBarSpacing: 0.01 } });
  PR.btc = ch; const fmt = { type: "custom", formatter: (v) => cbWon(v), minMove: 1 };
  const inv = ch.addLineSeries({ color: "#9ca3af", lineWidth: 2, lineStyle: 2, title: "넣은 돈", priceFormat: fmt, priceLineVisible: false }); inv.setData(ok.reduce((a, r) => (r.ser.length > a.length ? r.ser : a), []).map((x) => ({ time: x.time, value: x.inv })));
  ok.forEach((r) => { const sr = ch.addLineSeries({ color: PS_C[CB.syms.indexOf(r.s) % PS_C.length], lineWidth: 3, title: nm(r.s), priceFormat: fmt, priceLineVisible: false }); sr.setData(r.ser.map(({ time, value }) => ({ time, value }))); });
  ch.timeScale().fitContent();
}
document.addEventListener("click", (e) => { const t = e.target;
  const b = t.closest("[data-bts]"); if (b) { const s = b.dataset.bts; CB.syms = CB.syms.includes(s) ? CB.syms.filter((x) => x !== s) : [...CB.syms, s].slice(-6); } else if (t.closest("[data-bty]")) { CB.yrs = t.closest("[data-bty]").dataset.bty; CB.from = ""; } else if (t.closest("[data-btm]")) CB.mode = t.closest("[data-btm]").dataset.btm; else return;
  btSave(); $("prView").innerHTML = btHtml(); btRun(); });
document.addEventListener("change", (e) => { const id = e.target.id; if (!/^bt(From|Lump|Mon)$/.test(id)) return; if (id === "btFrom") CB.from = e.target.value; if (id === "btLump") CB.lump = +e.target.value; if (id === "btMon") CB.mon = +e.target.value; btSave(); if (id === "btFrom") $("prView").innerHTML = btHtml(); btRun(); });
document.addEventListener("keydown", (e) => { if (e.target.id !== "btAdd" || e.key !== "Enter") return; const v = e.target.value.trim().toUpperCase(); if (!v) return; if (!CB.syms.includes(v)) CB.syms = [...CB.syms, v].slice(-6); btSave(); $("prView").innerHTML = btHtml(); btRun(); });
// ── 발표회 (주제별): 달과 상관없이 주제 하나를 큰 그림 → 단계 → 정리로
function ptOpen(i) {
  if (!window.PTOPICS?.[i]) return; PR.topic = i; PR.mode = "step"; PR.open = true; let el = $("pres");
  if (!el) { el = document.createElement("div"); el.id = "pres"; document.body.appendChild(el); }
  el.hidden = false; document.body.style.overflow = "hidden";
  el.innerHTML = `<div class="pr-top"><div class="pr-t"><small>월례회 발표회</small><b>${esc(PTOPICS[i].icon + " " + PTOPICS[i].name)}</b></div><div class="pr-day"><b id="prD"></b><span id="prH"></span></div><div class="pr-mode" id="prMode">${PTOPICS.map((t, k) => `<button type="button" class="pill" data-pt="${k}" aria-pressed="${k === i}" title="${esc(t.name)}">${t.icon}<span class="pt-nm"> ${esc(t.name)}</span></button>`).join("")}</div><button type="button" class="btn g s" id="prX">✕ 닫기</button></div>
  <div class="pr-main"><div class="pr-l"><div class="ps-rng" id="prRng"></div><div class="row pr-leg" id="prLeg"></div><div id="prChart"></div><div id="prView" class="pr-view" hidden></div></div><div class="pr-r"><div class="ps" id="prStep"></div></div></div>
  <div class="pr-bot ps-bar" id="prSb"></div>`;
  psGo(0, 0);
}
// 주제 순서: 드래그로 옮기고 이 브라우저에 기억 (pt-order = id 목록)
function ptOrder() {
  let ord = []; try { ord = JSON.parse(localStorage.getItem("pt-order") || "[]"); } catch {}
  if (!Array.isArray(ord) || !ord.length) return;
  const pos = (t) => { const k = ord.indexOf(t.id); return k < 0 ? (t.id === "hello" ? -1 : 1e3 + PTOPICS.indexOf(t)) : k; };
  const s = [...PTOPICS].sort((a, b) => pos(a) - pos(b)); PTOPICS.splice(0, PTOPICS.length, ...s);
}
function ptGrid() {
  const el = $("ptGrid"); if (!el || !window.PTOPICS) return;
  el.innerHTML = PTOPICS.map((t, i) => `<button type="button" class="pt-card" data-ptc="${i}" data-pid="${esc(t.id)}"><i class="pt-h" title="끌어서 순서 바꾸기">⠿</i><span>${t.icon}</span><b>${esc(t.name)}</b><small>${esc(t.sub || "")}</small><em>${t.ev.length ? t.ev.length + "단계 →" : "시작 →"}</em></button>`).join("");
}
const PTD = { c: null, x: 0, y: 0, on: false, moved: 0 };
document.addEventListener("pointerdown", (e) => {
  const c = e.target.closest("#ptGrid .pt-card"); if (!c || e.button > 0) return;
  if (e.pointerType !== "mouse" && !e.target.closest(".pt-h")) return; // 폰은 ⠿ 손잡이로만
  Object.assign(PTD, { c, x: e.clientX, y: e.clientY, on: false, id: e.pointerId });
});
document.addEventListener("pointermove", (e) => {
  const d = PTD; if (!d.c || e.pointerId !== d.id) return;
  if (!d.on) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) return; d.on = true; d.c.classList.add("drag"); $("ptGrid").classList.add("dragging"); try { d.c.setPointerCapture(e.pointerId); } catch {} }
  e.preventDefault();
  const o = document.elementsFromPoint(e.clientX, e.clientY).find((n) => n.classList?.contains("pt-card") && n !== d.c);
  if (!o) return; const g = $("ptGrid"), cs = [...g.children];
  g.insertBefore(d.c, cs.indexOf(o) > cs.indexOf(d.c) ? o.nextSibling : o);
}, { passive: false });
function ptDrop(e) {
  const d = PTD; if (!d.c) return; const was = d.on; d.c.classList.remove("drag"); $("ptGrid")?.classList.remove("dragging"); d.c = null; d.on = false;
  if (!was) return; d.moved = Date.now();
  const ids = [...$("ptGrid").children].map((n) => n.dataset.pid);
  try { localStorage.setItem("pt-order", JSON.stringify(ids)); } catch {}
  ptOrder(); ptGrid();
}
document.addEventListener("pointerup", ptDrop); document.addEventListener("pointercancel", ptDrop);
document.addEventListener("click", (e) => { if (Date.now() - PTD.moved < 300 && e.target.closest("#ptGrid")) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
document.addEventListener("click", (e) => { const b = e.target.closest("[data-ptc]"); if (b) ptOpen(+b.dataset.ptc); });
window.addEventListener("load", () => { if (window.PTOPICS) ptOrder(); ptGrid(); });
$("moPres")?.addEventListener("click", () => { if (!MON.sel) MON.sel = MON.days?.at(-1); presOpen(); });
document.addEventListener("click", (e) => {
  if (!PR.open) return; const t = e.target;
  if (t.closest("#prX")) return presClose();
  const pm = t.closest("[data-prmode]"); if (pm) { const was = PR.mode; PR.mode = pm.dataset.prmode; if (PR.mode === "day") return presDraw(true); return psGo(was === PR.mode ? PR.si : 0, was === PR.mode ? PR.fi : 0); }
  const ptb = t.closest("[data-pt]"); if (ptb) return ptOpen(+ptb.dataset.pt);
  const pq = t.closest("[data-pswq]"); if (pq) { PR.whoSel = PR.whoSel === +pq.dataset.pswq ? null : +pq.dataset.pswq; psDraw(); return psChart(); }
  const pw = t.closest("[data-pswho]"); if (pw) { const k = pw.dataset.pswho, W = psList()[PR.si]?.e?.[4][PR.fi]?.[5]?.who || []; PR.whoOff ||= new Set(); if (k === "*") PR.whoOff = PR.whoOff.size ? new Set() : new Set(W.map((r) => r[0])); else PR.whoOff.has(k) ? PR.whoOff.delete(k) : PR.whoOff.add(k); psDraw(); return psChart(); }
  const ptl = t.closest("[data-pstool]"); if (ptl) { const k = ptl.dataset.pstool; return psTool(k); }
  const psl = t.closest("[data-psdsl]"); if (psl) { const v = psl.dataset.psdsl; if (v[0] === "c") { PR.dslide = null; if (v.length > 1) PR.dchart = +v.slice(1); } else PR.dslide = +v; psDraw(); return psChart(); }
  const pds = t.closest("[data-psds]"); if (pds) { const i = +pds.dataset.psds; PR.dsel = PR.dsel === i ? null : i; PR.dmark = null; PR.dslide = PR.dsel != null && psData().ev[i][7]?.slides ? 0 : null; PR.dchart = PR.dsel != null && psData().ev[i][7]?.charts ? 0 : null; psDraw(); return psChart(); }
  const pdm = t.closest("[data-psdm]"); if (pdm) { const k = +pdm.dataset.psdm; PR.dmark = PR.dmark === k ? null : k; psDraw(); return psChart(); }
  const pfo = t.closest("[data-psfocus]"); if (pfo) { PR.focus = pfo.dataset.psfocus || null; PR.fstat = ""; return psChart(); }
  const pi = t.closest("[data-psi]"); if (pi) return psGo(+pi.dataset.psi, 0);
  const pf = t.closest("[data-psf]"); if (pf) return psGo(PR.si, +pf.dataset.psf);
  const pv = t.closest("[data-psm]"); if (pv) return psMove(+pv.dataset.psm);
  const c = t.closest("[data-prc]"); if (c) { PR.ct = c.dataset.prc; return presDraw(true); }
  const r = t.closest("[data-prr]"); if (r) { PR.rt = r.dataset.prr; return presDraw(false); }
  const m = t.closest("[data-prm]"); if (m) { const k = m.dataset.prm, on = MON.xon.pres; on.has(k) ? on.delete(k) : on.add(k); return presDraw(true); }
  const sd = t.closest("[data-prs]"); if (sd) { const k = Math.max(0, Math.min(MON.days.length - 1, MON.days.indexOf(MON.sel) + +sd.dataset.prs)); return monDay(MON.days[k]); }
  const pd = t.closest("[data-prd]"); if (pd) return monDay(pd.dataset.prd);
  if (t.closest("[data-mol],[data-moov]")) setTimeout(() => presDraw(true), 0);
  if (t.closest("#prGT")) { PR.gd = !PR.gd; return presDraw(false); }
  if (t.closest("#prKey")) { const nk = MON.days.find((x) => x > MON.sel && prGuide(x)?.key) || MON.days.find((x) => prGuide(x)?.key); if (nk) monDay(nk); return; }
  if (t.closest("#prPlay")) { const b = $("prPlay"); if (PR.play) { clearInterval(PR.play); PR.play = null; b.textContent = "▶ 재생"; return; }
    let k = MON.days.indexOf(MON.sel); if (k >= MON.days.length - 1) k = -1; b.textContent = "⏸ 멈춤";
    PR.play = setInterval(() => { k++; if (k >= MON.days.length || !PR.open) { clearInterval(PR.play); PR.play = null; if ($("prPlay")) $("prPlay").textContent = "▶ 재생"; return; } monDay(MON.days[k]); }, 1200); }
});
document.addEventListener("input", (e) => { if (e.target.id === "prRange") { const d = MON.days?.[+e.target.value]; if (d) monDay(d); } });
document.addEventListener("keydown", (e) => { if (!PR.open || /input|textarea/i.test(e.target.tagName) && e.target.type !== "range") return;
  const dk = /^(Digit|Numpad)([1-5])$/.exec(e.code || ""); if (dk && !e.ctrlKey && !e.metaKey && !e.altKey && document.querySelector("[data-pstool]")) { e.preventDefault(); return psTool(["none", "line", "measure", "brush", "clear"][dk[2] - 1]); }
  if (e.key === "Escape") presClose(); else if (e.key === "g" || e.key === "G") { PR.gd = !PR.gd; presDraw(false); } else if (e.key === "n" || e.key === "N") $("prKey")?.click(); else if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && PR.mode !== "day" && psData()) { e.preventDefault(); psMove(e.key === "ArrowRight" ? 1 : -1); } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); const k = Math.max(0, Math.min(MON.days.length - 1, MON.days.indexOf(MON.sel) + (e.key === "ArrowRight" ? 1 : -1))); monDay(MON.days[k]); } });

// ── 스터디 (블로그 글쓰기)
const BG = { list: [], post: null, mode: "list", img: {}, saveT: null, focus: -1 };
const mdHtml = (t) => {
  const lines = String(t || "").split("\n"), out = []; let list = null, tbl = null;
  const inl = (x) => esc(x).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  const flush = () => { if (list) { out.push(`<${list.t}>${list.items.map((i) => `<li>${inl(i)}</li>`).join("")}</${list.t}>`); list = null; } if (tbl) { out.push(`<table>${tbl.map((r, i) => `<tr>${r.map((c) => (i ? `<td>${inl(c)}</td>` : `<th>${inl(c)}</th>`)).join("")}</tr>`).join("")}</table>`); tbl = null; } };
  for (const l of lines) {
    let m;
    if (/^\s*\|.*\|\s*$/.test(l)) { if (list) flush(); if (/^\s*\|[\s:|-]+\|\s*$/.test(l)) continue; (tbl ||= []).push(l.trim().slice(1, -1).split("|").map((c) => c.trim())); continue; }
    if ((m = l.match(/^\s*[-*]\s+(.*)/))) { if (tbl || (list && list.t !== "ul")) flush(); (list ||= { t: "ul", items: [] }).items.push(m[1]); continue; }
    if ((m = l.match(/^\s*\d+[.)]\s+(.*)/))) { if (tbl || (list && list.t !== "ol")) flush(); (list ||= { t: "ol", items: [] }).items.push(m[1]); continue; }
    flush();
    if ((m = l.match(/^(#{1,3})\s+(.*)/))) out.push(`<h${m[1].length + 1}>${inl(m[2])}</h${m[1].length + 1}>`);
    else if (/^>\s?/.test(l)) out.push(`<blockquote>${inl(l.replace(/^>\s?/, ""))}</blockquote>`);
    else if (l.trim()) out.push(`<p>${inl(l)}</p>`);
  }
  flush(); return out.join("");
};
// ── 스터디 글 안의 차트·그림 ([[chart NVDA,SPY 1y]] 같은 한 줄이 그림이 돼요)
const BW_HELP = "[[analog ^SOX | 2026-10-29 | 2000-03-10, 2022-01-03 | 90]] 지금과 과거 하락 겹쳐 보기 · [[whatif 100000000 | peak:^SOX | SPY, SOXX, TLT, GLD, 현금]] 그날 1억을 넣었다면 · [[chart NVDA,SPY 1y]] 주가·비교 · [[tv NASDAQ:NVDA]] 트레이딩뷰 · [[bars 제목 | 버크셔 12.5, S&P500 9.1]] 막대 · [[pie 제목 | 애플 40, 은행 20]] 원그래프 · [[f13 1067983]] 펀드 보유 종목 · [[f13bt 1067983,1649339]] 13F 따라 하기 성과";
const BW = [];
// 발표용 그림 칸 (글 대신): big 큰 숫자, duo 두 카드 비교, flow 흐름 화살표, kick 장 주제 딱지, grid 아이콘 칸
function slw(k, a) {
  const mk = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/==(.+?)==/g, '<mark class="hl">$1</mark>');
  const col = (v) => (/^[-−▼]/.test(v) ? "dn" : /^[+▲]/.test(v) ? "up" : "");
  const pn = (t) => { const m = String(t).match(/^([1-6])(?=[\s.·-])/); return m ? ` p${m[1]}` : ""; };
  if (k === "kick") return `<div class="sw-kick${pn(a)}">${mk(a)}</div>`;
  if (k === "part") { const [n, h, sub] = a.split(/\s*\|\s*/); return `<div class="sw-part${pn(n + " ")}"><em>${mk(n || "")}</em><b>${mk(h || "")}</b>${sub ? `<small>${mk(sub)}</small>` : ""}</div>`; }
  if (k === "say") return `<div class="sw-say">${mk(a)}</div>`;
  if (k === "flow") return `<div class="sw-flow">${a.split(/\s+>\s+/).map((x) => `<span>${mk(x)}</span>`).join("<i>→</i>")}</div>`;
  if (k === "big") return `<div class="sw-big">${a.split(/\s*;\s*/).filter(Boolean).map((x) => { const [v, ...r] = x.split(" "); const [lb, sub] = r.join(" ").split(/\s*\|\s*/); return `<div><b class="${col(v)}">${mk(v)}</b><span>${mk(lb || "")}</span>${sub ? `<small>${mk(sub)}</small>` : ""}</div>`; }).join("")}</div>`;
  if (k === "duo") return `<div class="sw-duo">${a.split(/\s*\|\|\s*/).map((c, i, A) => { const [h, v, sub] = c.split(/\s*\|\s*/); return `<div class="${i === A.length - 1 && A.length > 1 ? "hl" : ""}"><span>${mk(h || "")}</span><b class="${col(v || "")}">${mk(v || "")}</b>${sub ? `<small>${mk(sub)}</small>` : ""}</div>`; }).join('<i class="vs">vs</i>')}</div>`;
  if (k === "grid") { const G = a.split(/\s*;\s*/).filter(Boolean); return `<div class="sw-grid${G.length > 4 && G.length % 3 === 0 ? " c3" : G.length === 4 || G.length === 8 ? " c4" : ""}">${G.map((x) => { const [h, sub] = x.split(/\s*\|\s*/), [ic, ...t] = h.split(" "); return `<div><em>${ic}</em><b>${mk(t.join(" "))}</b>${sub ? `<small>${mk(sub)}</small>` : ""}</div>`; }).join("")}</div>`; }
  return "";
}
function mdRich(t) {
  const parts = []; let buf = [];
  let ml = null;
  for (const l of String(t || "").split("\n")) {
    if (ml) { if (l.trim() === "]]") { if (buf.length) parts.push(mdHtml(buf.join("\n"))); buf = []; { const hd = ml[0].match(/^(analogs|vs|plans|themes)\s+(.*)$/i); BW.push({ k: hd[1].toLowerCase(), a: [hd[2], ...ml.slice(1)].join("\n") }); } parts.push(`<div class="bw" data-bw="${BW.length - 1}"><p class="note">그림 불러오는 중…</p></div>`); ml = null; } else ml.push(l); continue; }
    if (/^\[\[(analogs|vs|plans|themes)\s/i.test(l.trim()) && !/\]\]\s*$/.test(l.trim())) { ml = [l.trim().replace(/^\[\[/, "")]; continue; }
    const sw = l.trim().match(/^\[\[(big|duo|flow|kick|grid|part|say)\s+(.+?)\]\]$/i); if (sw) { if (buf.length) parts.push(mdHtml(buf.join("\n"))); buf = []; parts.push(slw(sw[1].toLowerCase(), sw[2].trim())); continue; }
    const m = l.trim().match(/^\[\[(chart|tv|bars|pie|fin|f13|f13bt|f13rank|f13top|f13move|analog|whatif)\s+(.+?)\]\]$/i); if (m) { if (buf.length) parts.push(mdHtml(buf.join("\n"))); buf = []; BW.push({ k: m[1].toLowerCase(), a: m[2].trim() }); parts.push(`<div class="bw" data-bw="${BW.length - 1}"><p class="note">그림 불러오는 중…</p></div>`); } else buf.push(l); }
  if (buf.length) parts.push(mdHtml(buf.join("\n"))); return parts.join("");
}
const KO_SYM = { NVDA: "엔비디아", MSFT: "마이크로소프트", META: "메타", GOOGL: "알파벳(구글)", GOOG: "알파벳(구글)", AMZN: "아마존", AAPL: "애플", TSLA: "테슬라", ORCL: "오라클", CRWV: "코어위브", PLTR: "팔란티어", AMD: "AMD", AVGO: "브로드컴", MU: "마이크론", TSM: "TSMC", INTC: "인텔", QCOM: "퀄컴", ARM: "ARM", SMCI: "슈퍼마이크로", "BRK-B": "버크셔 해서웨이", SPY: "S&P 500 (SPY)", RSP: "S&P 500 동일비중 (RSP)", QQQ: "나스닥100 (QQQ)", SOXX: "반도체 ETF (SOXX)", SMH: "반도체 ETF (SMH)", XLU: "유틸리티 ETF", XLP: "필수소비재 ETF", XLE: "에너지 ETF", XLF: "금융 ETF", GLD: "금 ETF", TLT: "미 장기채 ETF", UUP: "달러 ETF", ARKK: "ARK 혁신 ETF", SOXS: "반도체 3배 인버스", SQQQ: "나스닥 3배 인버스", SH: "S&P 500 인버스", "^IXIC": "나스닥", "^GSPC": "S&P 500", "^SOX": "필라델피아 반도체", "^DJI": "다우", "^KS11": "코스피", "^KQ11": "코스닥", "^VIX": "VIX", "^TNX": "미 10년물 금리", "KRW=X": "원/달러", "GC=F": "금", "CL=F": "WTI 유가", "BTC-USD": "비트코인", "005930.KS": "삼성전자", "000660.KS": "SK하이닉스", "069500.KS": "KODEX 200", "114800.KS": "KODEX 인버스", "035420.KS": "네이버", "035720.KS": "카카오", "005380.KS": "현대차", "373220.KS": "LG에너지솔루션", V: "비자", MA: "마스터카드", AXP: "아메리칸 익스프레스", KO: "코카콜라", BAC: "뱅크오브아메리카", OXY: "옥시덴탈", CVX: "셰브런", KHC: "크래프트 하인즈", MCO: "무디스", CB: "처브", KR: "크로거", DVA: "다비타", VRSN: "베리사인", SIRI: "시리우스XM", UNH: "유나이티드헬스", JPM: "JP모건", GS: "골드만삭스", WFC: "웰스파고", C: "씨티그룹", UBER: "우버", NFLX: "넷플릭스", LLY: "일라이 릴리", NVO: "노보 노디스크", JNJ: "존슨앤드존슨", PG: "P&G", WMT: "월마트", COST: "코스트코", HD: "홈디포", MCD: "맥도날드", SBUX: "스타벅스", NKE: "나이키", DIS: "디즈니", CMG: "치폴레", HLT: "힐튼", BKNG: "부킹홀딩스", ADBE: "어도비", CRM: "세일즈포스", NOW: "서비스나우", SHOP: "쇼피파이", PYPL: "페이팔", COIN: "코인베이스", HOOD: "로빈후드", BABA: "알리바바", PDD: "핀둬둬", JD: "징둥", BIDU: "바이두", SE: "씨", CPNG: "쿠팡", MELI: "메르카도리브레", ASML: "ASML", LRCX: "램리서치", AMAT: "어플라이드 머티리얼즈", KLAC: "KLA", TXN: "텍사스 인스트루먼트", ADI: "아나로그 디바이스", MRVL: "마벨", ANET: "아리스타", DELL: "델", HPE: "HPE", IBM: "IBM", CSCO: "시스코", VST: "비스트라", CEG: "컨스텔레이션 에너지", GEV: "GE 버노바", GE: "GE 에어로스페이스", CAT: "캐터필러", DE: "디어", LMT: "록히드 마틴", RTX: "RTX", BA: "보잉", XOM: "엑슨모빌", SPGI: "S&P 글로벌", BX: "블랙스톤", KKR: "KKR", APO: "아폴로", BRKB: "버크셔 해서웨이", "BRK.B": "버크셔 해서웨이", IWM: "러셀2000 ETF", EEM: "신흥국 ETF", IVV: "S&P 500 (IVV)", VOO: "S&P 500 (VOO)", VTI: "미국 전체 ETF", IEMG: "신흥국 ETF", SLV: "은 ETF", IAU: "금 ETF", XLK: "기술 ETF", SNOW: "스노우플레이크", PLTR: "팔란티어", XLV: "헬스케어 ETF", XLI: "산업재 ETF", XLC: "커뮤니케이션 ETF", XLY: "경기소비재 ETF", XLB: "소재 ETF", XLRE: "리츠 ETF", MAGS: "매그니피센트7 ETF", "SPY/RSP": "대형주 쏠림 (SPY÷RSP)", "SOXX/RSP": "반도체 ÷ 동일비중 S&P", "SOXX/SPY": "반도체 ÷ S&P 500" };
try { for (const k in KO_SYM) if (typeof PS_N === "object" && !PS_N[k]) PS_N[k] = KO_SYM[k]; } catch (e) {}
// 한글 이름 + (티커). 지수·환율·나누기는 티커 없이
const koN = (sym, fb) => { const n = KO_SYM[sym] || fb || sym; if (!sym || n === sym || /[(^=/]/.test(sym) || n.includes("(")) return n; return `${n} (${String(sym).replace(/\.(KS|KQ)$/, "")})`; };
const BWC = ["#2563eb", "#e11d48", "#f59e0b", "#10b981", "#7c3aed", "#0891b2", "#db2777", "#65a30d", "#ea580c", "#64748b", "#0f766e", "#a16207", "#be185d", "#4338ca", "#15803d", "#9f1239"];
const bwDark = () => getComputedStyle(document.documentElement).getPropertyValue("--ink").trim().toLowerCase() === "#e8ecf1";
// 차트 위 범례: 선마다 켜고 끄기 + 주요 지수 넣기 (opt.mode: "pct" 시작=0%, "won" 금액, 없으면 지수 추가 안 함)
const BW_IDX = [["^GSPC", "S&P 500"], ["^IXIC", "나스닥"], ["^SOX", "필라델피아 반도체"], ["^DJI", "다우"], ["^KS11", "코스피"], ["^KQ11", "코스닥"], ["GC=F", "금"], ["^TNX", "미 10년물"], ["KRW=X", "원/달러"], ["BTC-USD", "비트코인"]];
function bwChartT(el, series, pctMode, opt = {}) {
  const leg = document.createElement("div"); leg.className = "row bw-leg"; el.appendChild(leg);
  let ix = null; if (opt.mode) { ix = document.createElement("div"); ix.className = "row bw-ix"; el.appendChild(ix); }
  const h = bwChart(el, series, pctMode, opt.xi, opt.mode === "won" ? (v) => won0(v) : opt.mode === "pct" ? (v) => (v > 0 ? "+" : "") + v.toFixed(1) + "%" : null); if (!h) return;
  const items = series.map((x, i) => ({ ...x, color: x.color || BWC[i % BWC.length], sr: h.srs[i], on: true, amt: opt.amt }));
  const paint = () => { leg.innerHTML = items.map((x, i) => opt.bars && !x.top ? "" : `<button type="button" class="pill" data-bwl="${i}" aria-pressed="${x.on}" style="border-color:${x.color}"><span style="color:${x.color}">●</span> ${x.link ? `<span class="bw-pp" data-bwp="${esc(x.link)}" title="누구인지 보기">${esc(x.name)}</span>` : esc(x.name)}${x.v != null ? ` <span class="${ud(x.v)}">${opt.mode === "won" ? won0(x.amt * (1 + x.v / 100)) : pct(x.v)}</span>` : ""}</button>`).join("") + `<button type="button" class="pill" data-bwl="all">다 켜기</button><button type="button" class="pill" data-bwl="none">다 끄기</button>`; };
  paint();
  const tog = (k) => { items.forEach((x, i) => { if (k === "all") x.on = true; else if (k === "none") x.on = false; else if (+k === i) x.on = !x.on; x.sr.applyOptions({ visible: x.on }); }); paint(); el.querySelectorAll("[data-bwr]").forEach((r) => (r.style.opacity = items[+r.dataset.bwr]?.on === false ? 0.35 : 1)); };
  el.bwToggle = tog;
  leg.onclick = (e) => { if (e.target.closest("[data-bwp]")) return; const b = e.target.closest("[data-bwl]"); if (!b) return; tog(b.dataset.bwl); };
  if (ix) {
    const t0 = series[0]?.data?.[0]?.time; ix.innerHTML = `<span class="note" style="margin:0">지수 넣기:</span>` + BW_IDX.map(([sy, n]) => `<button type="button" class="pill" data-bwi="${sy}">+ ${n}</button>`).join("");
    ix.onclick = async (e) => { const b = e.target.closest("[data-bwi]"); if (!b || b.disabled) return; b.disabled = true; const sy = b.dataset.bwi;
      try { const g = await api(`op=chart&s=${encodeURIComponent(sy)}&r=5y&i=1d`); const rows = (g.rows || []).filter((r) => r.c != null && r.d >= t0); if (!rows.length) throw 0; const b0 = rows[0].c;
        const color = ["#64748b", "#0f766e", "#a16207", "#be185d", "#4338ca", "#15803d", "#b45309", "#334155", "#9f1239", "#0369a1"][items.length % 10];
        const data = rows.map((r) => ({ time: r.d, value: opt.mode === "won" ? Math.round((opt.amt * r.c) / b0) : Math.round((r.c / b0 - 1) * 10000) / 100 }));
        const sr = h.ch.addLineSeries({ color, lineWidth: 2, lineStyle: 1, priceLineVisible: false, title: BW_IDX.find((x) => x[0] === sy)[1] }); sr.setData(data);
        items.push({ name: BW_IDX.find((x) => x[0] === sy)[1], color, sr, on: true, top: true, v: (rows.at(-1).c / b0 - 1) * 100, amt: opt.amt }); b.textContent = "✓ " + b.textContent.slice(2); paint();
      } catch { b.disabled = false; b.textContent = "못 받음"; } };
  }
  items.forEach((x) => (x.amt = opt.amt));
  return { ch: h.ch, items };
}
document.addEventListener("click", (e) => { const r = e.target.closest("[data-bwr]"); if (!r || e.target.closest("[data-bwp]")) return; const w = r.closest(".bw"); w?.bwToggle?.(r.dataset.bwr); });
const bwDay = (t, xi) => { const ms = typeof t === "string" ? Date.parse(t) : typeof t === "object" ? Date.UTC(t.year, t.month - 1, t.day) : t * 1000; return Math.round((ms - xi) / 864e5) + "일"; };
const won0 = (v) => (Math.abs(v) >= 1e8 ? (v / 1e8).toFixed(2) + "억" : Math.round(v / 1e4).toLocaleString("ko-KR") + "만") + "원";
function bwChart(el, series, pctMode, xi, pf) {
  if (!window.LightweightCharts) { el.insertAdjacentHTML("beforeend", `<p class="note">차트를 못 불러왔어요.</p>`); return null; }
  const box = document.createElement("div"); box.style.height = "320px"; el.appendChild(box); const dk = bwDark();
  const ch = lwChart(box, { autoSize: true, layout: { background: { color: "transparent" }, textColor: dk ? "#cbd5e1" : "#374151" }, grid: { vertLines: { visible: false }, horzLines: { color: dk ? "#2d3440" : "#eef0f3" } }, timeScale: { borderVisible: false, ...(xi ? { tickMarkFormatter: (t) => bwDay(t, xi) } : {}) }, rightPriceScale: { borderVisible: false }, handleScroll: false, handleScale: false, localization: { ...(xi ? { timeFormatter: (t) => "고점 후 " + bwDay(t, xi) } : {}), ...(pf ? { priceFormatter: pf } : {}) } });
  const srs = []; series.forEach((x, i) => { const sr = series.length === 1 && !pctMode ? ch.addAreaSeries({ lineColor: BWC[0], topColor: BWC[0] + "33", bottomColor: "transparent", lineWidth: 2, priceLineVisible: false }) : ch.addLineSeries({ color: x.color || BWC[i % BWC.length], lineWidth: x.w || 2, priceLineVisible: false, title: x.name, lineStyle: x.dash ? 2 : 0 }); const seen = new Set(); sr.setData((x.data || []).filter((p) => p && Number.isFinite(p.value) && p.time && !seen.has(String(p.time)) && seen.add(String(p.time))).sort((a1, b1) => (String(a1.time) < String(b1.time) ? -1 : 1))); srs.push(sr); });
  ch.timeScale().fitContent(); return { ch, srs };
}
const bwLeg = (items) => `<div class="row" style="gap:10px;margin:6px 0">${items.map((x, i) => `<span style="font-size:13px;font-weight:700"><span style="color:${x.color || BWC[i % BWC.length]}">●</span> ${esc(x.name)}${x.v != null ? ` <span class="${ud(x.v)}">${pct(x.v)}</span>` : ""}</span>`).join("")}</div>`;
const bwKV = (a) => { const [ttl, body] = a.includes("|") ? a.split("|") : ["", a]; return { ttl: ttl.trim(), kv: body.split(",").map((x) => x.trim()).filter(Boolean).map((x) => { const m = x.match(/^(.*?)\s+(-?[\d.]+)%?$/); return m ? [m[1], +m[2]] : null; }).filter(Boolean) }; };
async function bwFill(el, w) {
  const { k, a } = w; el.innerHTML = "";
  try {
    if (k === "chart") {
      const [symsS, rg0] = a.split(/\s+/), syms = symsS.split(",").filter(Boolean).slice(0, 12), rg = ["1mo", "3mo", "6mo", "1y", "2y", "5y", "10y", "max"].includes(rg0) ? rg0 : "1y";
      const g1 = (x) => api(`op=chart&s=${encodeURIComponent(x)}&r=${rg}&i=${["5y", "10y", "max"].includes(rg) ? "1wk" : "1d"}`).catch(() => null);
      // "SPY/RSP" = 두 종목 나누기 (올라가면 앞쪽이 더 강함)
      const gs = await Promise.all(syms.map(async (x) => { if (!x.includes("/")) return g1(x); const [p1, p2] = x.split("/"), [A, Bq] = await Promise.all([g1(p1), g1(p2)]); if (!A?.rows || !Bq?.rows) return null; const M = new Map(Bq.rows.filter((r) => r.c).map((r) => [r.d, r.c])); return { name: `${koN(p1)} ÷ ${koN(p2)}`, rows: A.rows.filter((r) => r.c != null && M.has(r.d)).map((r) => ({ d: r.d, c: r.c / M.get(r.d) })) }; }));
      const ok = syms.map((x, i) => ({ x, g: gs[i] })).filter((v) => v.g?.rows?.length);
      if (!ok.length) throw 0;
      const many = ok.length > 1, ser = ok.map(({ x, g }) => { const rows = g.rows.filter((r) => r.c != null), b = rows[0].c; return { name: koN(x, g.name), v: (rows.at(-1).c / b - 1) * 100, data: rows.map((r) => ({ time: r.d, value: many ? Math.round((r.c / b - 1) * 10000) / 100 : r.c })) }; });
      el.insertAdjacentHTML("beforeend", `<div class="bw-t">${many ? "수익률 비교 (시작 = 0%)" : esc(ser[0].name) + " 주가"} · ${esc(rg)}</div>`); bwChartT(el, ser, many, many ? { mode: "pct" } : {});
      const rat = ok.filter((o) => o.x.includes("/")); if (rat.length) el.insertAdjacentHTML("beforeend", `<div class="fn-judge"><b>📌 데이터로 본 결론</b><ul>${rat.map((o) => { const rr = o.g.rows.filter((r) => r.c != null), v = (rr.at(-1).c / rr[0].c - 1) * 100, [p1, p2] = o.x.split("/"); return `<li>${esc(koN(p1))} ÷ ${esc(koN(p2))}: ${esc(rr[0].d)} → ${esc(rr.at(-1).d)} <b class="${ud(v)}">${pct(v)}</b> → ${v > 0 ? `<b>${esc(koN(p1))} 쪽으로 돈이 더 몰렸어요</b>` : `${esc(koN(p2))} 쪽이 더 강했어요`}</li>`; }).join("")}</ul></div>`);
    } else if (k === "tv") {
      el.innerHTML = `<div class="bw-t">트레이딩뷰 · ${esc(a)}</div><iframe class="bw-tv" src="https://s.tradingview.com/widgetembed/?symbol=${encodeURIComponent(a)}&interval=D&theme=${bwDark() ? "dark" : "light"}&style=1&locale=kr&hide_side_toolbar=1&withdateranges=1&allow_symbol_change=1" loading="lazy"></iframe>`;
    } else if (k === "bars") {
      const { ttl, kv } = bwKV(a); const mx = Math.max(...kv.map((x) => Math.abs(x[1])), 1), neg = kv.some((x) => x[1] < 0);
      el.innerHTML = `${ttl ? `<div class="bw-t">${esc(ttl)}</div>` : ""}<div class="bw-bars">${kv.map(([n, v], i) => `<div class="r"><span class="n">${esc(n)}</span><span class="tr${neg ? " ng" : ""}"><i style="width:${(Math.abs(v) / mx) * (neg ? 50 : 100)}%;${neg ? (v < 0 ? "right:50%" : "left:50%") : "left:0"};background:${v < 0 ? css("--down") : BWC[i % BWC.length]}"></i></span><b class="${neg ? ud(v) : ""}">${v}${/%/.test(a) || neg ? "%" : ""}</b></div>`).join("")}</div>`;
    } else if (k === "pie") {
      const { ttl, kv } = bwKV(a); el.innerHTML = (ttl ? `<div class="bw-t">${esc(ttl)}</div>` : "") + bwPie(kv);
    } else if (k === "f13") {
      const d = await api("op=f13fund&cik=" + encodeURIComponent(a.split(/[\s,]/)[0])); if (!d?.rows?.length) throw 0;
      const top = d.rows.slice(0, 10), rest = Math.max(0, 100 - top.reduce((t, r) => t + r.w, 0));
      el.innerHTML = `<div class="bw-t"><span class="bw-pp" data-bwp="${esc(String(d.cik))}">${esc(d.star || d.name)}</span> · ${esc(d.period)} 기준 13F (제출 ${esc(d.filed)}) · 전체 ${d.count}종목</div>${Date.now() - Date.parse(d.filed) > 200 * 864e5 ? `<p class="msg no" style="margin:4px 0">⚠ ${esc(d.filed)} 이후 새 13F가 없어요 (공시를 멈췄거나 다른 회사 이름으로 내고 있을 수 있어요). 오래된 자료예요.</p>` : ""}<div class="bw-f13">${bwPie([...top.map((r) => [koN(r.t, r.ko || r.n), r.w]), ["그 외", Math.round(rest * 10) / 10]])}
      <table><tr><th>종목</th><th>비중</th><th>지난 분기 대비</th></tr>${top.map((r) => `<tr><td>${esc(koN(r.t, r.ko || r.n))}</td><td class="num">${r.w}%</td><td class="note">${esc(r.tag || (r.chg != null ? pct(r.chg) : ""))}</td></tr>`).join("")}</table></div>`;
    } else if (k === "analog") {
      // [[analog SYM | 기준일 | 과거일1, 과거일2 | 거래일 수]] 기준일부터 지금까지와, 과거 날짜부터 같은 길이를 0%로 맞춰 겹쳐요
      const [sym, d0, past, nS, labS, ttl] = a.split("|").map((x) => x.trim()), N = Math.min(400, +nS || 120), pd = (past || "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 5), labs = (labS || "").split(",").map((x) => x.trim());
      const g = await api(`op=chart&s=${encodeURIComponent(sym)}&r=max&i=1d`); const rows = (g.rows || []).filter((r) => r.c != null); if (!rows.length) throw 0;
      const win = (from, n) => { const i0 = rows.findIndex((r) => r.d >= from); if (i0 < 0) return null; const w = rows.slice(i0, i0 + n), b = w[0].c; return w.map((r, i) => ({ i, d: r.d, v: (r.c / b - 1) * 100 })); };
      let D0 = d0; if (/^peak/i.test(d0)) { const yr = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10); D0 = rows.filter((r) => r.d >= yr).reduce((m, r) => (r.c > m.c ? r : m)).d; }
      const cur = win(D0, N); if (!cur) throw 0; const L = Math.max(cur.length, ...pd.map((x) => win(x, N)?.length || 0));
      const ser = [{ name: `지금 (${D0} 고점부터)`, w: 3, data: cur }, ...pd.map((x, i) => ({ name: labs[i] ? `${labs[i]} (${x} 고점부터)` : `${x}~`, data: win(x, N) || [] }))].filter((x) => x.data.length);
      const corr = (A, B) => { const n = Math.min(A.length, B.length); if (n < 5) return null; const a1 = A.slice(0, n).map((x) => x.v), b1 = B.slice(0, n).map((x) => x.v), ma = a1.reduce((t, x) => t + x, 0) / n, mb = b1.reduce((t, x) => t + x, 0) / n; let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++) { sxy += (a1[i] - ma) * (b1[i] - mb); sxx += (a1[i] - ma) ** 2; syy += (b1[i] - mb) ** 2; } return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null; };
      const t0 = Date.UTC(2000, 0, 3); const toT = (i) => new Date(t0 + i * 864e5).toISOString().slice(0, 10);
      const S = ser.map((x, i) => ({ name: x.name, w: x.w, color: i ? undefined : "#e11d48", v: x.data.at(-1).v, data: x.data.map((p) => ({ time: toT(p.i), value: Math.round(p.v * 100) / 100 })) }));
      el.insertAdjacentHTML("beforeend", `<div class="bw-t">${esc(ttl || koN(sym, g.name) + " · 지금 vs 과거")}</div><p class="note" style="margin:0 0 4px">각 하락이 시작된 고점을 0%로 맞춰 겹쳤어요 · 가로축 = 고점 뒤 거래일 수</p>`); bwChartT(el, S, true, { xi: t0 });
      el.querySelector("div[style*='height']")?.insertAdjacentHTML("afterend", "");
      const mdd = (d) => { let pk = -1e9, m = 0; d.forEach((p) => { const lv = 100 + p.v; pk = Math.max(pk, lv); m = Math.min(m, (lv / pk - 1) * 100); }); return m; };
      el.insertAdjacentHTML("beforeend", `<table style="margin-top:8px;font-size:13px"><tr><th>구간</th><th>지금과 닮은 정도</th><th>같은 기간 최대 하락</th><th>그 기간 끝 수익률</th><th>${N}일 전체 끝</th></tr>${ser.map((x, i) => { const c = i ? corr(cur, x.data) : 1, n = cur.length, part = x.data.slice(0, n); return `<tr><td>${esc(x.name)}</td><td class="num">${c == null ? "-" : i ? Math.round(c * 100) + "%" : "기준"}</td><td class="num down">${mdd(part).toFixed(1)}%</td><td class="num ${ud(part.at(-1)?.v)}">${pct(part.at(-1)?.v)}</td><td class="num ${ud(x.data.at(-1).v)}">${pct(x.data.at(-1).v)}</td></tr>`; }).join("")}</table><p class="note" style="margin:4px 0 0">닮은 정도 = 지금 구간 길이만큼 두 선의 모양이 얼마나 같이 움직였는지 (상관계수). 100%에 가까울수록 비슷해요.</p>`);
    } else if (k === "whatif") {
      // [[whatif 금액 | 시작일 또는 peak:SYM | SYM, SYM, 현금]] 그날 금액을 각각 넣었다면 지금 얼마
      const [amtS, startS, symS] = a.split("|").map((x) => x.trim()), amt = +String(amtS).replace(/[^\d]/g, "") || 1e8, syms = (symS || "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 24);
      let start = startS;
      if (/^peak:/i.test(startS)) { const ps = startS.slice(5).trim(), g = await api(`op=chart&s=${encodeURIComponent(ps)}&r=1y&i=1d`); const rr = (g.rows || []).filter((r) => r.c != null); start = rr.reduce((m, r) => (r.c > m.c ? r : m)).d; }
      const gs = await Promise.all(syms.map((x) => (/^(현금|cash)$/i.test(x) ? null : api(`op=chart&s=${encodeURIComponent(x)}&r=2y&i=1d`).catch(() => null))));
      const ser = syms.map((x, i) => { if (/^(현금|cash)$/i.test(x)) return { name: "현금 그대로", cash: true }; const rows = (gs[i]?.rows || []).filter((r) => r.c != null && r.d >= start); if (!rows.length) return null; const b = rows[0].c; return { name: koN(x, gs[i].name ? `${gs[i].name} (${x})` : x), rows: rows.map((r) => ({ time: r.d, value: Math.round((amt * r.c) / b) })) }; }).filter(Boolean);
      const ref = ser.find((x) => x.rows)?.rows || []; ser.forEach((x) => { if (x.cash) x.rows = ref.map((r) => ({ time: r.time, value: amt })); });
      const won = (v) => (Math.abs(v) >= 1e8 ? (v / 1e8).toFixed(2) + "억" : Math.round(v / 1e4).toLocaleString("ko-KR") + "만") + "원";
      const S = ser.map((x, i) => ({ name: x.name, color: x.cash ? "#94a3b8" : undefined, dash: x.cash, v: (x.rows.at(-1).value / amt - 1) * 100, data: x.rows }));
      el.insertAdjacentHTML("beforeend", `<div class="bw-t">${start}에 ${won(amt)}을 넣었다면 · 지금(${ref.at(-1)?.time || ""})까지 평가금액 (달러 자산은 환율 변화 제외)</div>`); bwChartT(el, S, true, { mode: "won", amt, bars: true });
      el.insertAdjacentHTML("beforeend", `<div class="bw-bars" style="margin-top:8px">${S.map((x, i) => ({ ...x, oi: i })).sort((x, y) => y.v - x.v).map((x, i) => `<div class="r" data-bwr="${x.oi}" style="cursor:pointer" title="눌러서 차트 선 켜고 끄기"><span class="n"><span style="color:${x.color || BWC[x.oi % BWC.length]}">●</span> ${i + 1}. ${esc(x.name)}</span><span class="tr ng"><i style="width:${Math.min(50, (Math.abs(x.v) / Math.max(...S.map((z) => Math.abs(z.v)), 1)) * 50)}%;${x.v < 0 ? "right:50%" : "left:50%"};background:${x.v < 0 ? css("--down") : css("--up")}"></i></span><b class="${ud(x.v)}">${won(amt * (1 + x.v / 100))}</b></div>`).join("")}</div>`);
    } else if (k === "vs") {
      // [[vs 주제 | 왼쪽 이름 | 오른쪽 이름 ⏎ L | 사람 | 말 ⏎ R | 사람 | 말 ... ]]
      const L = a.split("\n").map((x) => x.trim()).filter(Boolean), [topic, ln, rn] = L[0].split("|").map((x) => x.trim());
      const it = L.slice(1).map((x) => x.split("|").map((y) => y.trim())).filter((x) => /^[LR]$/i.test(x[0]));
      const side = (k2) => it.filter((x) => x[0].toUpperCase() === k2).map((x) => `<div class="vs-p"><b>${esc(x[1] || "")}</b>${x[3] ? `<small>${esc(x[3])}</small>` : ""}<p>${esc(x[2] || "")}</p></div>`).join("");
      el.classList.add("vs"); el.innerHTML = `${topic ? `<div class="vs-t">${esc(topic)}</div>` : ""}<div class="vs-g md"><div class="vs-l"><div class="vs-h">🔴 ${esc(ln || "거품이다")} <span>${it.filter((x) => x[0].toUpperCase() === "L").length}</span></div>${side("L")}</div><div class="vs-mid">VS</div><div class="vs-r"><div class="vs-h">🟢 ${esc(rn || "아니다")} <span>${it.filter((x) => x[0].toUpperCase() === "R").length}</span></div>${side("R")}</div></div>`;
      bwLinkNames(el);
    } else if (k === "themes") {
      // 여러 줄: 첫 줄 "금액 | peak:SYM 또는 시작일", 다음 줄마다 "테마 | SYM,SYM,... | 한 줄 설명" → 테마 평균(똑같이 나눠 담기) 비교 + 테마별 종목
      const Ls = a.split("\n").map((x) => x.trim()).filter(Boolean), [amtS, stS] = Ls[0].split("|").map((x) => x.trim()), amt = +String(amtS).replace(/[^\d]/g, "") || 1e8;
      const TH = Ls.slice(1).map((l) => { const [n, sy, desc] = l.split("|").map((x) => (x || "").trim()); return { n, desc, syms: (sy || "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 12) }; }).filter((t) => t.syms.length);
      let start = stS;
      if (/^peak:/i.test(stS)) { const ps = stS.slice(5).trim(), g = await api(`op=chart&s=${encodeURIComponent(ps)}&r=1y&i=1d`); const rr = (g.rows || []).filter((r) => r.c != null); start = rr.reduce((m, r) => (r.c > m.c ? r : m)).d; }
      const all = [...new Set(TH.flatMap((t) => t.syms))], G = {};
      await Promise.all(all.map(async (x) => { const g = await api(`op=chart&s=${encodeURIComponent(x)}&r=2y&i=1d`).catch(() => null); const rows = (g?.rows || []).filter((r) => r.c != null && r.d >= start); if (rows.length > 1) G[x] = { name: koN(x, g.name), rows }; }));
      const won = won0, curveOf = (x) => G[x].rows.map((r) => ({ time: r.d, value: Math.round((amt * r.c) / G[x].rows[0].c) }));
      const avgOf = (syms) => { const ok = syms.filter((x) => G[x]); if (!ok.length) return null; const days = [...new Set(ok.flatMap((x) => G[x].rows.map((r) => r.d)))].sort(), last = {}, M = ok.map((x) => new Map(G[x].rows.map((r) => [r.d, r.c / G[x].rows[0].c])));
        return days.map((d) => { ok.forEach((x, i) => { const v = M[i].get(d); if (v != null) last[x] = v; }); const vs = ok.map((x) => last[x] ?? 1); return { time: d, value: Math.round((amt * vs.reduce((t, v) => t + v, 0)) / vs.length) }; }); };
      TH.forEach((t) => { t.avg = avgOf(t.syms); t.v = t.avg ? (t.avg.at(-1).value / amt - 1) * 100 : null; t.mem = t.syms.filter((x) => G[x]).map((x) => { const c = curveOf(x); return { x, name: G[x].name, data: c, v: (c.at(-1).value / amt - 1) * 100 }; }).sort((p1, p2) => p2.v - p1.v); });
      const T = TH.filter((t) => t.avg), mx = (A) => Math.max(...A.map((z) => Math.abs(z.v)), 1);
      const bars = (A) => `<div class="bw-bars" style="margin-top:8px">${A.map((x, oi) => ({ ...x, oi })).sort((p1, p2) => p2.v - p1.v).map((x, i) => `<div class="r" data-bwr="${x.oi}" style="cursor:pointer"><span class="n"><span style="color:${x.color || BWC[x.oi % BWC.length]}">●</span> ${["🥇", "🥈", "🥉"][i] || i + 1 + "."} ${esc(x.name)}</span><span class="tr ng"><i style="width:${(Math.abs(x.v) / mx(A)) * 50}%;${x.v < 0 ? "right:50%" : "left:50%"};background:${x.v < 0 ? css("--down") : css("--up")}"></i></span><b class="${ud(x.v)}">${won(amt * (1 + x.v / 100))} <small>${pct(x.v)}</small></b></div>`).join("")}</div>`;
      el.innerHTML = `<div class="bw-t">테마 ${T.length}개 평균 · ${esc(start)}에 테마마다 ${won(amt)}을 종목들에 똑같이 나눠 담았다면</div><div class="bw" id="thAll${BW.length}"></div>${T.map((t, i) => `<div class="th-sec"><h3>${esc(t.n)} <span class="${ud(t.v)}">${pct(t.v)}</span></h3>${t.desc ? `<p class="mo-p">${esc(t.desc)}</p>` : ""}<div class="row" style="gap:6px;font-size:13px;margin:4px 0"><span class="chip">🥇 ${esc(t.mem[0].name)} ${pct(t.mem[0].v)}</span>${t.mem.length > 1 ? `<span class="chip">꼴찌 ${esc(t.mem.at(-1).name)} ${pct(t.mem.at(-1).v)}</span>` : ""}<span class="chip">오른 종목 ${t.mem.filter((m) => m.v > 0).length}/${t.mem.length}</span></div><div class="bw th-c"></div></div>`).join("")}`;
      const ov = el.querySelector(".bw"), OS = T.map((t) => ({ name: `${t.n} 평균`, top: false, data: t.avg, v: t.v }));
      bwChartT(ov, OS, true, { mode: "won", amt, bars: true }); ov.insertAdjacentHTML("beforeend", bars(OS));
      el.querySelectorAll(".th-c").forEach((box, i) => { const t = T[i], S = [{ name: `${t.n} 평균`, top: true, w: 3, color: css("--ink") || "#111827", data: t.avg, v: t.v }, ...t.mem.map((m) => ({ name: m.name, w: 1, data: m.data, v: m.v }))];
        if (bwDark()) S[0].color = "#f2b632"; bwChartT(box, S, true, { mode: "won", amt, bars: true }); box.insertAdjacentHTML("beforeend", bars(S)); });
    } else if (k === "plans") {
      // 여러 줄: 첫 줄 "금액 | peak:SYM 또는 시작일", 다음 줄마다 "이름 | 한 줄 설명 | 시작 SYM; 신호 SYM:50+GLD:50; ..."
      // 신호: YYYY-MM-DD · dd:-10 (기준 지수 고점 대비 -10%) · ma50dn / ma50up (50일선 아래로·위로) · bounce:+10 (바닥 대비 +10%)
      const Ls = a.split("\n").map((x) => x.trim()).filter(Boolean), [amtS, stS] = Ls[0].split("|").map((x) => x.trim()), amt = +String(amtS).replace(/[^\d]/g, "") || 1e8;
      const refS = /^peak:/i.test(stS) ? stS.slice(5).trim() : "^SOX", rg = await api(`op=chart&s=${encodeURIComponent(refS)}&r=2y&i=1d`), ref = (rg.rows || []).filter((r) => r.c != null); if (!ref.length) throw 0;
      const yr = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10), start = /^peak:/i.test(stS) ? ref.filter((r) => r.d >= yr).reduce((m, r) => (r.c > m.c ? r : m)).d : stS;
      ref.forEach((r, i) => { if (i >= 49) r.ma = ref.slice(i - 49, i + 1).reduce((t, x) => t + x.c, 0) / 50; });
      const R = ref.filter((r) => r.d >= start), cash = (x) => /^(현금|cash)$/i.test(x);
      const parseW = (t) => t.split("+").map((x) => { const [sy, w] = x.trim().split(":"); return [sy.trim(), w ? +w / 100 : null]; }).map((x, i, A) => [x[0], x[1] ?? 1 / A.length]);
      const SC = Ls.slice(1).map((l) => { const [n, desc, st] = l.split("|").map((x) => (x || "").trim()); return { n, desc, steps: (st || "").split(";").map((x) => x.trim()).filter(Boolean).map((x) => { const m = x.match(/^(\S+)\s+(.+)$/); return m ? { tr: m[1], w: parseW(m[2]) } : null; }).filter(Boolean) }; }).filter((x) => x.steps.length);
      const syms = [...new Set(SC.flatMap((x) => x.steps.flatMap((st) => st.w.map((w) => w[0]))).filter((x) => !cash(x)))];
      const gs = await Promise.all(syms.map((x) => api(`op=chart&s=${encodeURIComponent(x)}&r=2y&i=1d`).catch(() => null))), PX = {};
      syms.forEach((x, i) => { const M = new Map(); (gs[i]?.rows || []).forEach((r) => r.c != null && M.set(r.d, r.c)); PX[x] = M; });
      const px = (sy, d, last) => (cash(sy) ? 1 : PX[sy]?.get(d) ?? last[sy]);
      const sigTxt = (tr) => /^\d{4}-/.test(tr) ? tr : tr.startsWith("dd:") ? `${koN(refS)} 고점 대비 ${tr.slice(3)}%` : tr === "ma50dn" ? `${koN(refS)} 50일선 아래로` : tr === "ma50up" ? `${koN(refS)} 50일선 위로 회복` : tr.startsWith("bounce:") ? `${koN(refS)} 바닥 대비 ${tr.slice(7)}% 반등` : tr;
      const hit = (tr, i, from, pk, lo) => { const r = R[i]; if (/^\d{4}-/.test(tr)) return r.d >= tr; if (tr.startsWith("dd:")) return (r.c / pk - 1) * 100 <= +tr.slice(3); if (tr === "ma50dn") return r.ma && r.c < r.ma; if (tr === "ma50up") return r.ma && r.c > r.ma; if (tr.startsWith("bounce:")) return (r.c / lo - 1) * 100 >= +tr.slice(7); return false; };
      const res = SC.map((sc) => { let units = {}, last = {}, si = 0, pk = R[0].c, lo = R[0].c; const done = [], curve = [];
        R.forEach((r, i) => { syms.forEach((sy) => { const p = PX[sy].get(r.d); if (p != null) last[sy] = p; }); pk = Math.max(pk, r.c); lo = Math.min(lo, r.c);
          let V = i === 0 ? amt : Object.entries(units).reduce((t, [sy, u]) => t + u * (px(sy, r.d, last) || 0), 0);
          const st = sc.steps[si]; if (st && (si === 0 ? i === 0 : hit(st.tr, i, null, pk, lo))) { units = {}; st.w.forEach(([sy, w]) => { const p = px(sy, r.d, last); if (p) units[sy] = (units[sy] || 0) + (V * w) / p; }); done.push({ d: r.d, st, i }); si++; lo = r.c; }
          curve.push({ time: r.d, value: Math.round(V) }); });
        return { ...sc, curve, done, v: (curve.at(-1).value / amt - 1) * 100 }; });
      const won = (v) => won0(v), wTxt = (w) => w.map(([sy, x]) => `${cash(sy) ? "현금" : koN(sy)}${w.length > 1 ? " " + Math.round(x * 100) + "%" : ""}`).join(" + ");
      el.insertAdjacentHTML("beforeend", `<div class="bw-t">시나리오 ${res.length}개 · ${esc(start)} (${esc(koN(refS))} 고점)에 ${won(amt)} · 신호대로 갈아탔다면 지금 얼마</div>`);
      const h = bwChartT(el, res.map((x) => ({ name: x.n, data: x.curve, v: x.v })), true, { mode: "won", amt, bars: true });
      h?.items.forEach((it, i) => res[i] && it.sr.setMarkers(res[i].done.slice(1).map((dn) => ({ time: dn.d, position: "aboveBar", color: BWC[i % BWC.length], shape: "circle", text: wTxt(dn.st.w).slice(0, 14) }))));
      const mx = Math.max(...res.map((x) => Math.abs(x.v)), 1);
      el.insertAdjacentHTML("beforeend", `<div class="bw-bars" style="margin-top:8px">${res.map((x, i) => ({ ...x, oi: i })).sort((x, y) => y.v - x.v).map((x, i) => `<div class="r" data-bwr="${x.oi}" style="cursor:pointer"><span class="n"><span style="color:${BWC[x.oi % BWC.length]}">●</span> ${["🥇", "🥈", "🥉"][i] || i + 1 + "."} ${esc(x.n)}</span><span class="tr ng"><i style="width:${(Math.abs(x.v) / mx) * 50}%;${x.v < 0 ? "right:50%" : "left:50%"};background:${x.v < 0 ? css("--down") : css("--up")}"></i></span><b class="${ud(x.v)}">${won(amt * (1 + x.v / 100))}</b></div>`).join("")}</div>
        <div class="pl-cards">${res.map((x, i) => `<div class="pl-c" style="border-left-color:${BWC[i % BWC.length]}"><h4>${esc(x.n)} <span class="${ud(x.v)}">${pct(x.v)}</span></h4>${x.desc ? `<p class="mo-p">${esc(x.desc)}</p>` : ""}<ol class="mo-steps">${x.steps.map((st, k2) => { const dn = x.done[k2]; return `<li><span class="dt">${dn ? esc(dn.d) : "아직 안 옴"}</span> <b>${esc(wTxt(st.w))}</b>${k2 ? ` <span class="note">← ${esc(sigTxt(st.tr))}</span>` : ` <span class="note">← 고점에서 시작</span>`}</li>`; }).join("")}</ol></div>`).join("")}</div>`);
    } else if (k === "analogs") {
      // 여러 줄: 첫 줄 "심볼 | 지금 시작(peak) | 거래일 수", 다음 줄마다 "과거 시작일 | 제목 | 한 줄 설명 | 날짜 내용; 날짜 내용"
      const L = a.split("\n").map((x) => x.trim()).filter(Boolean), [sym0, d0, nS] = L[0].split("|").map((x) => x.trim()), N = Math.min(500, +nS || 250);
      const P = L.slice(1).map((x) => { const [d, t, desc, ev] = x.split("|").map((y) => (y || "").trim()); return { d, t: (t || "").replace(/^(19|20)\d{2}년?\s*/, ""), desc, ev: (ev || "").split(";").map((y) => y.trim()).filter(Boolean).map((y) => { const m = y.match(/^(\d{4}-\d{2}-\d{2})\s+(.*)$/); return m ? { d: m[1], w: m[2] } : null; }).filter(Boolean) }; }).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x.d));
      const SY = [[sym0, ""], ["^IXIC", "나스닥"], ["^GSPC", "S&P 500"], ["^SOX", "반도체"], ["^KS11", "코스피"]].filter((x, i, A) => A.findIndex((y) => y[0] === x[0]) === i);
      // 지수마다 최근 1년 고점이 다름 → 고점 날짜·고점 대비 지금·고점 후 최저
      const PKS = await Promise.all(SY.map(async ([s1, n1]) => { try { const g1 = await api(`op=chart&s=${encodeURIComponent(s1)}&r=1y&i=1d`), rr = (g1.rows || []).filter((r) => r.c != null), pk = rr.reduce((m, r) => (r.c > m.c ? r : m)), af = rr.filter((r) => r.d >= pk.d), lo = af.reduce((m, r) => (r.c < m.c ? r : m)); return { s: s1, n: n1 || koN(s1, g1.name), d: pk.d, now: (rr.at(-1).c / pk.c - 1) * 100, lo: (lo.c / pk.c - 1) * 100, loD: lo.d, days: af.length - 1 }; } catch { return null; } }));
      const pkHtml = (cur) => `<table class="an-t" style="margin-bottom:8px"><tr><th>지수</th><th>최근 1년 고점</th><th>고점 대비 지금</th><th>고점 후 최저</th></tr>${PKS.filter(Boolean).map((x) => `<tr${x.s === cur ? ' class="now"' : ""}><td><a href="#" data-ans="${esc(x.s)}">${esc(x.n)}</a></td><td class="num"><b>${esc(x.d)}</b> <span class="note">(${x.days}거래일 전)</span></td><td class="num ${ud(x.now)}"><b>${pct(x.now)}</b></td><td class="num down">${pct(x.lo)} <span class="note">${esc(x.loD.slice(5))}</span></td></tr>`).join("")}</table>`;
      const run = async (sym) => {
        el.innerHTML = `<p class="note">계산 중…</p>`;
        const g = await api(`op=chart&s=${encodeURIComponent(sym)}&r=max&i=1d`); const rows = (g.rows || []).filter((r) => r.c != null); if (!rows.length) throw 0;
        let D0 = d0; if (/^peak/i.test(d0)) { const yr = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10); D0 = rows.filter((r) => r.d >= yr).reduce((m, r) => (r.c > m.c ? r : m)).d; }
        const win = (from, n) => { const i0 = rows.findIndex((r) => r.d >= from); if (i0 < 0 || rows[i0].d.slice(0, 4) !== from.slice(0, 4) && Date.parse(rows[i0].d) - Date.parse(from) > 30 * 864e5) return null; const w = rows.slice(i0, i0 + n), b = w[0].c; return w.map((r, i) => ({ i, d: r.d, v: (r.c / b - 1) * 100 })); };
        const cur = win(D0, N); if (!cur) throw 0;
        const corr = (A, B) => { const n = Math.min(A.length, B.length); if (n < 5) return null; let ma = 0, mb = 0; for (let i = 0; i < n; i++) { ma += A[i].v; mb += B[i].v; } ma /= n; mb /= n; let xy = 0, xx = 0, yy = 0; for (let i = 0; i < n; i++) { xy += (A[i].v - ma) * (B[i].v - mb); xx += (A[i].v - ma) ** 2; yy += (B[i].v - mb) ** 2; } return xx && yy ? xy / Math.sqrt(xx * yy) : null; };
        const mdd = (d) => { let pk = -1e9, m = 0; d.forEach((p) => { const lv = 100 + p.v; pk = Math.max(pk, lv); m = Math.min(m, (lv / pk - 1) * 100); }); return m; };
        // 고점부터: 최대 하락 · 바닥까지 거래일 · 고점 회복까지 거래일 (전체 자료로)
        const rec = (from) => { const i0 = rows.findIndex((r) => r.d >= from); if (i0 < 0) return null; const pc = rows[i0].c; let lo = i0, j = null; for (let k2 = i0 + 1; k2 < rows.length; k2++) { if (rows[k2].c < rows[lo].c) lo = k2; if (rows[k2].c >= pc && k2 > lo) { j = k2; break; } } return { dd: (rows[lo].c / pc - 1) * 100, tD: lo - i0, tDate: rows[lo].d, rD: j == null ? null : j - i0, rDate: j == null ? null : rows[j].d }; };
        const dur = (n) => (n == null ? "아직 못 올라옴" : n < 60 ? `${n}거래일` : `${n}거래일 (약 ${n < 250 ? Math.round(n / 21) + "개월" : (n / 250).toFixed(1) + "년"})`);
        const sim = (c) => (c == null ? "-" : `${Math.round(c * 100)}%`);
        const evH = (w) => { const k2 = w.indexOf(":"); return k2 > 0 ? [w.slice(0, k2).trim(), w.slice(k2 + 1).trim()] : [w, ""]; };
        const curR = rec(D0);
        // 과거도 '그 지수의 실제 고점'으로 맞춤: 적어 둔 날짜 앞뒤 25거래일 안에서 가장 높았던 날
        const pkNear = (d) => { const i = rows.findIndex((r) => r.d >= d); if (i < 0) return d; let m = i; for (let k2 = Math.max(0, i - 25); k2 < Math.min(rows.length, i + 26); k2++) if (rows[k2].c > rows[m].c) m = k2; return rows[m].d; };
        const C = P.map((p0) => { const p = { ...p0, d0: p0.d, d: pkNear(p0.d) }, w = win(p.d, N); if (!w) return null; const n = cur.length, r = rec(p.d), w2 = win(p.d, Math.min(1600, Math.max(N, (r?.rD ?? 1600) + 15))) || w; return { ...p, w, w2, c: corr(cur, w), r, mddN: mdd(w.slice(0, n)), endN: w[Math.min(n, w.length) - 1].v, mddAll: mdd(w), endAll: w.at(-1).v }; }).filter(Boolean).sort((x, y) => (x.c ?? -2) - (y.c ?? -2));
        const t0 = Date.UTC(2000, 0, 3), toT = (i) => new Date(t0 + i * 864e5).toISOString().slice(0, 10);
        const curS = { name: `지금 (${koN(sym, g.name)} 고점 ${D0}~)`, color: "#e11d48", w: 3, data: cur.map((p) => ({ time: toT(p.i), value: Math.round(p.v * 100) / 100 })) };
        el.innerHTML = pkHtml(sym) + `<div class="row" style="gap:4px;margin:0 0 6px"><span class="note" style="margin:0">기준 지수:</span>${SY.map(([s1, n1]) => `<button type="button" class="pill" data-ans="${esc(s1)}" aria-pressed="${s1 === sym}">${esc(n1 || g.name || s1)}</button>`).join("")}</div>
          <div class="bw-t">${esc(g.name || sym)} · 지금 vs 과거 ${C.length}개 한눈에 (고점 = 0%, 가로축 = 고점 후 거래일)</div><div class="an-all"></div>
          <table class="an-t"><tr><th>순서</th><th>과거</th><th>고점</th><th>닮은 정도</th><th>고점 대비 최대 하락</th><th>바닥까지</th><th>고점 회복까지</th><th>${N}일 뒤</th></tr>${C.map((x, i) => `<tr><td>${i + 1}</td><td><a href="#an-${i}" data-anj="${i}">${esc(x.d.slice(0, 4))} ${esc(x.t)}</a></td><td class="num">${esc(x.d)}</td><td class="num"><b>${sim(x.c)}</b></td><td class="num down"><b>${x.r ? x.r.dd.toFixed(1) + "%" : "-"}</b></td><td class="num">${x.r ? dur(x.r.tD) : "-"}</td><td class="num">${x.r ? dur(x.r.rD) : "-"}</td><td class="num ${ud(x.endAll)}">${pct(x.endAll)}</td></tr>`).join("")}<tr class="now"><td>-</td><td>지금</td><td class="num">${esc(D0)}</td><td class="num">기준</td><td class="num down"><b>${curR ? curR.dd.toFixed(1) + "%" : "-"}</b></td><td class="num">${curR ? dur(curR.tD) : "-"}</td><td class="num">${curR ? dur(curR.rD) : "-"}</td><td class="note">진행 중 (${cur.length}거래일째)</td></tr></table>
          <p class="note">닮은 정도가 낮은 것부터 → 높은 것 순서로 아래에서 하나씩 다뤄요.</p>
          ${C.map((x, i) => `<div class="an-sec" id="an-${i}"><div class="an-h"><span class="yr">${esc(x.d.slice(0, 4))}</span><h4>${esc(x.t)}</h4><span class="chip" style="font-weight:800">닮은 정도 ${sim(x.c)}</span></div>${x.desc ? `<p class="mo-p">${esc(x.desc)}</p>` : ""}<div class="an-c"></div>${x.ev.length ? `<ol class="mo-steps an-ev">${x.ev.map((e) => { const p = x.w.find((q) => q.d >= e.d); return `<li><span class="dt">${esc(e.d)}</span> ${p ? `<span class="note">(고점 후 ${p.i}일, ${pct(p.v)})</span>` : ""}<div><b>${esc(evH(e.w)[0])}</b> ${esc(evH(e.w)[1])}</div></li>`; }).join("")}</ol>` : ""}<div class="mo-dcs" style="margin-top:8px">${x.r ? `<div class="mo-dc"><small>고점(${esc(x.d)}) 대비 최대 하락</small><b class="down">${x.r.dd.toFixed(1)}%</b><small>${esc(x.r.tDate)} 바닥</small></div><div class="mo-dc"><small>바닥까지</small><b>${dur(x.r.tD)}</b></div><div class="mo-dc"><small>고점 회복까지</small><b>${dur(x.r.rD)}</b><small>${esc(x.r.rDate || "")}</small></div>` : ""}<div class="mo-dc"><small>${N}거래일 뒤</small><b class="${ud(x.endAll)}">${pct(x.endAll)}</b></div></div></div>`).join("")}`;
        // 지수 이름(표·버튼) 누르면 그 지수 기준으로 다시, 과거 이름 누르면 그 칸으로 이동 (주소 # 안 바뀌게)
        el.onclick = (e) => { const b = e.target.closest("[data-ans]"); if (b) { e.preventDefault(); if (!b.closest(".an-sec")) run(b.dataset.ans).then(() => el.scrollIntoView({ block: "start" })).catch(() => (el.innerHTML = `<p class="note">그림 자료를 못 받았어요.</p>`)); return; } const j = e.target.closest("[data-anj]"); if (j) { e.preventDefault(); el.querySelector("#an-" + j.dataset.anj)?.scrollIntoView({ behavior: "smooth", block: "start" }); } };
        // 한눈에 차트 (과거 전부 켜고 끄기)
        const allBox = el.querySelector(".an-all"); bwChartT(allBox, [curS, ...C.map((x) => ({ name: `${x.d.slice(0, 4)} ${x.t}`, data: x.w2.map((p) => ({ time: toT(p.i), value: Math.round(p.v * 100) / 100 })) }))], true, { xi: t0 });
        // 하나씩: 지금 + 그 과거, 과거 선에 사건 표시
        C.forEach((x, i) => { const box = el.querySelectorAll(".an-c")[i]; const ps = { name: `${x.d.slice(0, 4)} ${x.t}`, color: "#2563eb", data: x.w2.map((p) => ({ time: toT(p.i), value: Math.round(p.v * 100) / 100 })) };
          const h = bwChart(box, [curS, ps], true, t0); if (!h) return;
          const lab = (w) => (w.length > 16 ? w.slice(0, 15) + "…" : w);
          const W = x.w2, tr = x.r ? W[x.r.tD] : null, rc = x.r?.rD != null ? W[x.r.rD] : null;
          h.srs[1].setMarkers([...(tr ? [{ time: toT(tr.i), position: "belowBar", color: "#1d4ed8", shape: "circle", text: `바닥 ${tr.d} ${pct(tr.v)}` }] : []), ...(rc ? [{ time: toT(rc.i), position: "aboveBar", color: "#16a34a", shape: "circle", text: `고점 회복 ${rc.d}` }] : []), ...x.ev.map((e, k) => { const p = W.find((q) => q.d >= e.d); return p ? { time: toT(p.i), position: /반등|급등|상승|인하|바닥/.test(e.w) ? "belowBar" : "aboveBar", color: /반등|급등|상승|인하|바닥/.test(e.w) ? "#16a34a" : "#dc2626", shape: /반등|급등|상승|인하|바닥/.test(e.w) ? "arrowUp" : "arrowDown", text: `${k + 1} ${lab(evH(e.w)[0])}` } : null; })].filter(Boolean).sort((p1, p2) => (p1.time < p2.time ? -1 : 1)));
          // 마우스 올리면 그때 실제 날짜 (과거·지금)
          const tip = document.createElement("div"); tip.className = "an-tip"; tip.hidden = true; box.style.position = "relative"; box.appendChild(tip);
          h.ch.subscribeCrosshairMove((pr) => { const d = lwDay(pr?.time); if (!d || !pr.point) { tip.hidden = true; return; } const ii = Math.round((Date.parse(d) - t0) / 864e5), pw = W[ii], pc = cur[ii];
            tip.innerHTML = `<b>고점 후 ${ii}거래일</b>${pw ? `<div><span style="color:#2563eb">●</span> ${esc(pw.d)} <b class="${ud(pw.v)}">${pct(pw.v)}</b></div>` : ""}${pc ? `<div><span style="color:#e11d48">●</span> ${esc(pc.d)} <b class="${ud(pc.v)}">${pct(pc.v)}</b></div>` : ""}`; tip.hidden = false; tip.style.left = Math.min(pr.point.x + 14, box.clientWidth - 190) + "px"; tip.style.top = Math.max(0, pr.point.y - 10) + "px"; });
          box.insertAdjacentHTML("afterbegin", `<div class="row" style="gap:10px;font-size:13px;margin:4px 0"><span><span style="color:#e11d48">●</span> 지금</span><span><span style="color:#2563eb">●</span> ${esc(x.d.slice(0, 4))} ${esc(x.t)}</span><span class="note" style="margin:0">고점 → 바닥 → 고점 회복${x.r?.rD == null ? " (아직/6년 넘게 못 올라옴)" : ""}</span></div>`);
        });
      };
      await run(sym0);
    } else if (k === "fin") {
      // [[fin MSFT,GOOGL | rev,ni,nim,capex,op | 제목 | sum]] SEC 공시 연간 실적 막대 (회계연도 + 최근 4분기 합)
      const [symS, mS, ttl, mode] = a.split("|").map((x) => (x || "").trim()), syms = symS.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 10), ms = (mS || "rev,ni").split(",").map((x) => x.trim()).filter(Boolean), sum = /sum|합/.test(mode || ""), judge = /judge|결론/.test(mode || "");
      const d = await api("op=fin&s=" + encodeURIComponent(syms.join(","))), L = (d.list || []).filter((x) => x && x.m); if (!L.length) throw 0;
      const MN = { rev: "매출", ni: "순이익", op: "영업이익", capex: "설비투자 (데이터센터 등)", nim: "순이익률" };
      const get = (x, mk) => { if (mk === "nim") { const r = get(x, "rev"), n = get(x, "ni"); return r.map((p) => { const q = n.find((z) => z.k === p.k); return q && p.v ? { k: p.k, v: (q.v / p.v) * 100 } : null; }).filter(Boolean); } const o = x.m[mk]; if (!o) return []; const out = o.y.slice(-4).map((p) => ({ k: "FY" + p.end.slice(0, 4), v: mk === "capex" ? Math.abs(p.v) : p.v })); if (o.ttm) out.push({ k: "최근 4분기", v: mk === "capex" ? Math.abs(o.ttm.v) : o.ttm.v, end: o.ttm.end }); return out; };
      const B = (v) => (Math.abs(v) >= 1e9 ? (v / 1e9).toFixed(Math.abs(v) >= 1e11 ? 0 : 1) + "B" : (v / 1e6).toFixed(0) + "M");
      const fmt = (mk, v) => (mk === "nim" ? v.toFixed(0) + "%" : (v < 0 ? "-$" : "$") + B(Math.abs(v)));
      const on = L.map(() => true);
      el.insertAdjacentHTML("beforeend", `<div class="bw-t">${esc(ttl || "실적 비교")} · SEC 공시 기준 (FY = 회계연도가 끝난 해, 달러)</div><div class="row bw-leg fn-leg"></div><div class="fn-box"></div>`);
      const draw = () => {
        el.querySelector(".fn-leg").innerHTML = L.map((x, i) => `<button type="button" class="pill" data-fnl="${i}" aria-pressed="${on[i]}" style="border-color:${BWC[i % BWC.length]}"><span style="color:${BWC[i % BWC.length]}">●</span> ${esc(koN(x.sym))}</button>`).join("");
        el.querySelector(".fn-box").innerHTML = ms.map((mk) => {
          const S = L.map((x, i) => ({ i, x, p: get(x, mk) })).filter((z) => on[z.i] && z.p.length), ks = [...new Set(S.flatMap((z) => z.p.map((p) => p.k)))].sort((a1, b1) => (a1 === "최근 4분기" ? 1 : b1 === "최근 4분기" ? -1 : a1 < b1 ? -1 : 1));
          if (!S.length) return `<p class="note">${esc(MN[mk] || mk)} 자료 없음</p>`;
          const val = (z, kk) => z.p.find((p) => p.k === kk)?.v;
          const tot = (kk) => S.reduce((t, z) => t + (val(z, kk) || 0), 0);
          const mx = Math.max(1e-9, ...ks.map((kk) => (sum ? Math.abs(tot(kk)) : Math.max(...S.map((z) => Math.abs(val(z, kk) || 0)))))), neg = !sum && S.some((z) => z.p.some((p) => p.v < 0));
          const H = 170, hh = neg ? H / 2 : H, bar = (v, c, w) => { const ii = `<i title="${fmt(mk, v)}" style="width:${w};height:${(Math.abs(v) / mx) * hh}px;background:${v < 0 ? css("--down") : c};border-radius:${v < 0 ? "0 0 3px 3px" : "3px 3px 0 0"}"></i>`; return neg ? `<span style="display:flex;flex-direction:column;height:${H}px"><span style="height:${hh}px;display:flex;align-items:flex-end;border-bottom:1px solid var(--line)">${v >= 0 ? ii : ""}</span><span style="height:${hh}px">${v < 0 ? ii : ""}</span></span>` : ii; };
          const cols = ks.map((kk) => `<div class="fn-g"><div class="fn-bars" style="height:${H}px">${sum ? `<div class="fn-stack">${S.map((z) => { const v = val(z, kk) || 0; return `<i title="${esc(koN(z.x.sym))} ${fmt(mk, v)}" style="height:${(Math.abs(v) / mx) * H}px;background:${BWC[z.i % BWC.length]}"></i>`; }).reverse().join("")}</div>` : S.map((z) => { const v = val(z, kk); return v == null ? `<i style="width:10px;height:0"></i>` : bar(v, BWC[z.i % BWC.length], "12px"); }).join("")}</div><b>${sum ? fmt(mk, tot(kk)) : ""}</b><small>${esc(kk)}</small></div>`).join("");
          const gr = (z) => { const fy = z.p.filter((p) => p.k !== "최근 4분기"); if (mk === "nim" || fy.length < 2) return ""; const a1 = fy[0].v, b1 = fy.at(-1).v; return a1 > 0 && b1 > 0 ? `${(b1 / a1).toFixed(1)}배` : ""; };
          return `<div class="fn-m"><h4>${esc(MN[mk] || mk)}${sum ? " · 합계" : ""}</h4><div class="fn-cols">${cols}</div><table class="fn-t"><tr><th></th>${ks.map((kk) => `<th>${esc(kk)}</th>`).join("")}<th>${ks.length > 2 ? "처음→마지막 FY" : ""}</th></tr>${S.map((z) => `<tr><td><span style="color:${BWC[z.i % BWC.length]}">●</span> ${esc(koN(z.x.sym))}</td>${ks.map((kk) => { const v = val(z, kk); return `<td class="num ${v < 0 ? "down" : ""}">${v == null ? "-" : fmt(mk, v)}</td>`; }).join("")}<td class="num"><b>${gr(z)}</b></td></tr>`).join("")}</table></div>`;
        }).join("");
      };
      // 팩트 결론: 보이는 회사들의 가장 오래된 해 vs 최근(최근 4분기 있으면 그것) 합계 비교
      const judgeHtml = () => { const A = L.filter((_, i) => on[i]); if (!A.length) return ""; const tot = (mk) => { let a0 = 0, a1 = 0, k0 = new Set(), k1 = new Set(), neg = []; A.forEach((x) => { const p0 = get(x, mk); if (!p0.length) return; a0 += p0[0].v; a1 += p0.at(-1).v; k0.add(p0[0].k); k1.add(p0.at(-1).k); if (mk === "ni" && p0.at(-1).v < 0) neg.push(koN(x.sym)); }); return { a0, a1, k0: [...k0].join("·"), k1: [...k1].join("·"), neg }; };
        const out = [], fx = (v) => (v < 0 ? "-$" : "$") + B(Math.abs(v)), mult = (o) => (o.a0 > 0 && o.a1 > 0 ? `${(o.a1 / o.a0).toFixed(1)}배` : o.a1 > o.a0 ? "늘어남" : "줄어듦");
        const r = ms.includes("rev") ? tot("rev") : null, n = ms.includes("ni") ? tot("ni") : null, c = ms.includes("capex") ? tot("capex") : null;
        if (r) out.push(`매출 합계 ${fx(r.a0)} (${r.k0}) → ${fx(r.a1)} (${r.k1}) · <b>${mult(r)}</b>`);
        if (n) out.push(`순이익 합계 ${fx(n.a0)} → ${fx(n.a1)} · <b>${mult(n)}</b>${n.neg.length ? ` · 지금 적자: ${esc(n.neg.join(", "))}` : " · 지금 적자인 곳 없음"}`);
        if (r && n && r.a1) out.push(`합계 순이익률 ${((n.a0 / r.a0) * 100).toFixed(0)}% → <b>${((n.a1 / r.a1) * 100).toFixed(0)}%</b>`);
        if (c) out.push(`설비투자 합계 ${fx(c.a0)} (${c.k0}) → ${fx(c.a1)} (${c.k1}) · <b>${mult(c)}</b>`);
        let v = "";
        if (n && !c) v = n.a1 > 0 && n.a1 > n.a0 ? `✅ 팩트: 순이익이 ${mult(n)}로 늘었고 흑자 → <b>실제로 돈을 벌고 있어요</b>` : n.a1 <= 0 ? "❌ 팩트: 합계가 적자 → 아직 돈을 못 벌어요" : "⚠️ 팩트: 흑자지만 순이익이 줄었어요";
        if (c && n && n.a1) { const pr = (c.a1 / n.a1) * 100, p0 = n.a0 > 0 ? (c.a0 / n.a0) * 100 : null; out.push(`설비투자 ÷ 순이익 ${p0 != null ? p0.toFixed(0) + "% → " : ""}<b>${pr.toFixed(0)}%</b>`); v = pr >= 100 ? `⚠️ 팩트: 번 돈(순이익)보다 <b>더 많이</b> 데이터센터에 쓰고 있어요 (${pr.toFixed(0)}%) → 투자 회수가 늦으면 거품론 쪽 근거` : `✅ 팩트: 설비투자가 순이익의 ${pr.toFixed(0)}% → <b>번 돈 안에서</b> 투자하고 있어요${p0 != null && pr > p0 ? ` (다만 비율은 ${p0.toFixed(0)}%에서 커지는 중)` : ""}`; }
        else if (c && !n) v = `📈 팩트: 설비투자가 ${mult(c)}로 늘었어요`;
        return `<div class="fn-judge"><b>📌 데이터로 본 결론</b><ul>${out.map((x) => `<li>${x}</li>`).join("")}</ul>${v ? `<p>${v}</p>` : ""}<small class="note">SEC 공시 숫자로 자동 계산 · 회사를 끄면 다시 계산</small></div>`; };
      const draw0 = draw, draw2 = () => { draw0(); el.querySelector(".fn-j")?.remove(); if (judge) el.querySelector(".fn-box").insertAdjacentHTML("afterend", `<div class="fn-j">${judgeHtml()}</div>`); };
      draw2(); el.querySelector(".fn-leg").onclick = (e) => { const b = e.target.closest("[data-fnl]"); if (!b) return; on[+b.dataset.fnl] = !on[+b.dataset.fnl]; draw2(); };
      const miss = (d.list || []).filter((x) => !x?.m).map((x) => koN(x?.sym)); if (miss.length) el.insertAdjacentHTML("beforeend", `<p class="note">공시 자료 못 받음: ${esc(miss.join(", "))}</p>`);
    } else if (k === "f13top" || k === "f13move") {
      // [[f13top 20]] 여러 고수가 함께 담은 종목 순위 · [[f13move 20]] 그 종목들의 13F 기준일 이후 등락 순위 (몇 명·누가)
      const N = Math.min(40, +a.match(/\d+/)?.[0] || 20), d = (await api("op=f13"))?.agg; if (!d?.list?.length) throw 0;
      const F = d.funds || [], nm = (o) => koN(o.t, o.ko || o.n), held = (o) => o.h.filter((h) => h[1] > 0);
      const who = (o) => held(o).sort((x, y) => y[1] - x[1]).map((h) => { const f = F[h[0]] || {}; return `<span class="bw-pp" data-bwp="${esc(String(f.cik))}" title="비중 ${h[1]}%">${esc(String(f.ko || "").split(" (")[0])}${h[2] === "N" ? " 🆕" : ""}</span>`; }).join(" · ");
      const top = [...d.list].filter((o) => held(o).length).sort((x, y) => held(y).length - held(x).length || y.val - x.val);
      if (k === "f13top") {
        const L = top.slice(0, N), mx = held(L[0]).length;
        el.innerHTML = `<div class="bw-t">고수 ${F.length}명이 가장 많이 담은 종목 TOP ${L.length} · ${esc(d.period || "")} 기준 · 🆕 = 이번 분기 새로 삼</div><div class="bw-bars rk-b">${L.map((o, i) => { const n = held(o).length, nw = held(o).filter((h) => h[2] === "N").length; return `<div class="r" style="grid-template-columns:minmax(90px,30%) 1fr 90px"><span class="n">${["🥇", "🥈", "🥉"][i] || i + 1 + "."} ${esc(nm(o))}</span><span class="tr"><i style="left:0;width:${(n / mx) * 100}%;background:${css("--up")}"></i></span><b>${n}명${nw ? ` <small>(🆕${nw})</small>` : ""}</b></div><div class="note" style="margin:-2px 0 8px 4px">${who(o)}</div>`; }).join("")}</div>`;
      } else {
        const L = top.filter((o) => o.t).slice(0, N), from = d.period || new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10);
        el.innerHTML = `<p class="note">가격 받는 중… 0/${L.length}</p>`; let dn = 0;
        const gs = await Promise.all(L.map((o) => api(`op=chart&s=${encodeURIComponent(o.t.replace(".", "-"))}&r=6mo&i=1d`).catch(() => null).finally(() => { dn++; const p = el.querySelector(".note"); if (p) p.textContent = `가격 받는 중… ${dn}/${L.length}`; })));
        const R = L.map((o, i) => { const rows = (gs[i]?.rows || []).filter((r) => r.c != null), r0 = rows.find((r) => r.d >= from) || rows[0]; return rows.length ? { o, v: (rows.at(-1).c / r0.c - 1) * 100 } : null; }).filter(Boolean).sort((x, y) => y.v - x.v);
        if (!R.length) throw 0; const mx = Math.max(...R.map((x) => Math.abs(x.v)), 1);
        el.innerHTML = `<div class="bw-t">많이 담긴 종목 ${R.length}개 · ${esc(from)} (13F 기준일) 이후 등락 순위 · 몇 명이·누가 담았나</div><div class="bw-bars rk-b">${R.map((x, i) => `<div class="r"><span class="n">${["🥇", "🥈", "🥉"][i] || i + 1 + "."} ${esc(nm(x.o))} <small class="note">${held(x.o).length}명</small></span><span class="tr ng"><i style="width:${(Math.abs(x.v) / mx) * 50}%;${x.v < 0 ? "right:50%" : "left:50%"};background:${x.v < 0 ? css("--down") : css("--up")}"></i></span><b class="${ud(x.v)}">${pct(x.v)}</b></div><div class="note" style="margin:-2px 0 8px 4px">${who(x.o)}</div>`).join("")}</div>`;
      }
    } else if (k === "f13rank") {
      // [[f13rank 2026-11-03]] 등록된 펀드 전부 13F 따라 하기 성적 랭킹 (기준일 = 하락장 방어 구간 시작)
      const since = (a.match(/\d{4}-\d{2}-\d{2}/) || [])[0] || new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
      const ciks = Object.keys(F13P).map(Number); el.innerHTML = `<div class="bw-t">13F 랭킹존 · ${ciks.length}곳</div><p class="note" id="rkP">계산 중… 0/${ciks.length}</p>`;
      const res = []; let done = 0;
      for (let i = 0; i < ciks.length; i += 6) { await Promise.all(ciks.slice(i, i + 6).map(async (c) => { const r = await api("op=f13bt&cik=" + c).catch(() => null); done++; if (r?.curve?.length) res.push(r); })); const pp = el.querySelector("#rkP"); if (pp) pp.textContent = `계산 중… ${done}/${ciks.length}`; }
      if (!res.length) throw 0;
      const at = (cv, d) => { const i = cv.findIndex((x) => x[0] >= d); return i < 0 ? cv.at(-1) : cv[i]; }, g = (a1, b1) => ((1 + b1 / 100) / (1 + a1 / 100) - 1) * 100;
      const d3 = new Date(Date.now() - 92 * 864e5).toISOString().slice(0, 10), d1 = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
      const R = res.map((r) => { const cv = r.curve, e = cv.at(-1), yr = cv.filter((x) => x[0] >= d1); let pk = -1e9, mdd = 0; yr.forEach((x) => { pk = Math.max(pk, 100 + x[1]); mdd = Math.min(mdd, ((100 + x[1]) / pk - 1) * 100); });
        const Lq = r.latest || {}, sf = Lq.sinceFiled, sp = Lq.sincePeriod;
        return { to: r.to, cik: r.cik, n: f13Label(r.cik, r.name), lp: Lq.period || "", lf: Lq.filed || "", qf: sf?.ret ?? null, qfS: sf?.spy ?? null, qfFrom: sf?.from || "", qp: sp?.ret ?? null, qpS: sp?.spy ?? null, all: e[1], allS: e[2], m3: g(at(cv, d3)[1], e[1]), m3S: g(at(cv, d3)[2], e[2]), dn: g(at(cv, since)[1], e[1]), dnS: g(at(cv, since)[2], e[2]), mdd, from: cv[0][0] }; });
      const LP = R.map((x) => x.lp).sort().at(-1) || "", qn = (p) => (p ? `${p.slice(0, 4)}년 ${Math.ceil(+p.slice(5, 7) / 3)}분기` : ""), TO = R[0].to || "";
      const tabs = [["qf", `${qn(LP)} 포트 · 공개일부터 (→ ${TO})`], ["qp", `${qn(LP)} 포트 · 분기 말 ${LP.slice(5)}부터`], ["all", "2년 따라 하기"], ["m3", "최근 3개월"], ["dn", `하락장 방어 (${since.slice(5)}~)`], ["mdd", "1년 최대 낙폭"]];
      const isQ = (k) => k === "qf" || k === "qp", okQ = (x, k) => x.lp === LP && x[k] != null;
      const draw = (k) => { const L = [...R].filter((x) => !isQ(k) || okQ(x, k)).sort((x, y) => y[k] - x[k]), spy = k === "mdd" ? null : isQ(k) ? (L.find((x) => x[k + "S"] != null) || {})[k + "S"] ?? null : R[0][k + "S"], miss = isQ(k) ? R.filter((x) => !okQ(x, k)) : [], mx = Math.max(...L.map((x) => Math.abs(x[k])), Math.abs(spy || 0), 1);
        el.querySelector(".rk-b").innerHTML = (spy != null ? `<div class="r spy"><span class="n">기준 · S&P 500</span><span class="tr ng"><i style="width:${(Math.abs(spy) / mx) * 50}%;${spy < 0 ? "right:50%" : "left:50%"};background:#94a3b8"></i></span><b class="${ud(spy)}">${pct(spy)}</b></div>` : "") + L.map((x, i) => `<div class="r${spy != null && x[k] > spy ? " win" : ""}"><span class="n">${["🥇", "🥈", "🥉"][i] || i + 1 + "."} <span class="bw-pp" data-bwp="${x.cik}">${esc(x.n)}</span>${k === "qf" ? ` <small class="note">${esc(x.qfFrom || x.lf)}~ · S&P ${pct(x.qfS)}</small>` : k === "qp" ? ` <small class="note">${esc(x.lf)} 공개</small>` : ""}</span><span class="tr ng"><i style="width:${(Math.abs(x[k]) / mx) * 50}%;${x[k] < 0 ? "right:50%" : "left:50%"};background:${x[k] < 0 ? css("--down") : css("--up")}"></i></span><b class="${ud(x[k])}">${pct(x[k])}</b></div>`).join("") + (miss.length ? `<p class="note" style="margin-top:8px">${esc(qn(LP))} 13F가 아직 없거나 공개 후 거래일이 없어 빠짐 (${miss.length}곳): ${miss.map((x) => `<span class="bw-pp" data-bwp="${x.cik}">${esc(x.n)}</span> ${esc(x.lp ? qn(x.lp) : "")}`).join(" · ")}</p>` : "");
        el.querySelectorAll("[data-rk]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.rk === k)); };
      el.innerHTML = `<div class="bw-t">13F 랭킹존 · ${R.length}곳 · 최신 ${esc(qn(LP))} (${esc(LP)} 기준) 포트 그대로 들고 있었다면 · 가격 ${esc(TO)}까지</div><div class="row" style="gap:4px;margin:6px 0">${tabs.map(([k2, n]) => `<button type="button" class="pill" data-rk="${k2}">${n}</button>`).join("")}</div><div class="bw-bars rk-b"></div>`;
      el.querySelector(".row").onclick = (e) => { const b = e.target.closest("[data-rk]"); if (b) draw(b.dataset.rk); }; draw("qf");
    } else if (k === "f13bt") {
      const ciks = a.split(/[\s,]+/).filter(Boolean).slice(0, 5); const rs = await Promise.all(ciks.map((c) => api("op=f13bt&cik=" + encodeURIComponent(c)).catch(() => null)));
      const ok = rs.filter((r) => r?.curve?.length); if (!ok.length) throw 0;
      const ser = ok.map((r, i) => ({ name: f13Label(r.cik, r.name) + " 따라 하기", link: String(r.cik), top: true, v: r.ret, data: r.curve.map((c) => ({ time: c[0], value: c[1] })) }));
      ser.push({ name: "S&P 500 (SPY)", top: true, v: ok[0].spy, color: "#94a3b8", dash: true, data: ok[0].curve.map((c) => ({ time: c[0], value: c[2] })) });
      const barsOf = (S) => `<div class="bw-bars" style="margin-top:8px">${S.map((x, oi) => ({ ...x, oi })).sort((x, y) => y.v - x.v).map((x, i) => `<div class="r" data-bwr="${x.oi}" style="cursor:pointer" title="눌러서 차트 선 켜고 끄기"><span class="n"><span style="color:${x.color || BWC[x.oi % BWC.length]}">●</span> ${i + 1}. ${x.link ? `<span class="bw-pp" data-bwp="${x.link}">${esc(x.name)}</span>` : esc(x.name)}</span><span class="tr ng"><i style="width:${Math.min(50, (Math.abs(x.v) / Math.max(...S.map((z) => Math.abs(z.v)), 1)) * 50)}%;${x.v < 0 ? "right:50%" : "left:50%"};background:${x.v < 0 ? css("--down") : css("--up")}"></i></span><b class="${ud(x.v)}">${pct(x.v)}</b></div>`).join("")}</div>`;
      if (ok.length !== 1) { el.insertAdjacentHTML("beforeend", `<div class="bw-t">13F 따라 하기 (공개일마다 갈아타기) · ${esc(ok[0].from)} ~ ${esc(ok[0].to)}</div>`); bwChartT(el, ser, true, { mode: "pct", bars: true }); el.insertAdjacentHTML("beforeend", barsOf(ser)); return; }
      // 펀드 하나: 최신 13F 포트 기준(분기 말부터) ↔ 2년 따라 하기
      const L = ok[0].latest || {}, qn = (p) => (p ? `${p.slice(0, 4)}년 ${Math.ceil(+p.slice(5, 7) / 3)}분기` : "");
      let hs = [], gs = [], spyR = [];
      try { const fd = await api("op=f13fund&cik=" + encodeURIComponent(ok[0].cik)); hs = (fd?.rows || []).filter((r) => r.t && /^[A-Z.\-]{1,6}$/.test(r.t)).slice(0, 10);
        [gs, spyR] = await Promise.all([Promise.all(hs.map((r) => api(`op=chart&s=${encodeURIComponent(r.t.replace(".", "-"))}&r=5y&i=1d`).catch(() => null))), api("op=chart&s=SPY&r=5y&i=1d").then((g) => (g.rows || []).filter((x) => x.c != null)).catch(() => [])]); } catch {}
      const pctFrom = (rows, from) => { const rr = rows.filter((x) => x.c != null && x.d >= from); if (rr.length < 2) return null; const b0 = rr[0].c; return { v: (rr.at(-1).c / b0 - 1) * 100, data: rr.map((x) => ({ time: x.d, value: Math.round((x.c / b0 - 1) * 10000) / 100 })) }; };
      const draw = (mode) => {
        el.innerHTML = ""; const from = mode === "q" ? L.period || ok[0].curve[0][0] : ok[0].curve[0][0];
        let S;
        if (mode === "q") {
          const H = hs.map((r, i) => ({ r, p: pctFrom(gs[i]?.rows || [], from) })).filter((x) => x.p), sp = pctFrom(spyR, from);
          const tw = H.reduce((t, x) => t + x.r.w, 0), M = new Map(); H.forEach((x) => x.p.data.forEach((d) => M.set(d.time, (M.get(d.time) || 0) + (x.r.w / tw) * d.value)));
          const port = [...M.entries()].sort((a1, b1) => (a1[0] < b1[0] ? -1 : 1)).map(([time, value]) => ({ time, value: Math.round(value * 100) / 100 }));
          S = [{ name: `${qn(L.period)} 포트 그대로 (상위 ${H.length}종목 비중대로)`, top: true, w: 3, v: port.at(-1)?.value ?? 0, data: port }, ...(sp ? [{ name: "S&P 500 (SPY)", top: true, color: "#94a3b8", dash: true, v: sp.v, data: sp.data }] : []), ...H.map((x) => ({ name: `${koN(x.r.t, x.r.ko || x.r.n)} ${x.r.w}%`, w: 1, v: x.p.v, data: x.p.data }))];
        } else {
          S = [...ser]; hs.forEach((r, i) => { const p = pctFrom(gs[i]?.rows || [], from); if (p) S.push({ name: `${koN(r.t, r.ko || r.n)} ${r.w}%`, w: 1, v: p.v, data: p.data }); });
        }
        el.insertAdjacentHTML("beforeend", `<div class="row" style="gap:4px;margin:0 0 6px"><button type="button" class="pill" data-f13m="q" aria-pressed="${mode === "q"}">${esc(qn(L.period) || "최신")} 포트 기준</button><button type="button" class="pill" data-f13m="all" aria-pressed="${mode === "all"}">2년 따라 하기</button></div>
          <div class="bw-t">${mode === "q" ? `${esc(qn(L.period))} 13F 포트 (기준일 ${esc(L.period || "")} · 공개 ${esc(L.filed || "")}) · ${esc(from)} → ${esc(ok[0].to)}` : `13F 공개일마다 갈아타며 따라 하기 · ${esc(ok[0].from)} → ${esc(ok[0].to)}`}</div>`);
        if (mode === "q" && L.sinceFiled) el.insertAdjacentHTML("beforeend", `<p class="note" style="margin:0 0 4px">공개일(${esc(L.sinceFiled.from)})부터 샀다면 <b class="${ud(L.sinceFiled.ret)}">${pct(L.sinceFiled.ret)}</b> · S&P ${pct(L.sinceFiled.spy)}</p>`);
        bwChartT(el, S, true, { mode: "pct", bars: true }); el.insertAdjacentHTML("beforeend", barsOf(S));
        el.querySelector("[data-f13m]").parentElement.onclick = (e) => { const b = e.target.closest("[data-f13m]"); if (b) draw(b.dataset.f13m); };
      };
      draw("q");
    }
  } catch { el.innerHTML = `<p class="note">그림 자료를 못 받았어요 (${esc(k)} ${esc(a)}).</p>`; }
}
// 13F 제출자가 어떤 곳인지 (개인 이름이 아니라 회사·기관이 내요)
const F13K = { 1067983: "지주회사", 1096343: "지주회사", 921669: "지주회사", 1608046: "연기금", 1166559: "재단", 1536411: "패밀리오피스", 1029160: "패밀리오피스", 1759760: "개인 투자회사", 732905: "자산운용사", 1325447: "자산운용사", 905567: "자산운용사", 807985: "자산운용사", 200217: "자산운용사", 813917: "자산운용사", 1088875: "자산운용사", 1720792: "자산운용사", 1034524: "자산운용사", 1697748: "ETF 운용사", 1569205: "자산운용사", 1112520: "자산운용사", 1403528: "자산운용사" };
const f13Kind = (cik) => F13K[cik] || "헤지펀드";
// "그린라이트 (데이비드 아인혼 · 헤지펀드)"처럼 회사 이름 + (사람 · 종류)
function f13Label(cik, fb) { const P = F13P[cik]; const [a1, b1] = P ? (P[0].includes(" · ") ? P[0].split(" · ") : [null, P[0]]) : [null, F13N[cik] || fb || String(cik)]; const firm = F13N[cik] || b1; return `${firm} (${a1 ? a1 + " · " : ""}${f13Kind(cik)})`; }
const F13N = { 1067983: "버크셔", 2026053: "퍼싱 스퀘어", 1649339: "사이언", 1350694: "브리지워터", 1536411: "듀케인", 1709323: "히말라야", 1549575: "파브라이", 1697748: "ARK", 1608046: "국민연금", 1656456: "아팔루사", 1029160: "소로스" };
function bwPie(kv) {
  const tot = kv.reduce((t, x) => t + Math.max(0, x[1]), 0) || 1; let a0 = -Math.PI / 2; const R = 70, r = 42, cx = 80, cy = 80;
  const arcs = kv.map(([n, v], i) => { const a1 = a0 + (Math.max(0, v) / tot) * Math.PI * 2, lg = a1 - a0 > Math.PI ? 1 : 0, P = (rr, a) => `${cx + rr * Math.cos(a)} ${cy + rr * Math.sin(a)}`;
    const d = `M${P(R, a0)}A${R} ${R} 0 ${lg} 1 ${P(R, a1 - 1e-4)}L${P(r, a1 - 1e-4)}A${r} ${r} 0 ${lg} 0 ${P(r, a0)}Z`; a0 = a1; return `<path d="${d}" fill="${n === "그 외" ? "#94a3b8" : BWC[i % BWC.length]}"/>`; });
  return `<div class="bw-pie"><svg viewBox="0 0 160 160" width="160" height="160">${arcs.join("")}</svg><div>${kv.map(([n, v], i) => `<div style="font-size:13px"><span style="color:${n === "그 외" ? "#94a3b8" : BWC[i % BWC.length]}">■</span> ${esc(n)} <b>${v}%</b></div>`).join("")}</div></div>`;
}
// 13F 인물 소개 (이름 누르면 뜨는 창)
const F13P = {
  1067983: ["워런 버핏 · 버크셔 해서웨이", "'오마하의 현인'. 좋은 회사를 적당한 가격에 사서 아주 오래 들고 가는 가치투자의 상징이에요. 보험사(플로트)의 돈으로 투자하고, 현금을 많이 쌓아 두는 것으로 유명해요. 2025년 말 CEO에서 물러나 그렉 에이블이 이어받았어요."],
  2026053: ["빌 애크먼 · 퍼싱 스퀘어", "행동주의 투자자. 소수 종목(보통 10개 안팎)에 크게 걸고, 경영에 목소리를 내요. 코로나 때 신용 헤지로 큰돈을 번 일로 유명해요."],
  1649339: ["마이클 버리 · 사이언", "영화 '빅쇼트'의 주인공. 2008년 서브프라임 붕괴에 베팅해 큰 수익을 냈어요. 역발상 투자자로, 13F에 풋옵션(하락 베팅)이 자주 보여 늘 화제가 돼요."],
  1350694: ["레이 달리오 · 브리지워터", "세계 최대 헤지펀드 창업자. 경제를 '기계'처럼 보는 매크로 투자자로 '올웨더(전천후)' 포트폴리오를 만들었어요. 13F에는 ETF와 아주 많은 종목이 나와요."],
  1536411: ["스탠리 드러켄밀러 · 듀케인 패밀리 오피스", "조지 소로스와 함께 1992년 영국 파운드화 공매도로 유명한 매크로 투자자. 30년 넘게 손실 연도가 거의 없었다고 알려졌어요. 생각이 바뀌면 빠르게 갈아타서 13F 회전이 빨라요."],
  1709323: ["리루 · 히말라야 캐피털", "천안문 사태 뒤 미국으로 건너간 가치투자자. 찰리 멍거가 자기 가족 돈을 맡긴 유일한 외부 운용역으로 유명해요. 종목 수가 아주 적어요."],
  1061768: ["세스 클라만 · 바우포스트", "'안전마진' 저자. 손실을 피하는 것을 가장 중시하는 가치투자자예요. 현금 비중이 높을 때가 많아요."],
  1079114: ["데이비드 아인혼 · 그린라이트", "가치투자와 공매도를 함께 하는 투자자. 리먼브러더스 회계 문제를 미리 지적한 일로 유명해요."],
  1040273: ["댄 로브 · 써드 포인트", "날카로운 주주 서한으로 유명한 행동주의 헤지펀드 매니저예요."],
  1167483: ["체이스 콜먼 · 타이거 글로벌", "줄리언 로버트슨의 '타이거 새끼' 중 하나. 기술·성장주와 비상장 투자로 유명하고, 2022년 큰 손실을 겪었어요."],
  1135730: ["필립 라폰트 · 코투", "기술주 중심 헤지펀드. AI·소프트웨어 대형주 비중이 커요."],
  1061165: ["스티븐 맨델 · 론 파인", "타이거 출신 성장주 투자자. 소수 대형 성장주에 집중해요."],
  1103804: ["안드레아스 할보르센 · 바이킹 글로벌", "타이거 출신. 롱숏 전략으로 업종을 넓게 다뤄요."],
  1656456: ["데이비드 테퍼 · 아팔루사", "2009년 금융위기 바닥에서 은행주를 사서 큰돈을 번 투자자. 시장 방향에 과감하게 베팅해요."],
  1029160: ["조지 소로스 · 소로스 펀드", "'영란은행을 무너뜨린 남자'. 재귀성 이론의 매크로 투자자예요. 지금은 가족 자산 운용이에요."],
  921669: ["칼 아이칸 · 아이칸 엔터프라이즈", "기업 사냥꾼으로 불린 원조 행동주의 투자자예요."],
  1791786: ["폴 싱어 · 엘리엇", "강경한 행동주의 펀드. 한국에서는 삼성물산 합병 반대로 잘 알려졌어요."],
  1166559: ["게이츠 재단 신탁", "빌 게이츠 재단의 투자 자산. 마이크로소프트, 버크셔, 웨이스트 매니지먼트 등을 오래 들고 있어요."],
  1112520: ["척 애크리 · 에이크 캐피털", "'복리 기계' 같은 우량 기업을 오래 들고 가는 투자자예요."],
  1569205: ["테리 스미스 · 펀드스미스", "'좋은 회사를 사고, 비싸게 사지 말고, 아무것도 하지 마라'로 유명한 영국 투자자예요."],
  1096343: ["토머스 게이너 · 마켈", "'작은 버크셔'로 불리는 보험·투자 회사예요."],
  1418814: ["밸류액트 캐피털", "조용한 행동주의 펀드. 이사회에 들어가 경영 개선을 이끌어요."],
  1345471: ["넬슨 펠츠 · 트라이언", "소비재 기업에 들어가 경영 개선을 요구하는 행동주의 투자자예요."],
  934639: ["리 에인슬리 · 매버릭", "타이거 출신 롱숏 헤지펀드예요."],
  1720792: ["루안 커니프 (세쿼이아 펀드)", "버핏이 추천했던 세쿼이아 펀드를 운용하는 가치투자 회사예요."],
  1034524: ["폴렌 캐피털", "소수 우량 성장주 집중 투자 회사예요."],
  1088875: ["베일리 기포드", "테슬라·엔비디아 초기 투자로 유명한 영국의 장기 성장주 투자 회사예요."],
  1697748: ["캐시 우드 · ARK 인베스트", "파괴적 혁신(AI·로봇·유전체·핀테크)에 투자하는 ETF 운용사. 테슬라 강세론으로 유명하고 변동성이 아주 커요."],
  1541617: ["브래드 거스트너 · 알티미터", "기술·AI 성장주 투자자. 엔비디아·메타 등 대형 기술주 비중이 커요."],
  1358706: ["데이비드 에이브럼스 · 에이브럼스 캐피털", "바우포스트 출신의 조용한 가치투자자예요."],
  732905: ["트위디 브라운", "벤저민 그레이엄과 인연이 깊은 오래된 가치투자 회사예요."],
  1325447: ["퍼스트 이글", "금과 가치주를 함께 담는 보수적인 운용사예요."],
  905567: ["야크트먼 자산운용", "우량 소비재 중심의 가치투자 회사예요."],
  807985: ["사우스이스턴 (롱리프)", "집중 가치투자 회사예요."],
  200217: ["다지 앤 콕스", "1930년 설립된 대형 가치투자 운용사예요."],
  813917: ["해리스 어소시에이츠 (오크마크)", "빌 나이그렌이 이끄는 가치투자 운용사예요."],
  1631014: ["알타록 파트너스", "소수 종목 집중 장기 투자 회사예요."],
  1647251: ["크리스 혼 · TCI", "'어린이 투자 펀드'. 높은 수익률과 강한 행동주의로 유명한 영국 펀드예요."],
  1759760: ["돤융핑 · H&H", "'중국의 버핏'. 애플·버크셔 장기 보유로 유명해요."],
  1549575: ["모니시 파브라이 · 달랄 스트리트", "버핏 '클로닝'을 공개적으로 말하는 가치투자자. 다른 고수의 아이디어를 참고하는 것으로 유명해요."],
  1608046: ["국민연금", "한국 국민연금의 미국 주식 보유분이에요. 지수에 가깝게 넓게 담아요."],
  1056831: ["브루스 버코위츠 · 페어홈", "역발상 집중 투자자. 세인트조 같은 소수 종목에 크게 걸어요."],
  1138995: ["래리 로빈스 · 글렌뷰", "헬스케어 등에 강한 헤지펀드예요."],
  1517137: ["제프 스미스 · 스타보드 밸류", "이사회 교체를 요구하는 행동주의 펀드예요."],
  1403528: ["하워드 막스 · 오크트리", "'투자에 대한 생각' 저자. 메모로 유명한 부실채권·신용 투자자예요."],
  1798849: ["헨리 엘런보겐 · 듀러블 캐피털", "성장주 중심 투자자예요."],
};
// 글 속 이름 → CIK (누르면 소개 창)
const F13NAME = [["워런 버핏", 1067983], ["버핏", 1067983], ["버크셔", 1067983], ["빌 애크먼", 2026053], ["애크먼", 2026053], ["퍼싱 스퀘어", 2026053], ["마이클 버리", 1649339], ["버리", 1649339], ["사이언", 1649339], ["레이 달리오", 1350694], ["달리오", 1350694], ["브리지워터", 1350694], ["스탠리 드러켄밀러", 1536411], ["드러켄밀러", 1536411], ["듀케인", 1536411], ["리루", 1709323], ["히말라야", 1709323], ["세스 클라만", 1061768], ["데이비드 테퍼", 1656456], ["테퍼", 1656456], ["아팔루사", 1656456], ["조지 소로스", 1029160], ["소로스", 1029160], ["칼 아이칸", 921669], ["캐시 우드", 1697748], ["ARK", 1697748], ["모니시 파브라이", 1549575], ["파브라이", 1549575], ["달랄 스트리트", 1549575], ["하워드 막스", 1403528], ["테리 스미스", 1569205], ["국민연금", 1608046], ["돤융핑", 1759760], ["크리스 혼", 1647251], ["넬슨 펠츠", 1345471], ["데이비드 아인혼", 1079114], ["댄 로브", 1040273]];
function bwLinkNames(root) {
  const re = new RegExp(F13NAME.map((x) => x[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g");
  const walk = (n) => { for (const c of [...n.childNodes]) { if (c.nodeType === 3) { if (!re.test(c.data)) continue; re.lastIndex = 0; const f = document.createDocumentFragment(); let last = 0; c.data.replace(re, (m, off) => { f.append(c.data.slice(last, off)); const sp = document.createElement("span"); sp.className = "bw-pp"; sp.dataset.bwp = F13NAME.find((x) => x[0] === m)[1]; sp.textContent = m; f.append(sp); last = off + m.length; return m; }); f.append(c.data.slice(last)); c.replaceWith(f); } else if (c.nodeType === 1 && !["A", "BUTTON", "SCRIPT", "STYLE"].includes(c.tagName) && !c.classList.contains("bw-pp") && !c.classList.contains("bw")) walk(c); } };
  root.querySelectorAll(".md").forEach(walk);
}
async function bwPerson(cik) {
  let m = document.getElementById("bwPop"); if (!m) { m = document.createElement("div"); m.id = "bwPop"; m.className = "bw-pop"; document.body.appendChild(m); m.onclick = (e) => { if (e.target === m || e.target.closest("[data-bwx]")) m.hidden = true; }; }
  const P = F13P[cik] || [F13N[cik] || "기관", ""]; m.hidden = false;
  m.innerHTML = `<div class="in"><button type="button" class="pill" data-bwx style="float:right">닫기 ✕</button><h3 style="margin:0 0 6px">${esc(P[0])} <span class="chip" style="font-size:13px">${esc(f13Kind(cik))}${P[0].includes(" · ") ? " · 개인이 이끄는 회사" : " · 기관"}</span></h3><p class="mo-p">${esc(P[1])}</p><div class="bw" id="bwPopF"></div><div class="bw" id="bwPopB"></div></div>`;
  BW.push({ k: "f13", a: String(cik) }); bwFill($("bwPopF"), BW.at(-1)); BW.push({ k: "f13bt", a: String(cik) }); bwFill($("bwPopB"), BW.at(-1));
}
document.addEventListener("click", (e) => { const t = e.target.closest("[data-bwp]"); if (!t) return; e.preventDefault(); e.stopPropagation(); bwPerson(+t.dataset.bwp); }, true);
// 글 읽기: 오른쪽에 따라다니는 목차 (h2·h3, 지금 보는 곳 강조)
let bgTocObs = null;
function bgToc(box) {
  document.getElementById("bgToc")?.remove(); bgTocObs?.disconnect();
  // 큰 문단(1·2·3…)이 있는 글은 큰 문단만 목차에
  const parts = [...box.querySelectorAll(".bg-post .bg-grp > .bg-sec.part")];
  const hs = parts.length ? parts : [...box.querySelectorAll(".bg-post h2, .bg-post h3, .bg-post .an-h h4")].filter((h) => h.textContent.trim()); if (hs.length < 2) return;
  hs.forEach((h, i) => (h.id ||= "bgh" + i));
  const nav = document.createElement("nav"); nav.id = "bgToc"; nav.className = "bg-toc noprint";
  nav.innerHTML = `<div class="bg-toc-btn"><button type="button" class="btn g s" data-toc="top">⬆ 맨 위로</button><button type="button" class="btn g s" data-toc="list">← 목록</button></div><b>목차</b>` + hs.map((h) => parts.length ? `<a href="#${h.id}" class="l2">${esc(h.querySelector(".sw-part em")?.textContent || "")}. ${esc((h.querySelector(".sw-part b")?.textContent || "").slice(0, 30))}</a>` : `<a href="#${h.id}" class="${h.tagName === "H2" ? "l2" : "l3"}">${esc(h.textContent.trim().slice(0, 30))}</a>`).join("");
  document.body.appendChild(nav);
  nav.onclick = (e) => { const tb = e.target.closest("[data-toc]"); if (tb) { if (tb.dataset.toc === "top") window.scrollTo({ top: 0, behavior: "smooth" }); else { box.querySelector('[data-bgm="list"]')?.click(); window.scrollTo({ top: 0 }); } return; } const a1 = e.target.closest("a"); if (!a1) return; e.preventDefault(); document.getElementById(a1.getAttribute("href").slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  bgTocObs = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) nav.querySelectorAll("a").forEach((a1) => a1.classList.toggle("on", a1.getAttribute("href") === "#" + en.target.id)); }), { rootMargin: "0px 0px -70% 0px" });
  hs.forEach((h) => bgTocObs.observe(h));
  const hide = () => { nav.hidden = $("blog")?.hidden || !document.body.contains(box.querySelector(".bg-post")); }; hide();
  new MutationObserver(() => { hide(); if (nav.hidden && !document.body.contains(box.querySelector(".bg-post"))) { nav.remove(); bgTocObs?.disconnect(); } }).observe(box, { childList: true });
}
document.addEventListener("click", (e) => { if (e.target.closest("[data-tab]")) setTimeout(() => { const n = document.getElementById("bgToc"); if (n) n.hidden = $("blog").hidden; }, 0); });
function fillBw(root) { bwLinkNames(root); root.querySelectorAll("[data-bw]").forEach((el) => { const w = BW[+el.dataset.bw]; if (w && !el.dataset.done) { el.dataset.done = 1; bwFill(el, w); } }); }

const ytId = (u) => (String(u).match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/) || [])[1];
const vidHtml = (u) => { const y = ytId(u); if (y) return `<div class="bg-vid"><iframe src="https://www.youtube.com/embed/${y}" allowfullscreen loading="lazy"></iframe></div>`; if (/\.(mp4|webm|mov)(\?|$)/i.test(u)) return `<div class="bg-vid"><video src="${esc(u)}" controls></video></div>`; return u ? `<p><a href="${esc(u)}" target="_blank" rel="noopener">▶ 영상 열기</a></p>` : ""; };
async function bgImg(id) { if (!id) return ""; if (!BG.img[id]) BG.img[id] = api("op=bimg&id=" + id).then((j) => j.data).catch(() => ""); return BG.img[id]; }
async function fillImgs(root) { for (const el of root.querySelectorAll("[data-bimg]")) { const d = await bgImg(el.dataset.bimg); if (d) el.tagName === "IMG" ? (el.src = d) : (el.style.backgroundImage = `url(${d})`); } }
async function loadBlog() { await new Promise((r) => setTimeout(r)); jrEnsure().then(() => (BG.mode === "list" ? renderBlog() : bgJrPaint())); if (BG.mode !== "list") return renderBlog(); try { BG.list = (await api("op=blog")).list || []; JRB = BG.list; } catch { BG.list = []; } renderBlog(); }
const bgPend = (i) => (BG.post?.pend || []).find((x) => x.bi === i);
const bgBlk = (b) => { const p = BG.post; return b.t === "text" ? `<div class="md">${mdRich(b.md)}</div>` : b.t === "chart" ? `<div class="md">${mdRich((b.spec || "").split("\n").map((x) => (x.trim() && !x.trim().startsWith("[[") ? `[[${x.trim()}]]` : x)).join("\n"))}</div>${b.cap ? `<p class="cap">${esc(b.cap)}</p>` : ""}` : b.t === "img" ? `<img class="ph" data-bimg="${b.img}" alt="">${b.cap ? `<p class="cap">${esc(b.cap)}</p>` : ""}` : b.t === "video" ? vidHtml(b.url) + (b.cap ? `<p class="cap">${esc(b.cap)}</p>` : "") : bgPend(p.blocks.indexOf(b)) ? zeroWait(`'${esc(b.ask.slice(0, 40))}' 칸을 ${b.out ? "다시 쓰는" : "쓰는"}`, bgPend(p.blocks.indexOf(b)).at, BG.post.seen) : b.out ? `<div class="md">${mdRich(b.out)}</div>` : `<div class="bg-zero note">제로에게 맡긴 칸: ${esc(b.ask)} (아직 비어 있어요)</div>`; };
// 🎞️ 발표 보기: 글을 PPT처럼 한 장씩 (## 소제목마다 새 장, 그 뒤 차트·사진·영상은 같은 장에)
function bgSlides(p) {
  const S = [`<div class="bs-cover"><span class="note">${new Date(p.at).toLocaleDateString("ko-KR")} · 스터디</span><h1>${esc(p.title)}</h1></div>`]; let cur = null; const L = [0];
  const push = (h) => { if (cur == null) { S.push(""); L.push(2); cur = S.length - 1; } S[cur] += h; };
  p.blocks.forEach((b) => { if (b.t !== "text") return push(bgBlk(b)); (b.md || "").split(/\n(?=## )/).forEach((c) => { if (/^## /.test(c)) { const l3 = /^## >>\s*/.test(c); c = c.replace(/^## >>\s*/, "## "); S.push(""); L.push(/\[\[part /.test(c) ? 1 : l3 ? 3 : 2); cur = S.length - 1; } if (c.trim()) push(`<div class="md">${mdRich(c)}</div>`); }); });
  // 번호 매기기: 큰 문단 N → N-1 → N-1-1 (질문·목차·결론은 번호 없음)
  const M = S.map(() => null); let pn = null, a = 0, b = 0;
  S.forEach((h, i) => {
    if (!i) return; const lv = L[i];
    if (lv === 1) { const m = h.match(/class="sw-part[^"]*"><em>([^<]*)<\/em>/); pn = m && /^\d+$/.test(m[1].trim()) ? m[1].trim() : null; a = 0; b = 0; M[i] = { lv: 1, pn }; return; }
    if (/sw-kick[^>]*>(오늘의 질문|목차|오늘의 결론)</.test(h) || !pn) { M[i] = { lv: 0, pn: /오늘의 결론/.test(h) ? null : pn }; if (/오늘의 결론/.test(h)) pn = null; return; }
    let num; if (lv === 3 && a) { b++; num = `${pn}-${a}-${b}`; } else { a++; b = 0; num = `${pn}-${a}`; }
    M[i] = { lv: lv === 3 && b ? 3 : 2, pn, num };
    S[i] = h.replace(/<h3>/, `<h3><span class="lvn">${num}</span>`);
  });
  S.meta = M; return S;
}
function bgGroups(p) {
  const S = bgSlides(p), M = S.meta; let out = "", open = false;
  S.forEach((h, i) => { if (!i || !h.trim()) return; const m = M[i] || { lv: 0 };
    if (m.lv === 1) { if (open) out += "</div>"; out += `<div class="bg-grp p${m.pn || 0}">`; open = true; out += `<section class="bg-sec part">${h}</section>`; return; }
    if (open && !m.pn) { out += `<div class="bg-grp-end">${""}</div></div>`; open = false; }
    out += `<section class="bg-sec l${m.lv}">${h}</section>`; });
  return out + (open ? "</div>" : "");
}
function bgShow(k) {
  const S = BG.slides; if (!S) return; BG.si = Math.max(0, Math.min(S.length - 1, k)); let el = $("bgSl");
  if (!el) { el = document.createElement("div"); el.id = "bgSl"; el.className = "bs"; document.body.appendChild(el); }
  el.innerHTML = `<div class="bs-in"><div class="bs-pg bg-post p${S.meta?.[BG.si]?.pn || 0}">${S[BG.si]}</div></div><div class="bs-bar"><button type="button" class="btn g s" data-bss="-1">←</button><span class="bs-dots">${S.map((_, i) => `<button type="button" data-bsk="${i}" class="${i === BG.si ? "on" : ""}" title="${i + 1}"></button>`).join("")}</span><b>${BG.si + 1} / ${S.length}</b><button type="button" class="btn g s" data-bss="1">→</button><button type="button" class="btn g s" data-bss="f" title="전체 화면">⛶</button><button type="button" class="btn g s" data-bss="x">✕ 닫기</button></div>`;
  fillImgs(el); fillBw(el); el.querySelector(".bs-in").scrollTop = 0;
}
const bgShowEnd = () => { $("bgSl")?.remove(); BG.slides = null; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
document.addEventListener("click", (e) => { const t = e.target.closest("[data-bss],[data-bsk],#bgShow"); if (!t) return;
  if (t.id === "bgShow") { BG.slides = bgSlides(BG.post); return bgShow(0); }
  if (t.dataset.bsk) return bgShow(+t.dataset.bsk); const v = t.dataset.bss;
  if (v === "x") return bgShowEnd(); if (v === "f") return document.fullscreenElement ? document.exitFullscreen() : $("bgSl").requestFullscreen?.().catch(() => {}); bgShow(BG.si + +v); });
document.addEventListener("keydown", (e) => { if (!BG.slides || /input|textarea|select/i.test(e.target.tagName)) return;
  if (["ArrowRight", "PageDown", " "].includes(e.key)) { e.preventDefault(); bgShow(BG.si + 1); } else if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); bgShow(BG.si - 1); } else if (e.key === "Escape" && !document.fullscreenElement) bgShowEnd(); });
function renderBlog() {
  const box = $("bgBody");
  if (BG.mode === "list") {
    const flt = BG.flt ?? ls.get("stk-bgflt", ""), cov = (p) => (JR ? jrPostMeets(p.id) : []), LL = BG.list.filter((p) => !JR || !flt || (flt === "done") === cov(p).length > 0);
    box.innerHTML = `<div class="row" style="margin-bottom:10px"><button type="button" class="btn y s" id="bgNew">✍️ 새 글 쓰기</button><span class="note" style="margin:0">${BG.list.length}개</span>${JR ? `<span class="row" style="gap:4px;margin-left:auto">${[["", "전체"], ["new", "🆕 안 다룬 글"], ["done", "📚 주리딩에서 다룬 글"]].map(([k, n]) => `<button type="button" class="pill" data-bgflt="${k}" aria-pressed="${k === flt}">${n} <span class="note">${k ? BG.list.filter((p) => (k === "done") === cov(p).length > 0).length : BG.list.length}</span></button>`).join("")}</span>` : ""}</div>` + (LL.length ? `<div class="bg-cards">${LL.map((p) => `<button type="button" class="bg-card" data-bgo="${p.id}">${p.cover ? `<div class="cv" data-bimg="${p.cover}"></div>` : ""}<div class="tx"><h4>${esc(p.title)}</h4>${JR ? (cov(p).length ? `<span class="jr-again">📚 주리딩 ${jrNoTag(cov(p))}</span>` : `<span class="jr-new">🆕 아직 안 다룸</span>`) : ""} <span class="note">${new Date(p.upd).toLocaleDateString("ko-KR")}${p.pend ? ` · <b style="color:#b7791f">🕒 제로가 ${p.pend}칸 쓰는 중</b>` : ""}</span><p class="note" style="margin:4px 0 0">${esc(String(p.lead || "").replace(/[#*>|`]+|\[\[[^\]]*\]\]/g, " ").replace(/\s+/g, " ").trim())}</p></div></button>`).join("")}</div>` : `<p class="note">아직 글이 없어요. '새 글 쓰기'로 첫 스터디 발표 글을 써 보세요.</p>`);
    fillImgs(box); return;
  }
  const p = BG.post;
  if (BG.mode === "view") {
    box.innerHTML = `<div class="row noprint" style="margin-bottom:8px"><button type="button" class="btn g s" data-bgm="list">← 목록</button><button type="button" class="btn y s" data-bgm="edit">편집</button><button type="button" class="btn y s" id="bgShow">🎞️ 발표 보기</button><button type="button" class="btn g s" id="bgPrint">인쇄 · PDF</button><button type="button" class="btn g s" id="bgJpg">🖼 JPG로 저장</button><button type="button" class="btn g s" id="bgCopy">📋 이미지 복사</button></div>${bgJrBar(p)}
    <article class="bg-post"><span class="note">${new Date(p.at).toLocaleDateString("ko-KR")} · 스터디</span><h1>${esc(p.title)}</h1>${bgGroups(p)}</article>`;
    fillImgs(box); fillBw(box); bgToc(box); return;
  }
  // 편집
  const add = (i) => `<div class="bg-add"><button type="button" class="pill" data-bga="text:${i}">+ 글</button><button type="button" class="pill" data-bga="img:${i}">+ 사진</button><button type="button" class="pill" data-bga="video:${i}">+ 영상</button><button type="button" class="pill" data-bga="chart:${i}">+ 차트</button><button type="button" class="pill" data-bga="ai:${i}">+ 제로에게 맡기기</button></div>`;
  const tools = (i) => `<div class="tools"><span class="note" style="margin:0 auto 0 0">${["글", "사진", "영상", "제로에게 맡기기", "차트"][["text", "img", "video", "ai", "chart"].indexOf(p.blocks[i].t)]}</span><button type="button" class="pill" data-bgu="${i}">↑</button><button type="button" class="pill" data-bgd="${i}">↓</button><button type="button" class="pill" data-bgx="${i}">✕</button></div>`;
  box.innerHTML = `<div class="row" style="margin-bottom:8px"><button type="button" class="btn g s" data-bgm="list">← 목록</button><button type="button" class="btn y s" data-bgm="view">미리보기</button><button type="button" class="btn g s" id="bgDel" style="margin-left:auto">글 지우기</button><span class="note" id="bgSv" style="margin:0"></span></div>${bgJrBar(p)}
  <div class="bg-post"><input id="bgTitle" value="${esc(p.title)}" placeholder="제목" style="font-size:22px;font-weight:800;width:100%;box-sizing:border-box;margin-bottom:6px">
  <p class="note">사진은 아무 곳에서나 Ctrl+V로 붙여넣거나 끌어다 놓으면 들어가요. 글 칸은 마크다운(## 소제목, - 목록, **굵게**)을 써도 돼요.</p>
  ${add(0)}${p.blocks.map((b, i) => `<div class="bg-blk" data-bi="${i}">${tools(i)}${
    b.t === "text" ? `<textarea data-bgf="md" rows="${Math.max(3, Math.min(30, (b.md.match(/\n/g) || []).length + 2))}" placeholder="내용을 써요">${esc(b.md)}</textarea>` :
    b.t === "img" ? `${b.img ? `<img class="ph" data-bimg="${b.img}" style="max-width:100%;border-radius:8px">` : `<p class="note">여기에 사진을 붙여넣거나 <label class="btn g s" style="display:inline-block">파일 고르기<input type="file" accept="image/*" data-bgfile="${i}" hidden></label></p>`}<input data-bgf="cap" value="${esc(b.cap || "")}" placeholder="사진 설명 (선택)">` :
    b.t === "chart" ? `<textarea data-bgf="spec" rows="2" placeholder="chart NVDA,SPY 1y">${esc(b.spec || "")}</textarea><p class="note" style="margin:4px 0">한 줄에 하나씩: ${esc(BW_HELP)}</p><div class="row" style="gap:4px;margin:4px 0"><button type="button" class="pill" data-bgcv="${i}">그림 보기</button></div><div class="md" id="bgCv${i}"></div><input data-bgf="cap" value="${esc(b.cap || "")}" placeholder="차트 설명 (선택)">` :
    b.t === "video" ? `<input data-bgf="url" value="${esc(b.url || "")}" placeholder="유튜브 주소 (쇼츠도 돼요) 또는 mp4 주소">${b.url ? vidHtml(b.url) : ""}<input data-bgf="cap" value="${esc(b.cap || "")}" placeholder="영상 설명 (선택)">` :
    `<div class="bg-zero"><textarea data-bgf="ask" rows="2" placeholder="예) 위 차트를 보고 반도체 업황을 표로 정리해 줘 / 이번 달 금리 이야기를 쉽게 3문단으로 써 줘">${esc(b.ask || "")}</textarea><div class="row" style="gap:6px;margin:6px 0"><button type="button" class="btn y s" data-bgai="${i}" ${bgPend(i) ? "disabled" : ""}>${bgPend(i) ? "쓰는 중…" : b.out ? "다시 맡기기" : "제로에게 맡기기"}</button>${b.out ? `<button type="button" class="btn g s" data-bgtx="${i}">글 칸으로 옮겨서 고치기</button>` : ""}<span class="note" id="bgAm${i}" style="margin:0"></span></div>${bgPend(i) ? zeroWait(b.out ? "이 칸을 다시 쓰는" : "이 칸을 쓰는", bgPend(i).at, BG.post.seen) : ""}${b.out ? `<div class="md">${mdRich(b.out)}</div>` : ""}</div>`
  }</div>${add(i + 1)}`).join("")}</div>`;
  fillImgs(box); fillBw(box);
}
function bgDirty() { $("bgSv") && ($("bgSv").textContent = "저장 중…"); clearTimeout(BG.saveT); BG.saveT = setTimeout(bgSave, 1200); }
async function bgSave() { clearTimeout(BG.saveT); if (!BG.post) return; try { const r = await api("", { op: "blog", post: BG.post }); BG.post.id = r.id; BG.post.at = r.at; $("bgSv") && ($("bgSv").textContent = "저장됨 " + new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })); } catch { $("bgSv") && ($("bgSv").textContent = "저장 실패 (다시 고치면 다시 저장해요)"); } }
// 사진은 화면에서 줄여서 올려요 (긴 변 1400px, JPG)
async function bgUpImg(file) {
  const url = URL.createObjectURL(file), im = new Image(); im.src = url; await im.decode();
  const k = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas"); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
  c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
  let q = 0.82, d = c.toDataURL("image/jpeg", q); while (d.length > 900000 && q > 0.4) { q -= 0.12; d = c.toDataURL("image/jpeg", q); }
  const r = await api("", { op: "bimg", data: d }); BG.img[r.id] = Promise.resolve(d); return r.id;
}
async function bgInsertImg(file, at) {
  const p = BG.post; if (!p) return; $("bgSv").textContent = "사진 올리는 중…";
  try { const id = await bgUpImg(file); const i = at ?? (BG.focus >= 0 ? BG.focus + 1 : p.blocks.length); if (p.blocks[i - 1]?.t === "img" && !p.blocks[i - 1].img) p.blocks[i - 1].img = id; else p.blocks.splice(i, 0, { t: "img", img: id, cap: "" }); renderBlog(); bgSave(); }
  catch { $("bgSv").textContent = "사진을 못 올렸어요"; }
}
document.addEventListener("paste", (e) => { if (BG.mode !== "edit" || $("blog").hidden) return; const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith("image/")); if (!f) return; e.preventDefault(); const bi = e.target.closest?.("[data-bi]")?.dataset.bi; bgInsertImg(f, bi != null && BG.post.blocks[+bi].t === "img" && !BG.post.blocks[+bi].img ? +bi + 1 : undefined); });
document.addEventListener("dragover", (e) => { if (BG.mode === "edit" && !$("blog").hidden) e.preventDefault(); });
document.addEventListener("drop", (e) => { if (BG.mode !== "edit" || $("blog").hidden) return; const f = [...(e.dataTransfer?.files || [])].find((x) => x.type.startsWith("image/")); if (!f) return; e.preventDefault(); const bi = e.target.closest?.("[data-bi]")?.dataset.bi; bgInsertImg(f, bi != null ? +bi + 1 : undefined); });
document.addEventListener("focusin", (e) => { const b = e.target.closest?.("[data-bi]"); if (b) BG.focus = +b.dataset.bi; });
document.addEventListener("input", (e) => {
  if (!BG.post || BG.mode !== "edit") return;
  if (e.target.id === "bgTitle") { BG.post.title = e.target.value; return bgDirty(); }
  const f = e.target.dataset?.bgf, bi = e.target.closest?.("[data-bi]")?.dataset.bi; if (!f || bi == null) return;
  BG.post.blocks[+bi][f] = e.target.value; bgDirty();
});
document.addEventListener("change", (e) => { if (e.target.dataset?.bgf === "url") renderBlog(); const fi = e.target.dataset?.bgfile; if (fi != null && e.target.files[0]) bgInsertImg(e.target.files[0], +fi + 1); });
document.addEventListener("click", async (e) => {
  const t = e.target.closest("[data-bgo],[data-bgm],[data-bga],[data-bgu],[data-bgd],[data-bgx],[data-bgai],[data-bgtx],[data-bgcv],#bgNew,#bgDel,#bgPrint,#bgJpg,#bgCopy"); if (!t) return;
  const p = BG.post, d = t.dataset;
  if (t.id === "bgNew") { BG.post = { id: "", title: "", blocks: [{ t: "text", md: "" }], at: Date.now() }; BG.mode = "edit"; return renderBlog(); }
  if (t.id === "bgPrint") return window.print();
  if (t.id === "bgJpg") return bgJpg(t);
  if (t.id === "bgCopy") return bgCopy(t);
  if (t.id === "bgDel") { if (d.sure !== "1") { d.sure = "1"; t.textContent = "한 번 더 누르면 지워요"; return; } if (p.id) await api("", { op: "blog", del: p.id }).catch(() => {}); BG.mode = "list"; return loadBlog(); }
  if (d.bgo) { try { BG.post = await api("op=blog&id=" + d.bgo); BG.mode = "view"; renderBlog(); } catch {} return; }
  if (d.bgm) { if (BG.mode === "edit") await bgSave(); BG.mode = d.bgm; return d.bgm === "list" ? loadBlog() : renderBlog(); }
  if (d.bga) { const [k, i] = d.bga.split(":"); p.blocks.splice(+i, 0, k === "text" ? { t: "text", md: "" } : k === "img" ? { t: "img", img: "", cap: "" } : k === "video" ? { t: "video", url: "", cap: "" } : k === "chart" ? { t: "chart", spec: "chart NVDA,SPY 1y", cap: "" } : { t: "ai", ask: "", out: "" }); renderBlog(); bgDirty(); return; }
  if (d.bgu || d.bgd) { const i = +(d.bgu ?? d.bgd), j = d.bgu != null ? i - 1 : i + 1; if (j < 0 || j >= p.blocks.length) return; [p.blocks[i], p.blocks[j]] = [p.blocks[j], p.blocks[i]]; renderBlog(); bgDirty(); return; }
  if (d.bgcv) { const i = +d.bgcv, el = $("bgCv" + i); el.innerHTML = mdRich((p.blocks[i].spec || "").split("\n").map((x) => (x.trim() && !x.trim().startsWith("[[") ? `[[${x.trim()}]]` : x)).join("\n")); fillBw(el); return; }
  if (d.bgx) { p.blocks.splice(+d.bgx, 1); renderBlog(); bgDirty(); return; }
  if (d.bgtx) { const i = +d.bgtx; p.blocks.splice(i, 1, { t: "text", md: p.blocks[i].out }); renderBlog(); bgDirty(); return; }
  if (d.bgai) {
    const i = +d.bgai; if (!p.blocks[i].ask?.trim()) { $("bgAm" + i).textContent = "무엇을 채울지 먼저 써 주세요."; return; }
    t.disabled = true; t.textContent = "쓰는 중…";
    await bgSave(); const pid = p.id;
    setTimeout(() => { if (BG.post?.id === pid && !bgPend(i) && t.disabled) { (BG.post.pend ||= []).push({ bi: i, at: Date.now() }); if (BG.mode !== "list") renderBlog(); } }, 4000);
    const unp = () => { if (BG.post?.id === pid) BG.post.pend = (BG.post.pend || []).filter((x) => x.bi !== i); };
    try { const r = await api("", { op: "blogai", id: pid, bi: i }); unp(); if (BG.post?.id === r.id) { BG.post.blocks[i] = r.blocks[i]; if (BG.mode === "edit" || BG.mode === "view") renderBlog(); } }
    catch { unp(); if (BG.mode !== "list") renderBlog(); $("bgAm" + i) && ($("bgAm" + i).textContent = "못 채웠어요. 다시 눌러 주세요."); }
  }
});

let h2cP = null;
async function bgJpg(btn) {
  const art = document.querySelector("#blog .bg-post") || document.querySelector(".bg-post"); if (!art) return;
  const old = btn.textContent; btn.disabled = true; btn.textContent = "만드는 중…";
  try {
    h2cP = h2cP || new Promise((ok, no) => { const sc = document.createElement("script"); sc.src = "https://cdn.jsdelivr.net/npm/html2canvas-pro@2.5.2/dist/html2canvas-pro.min.js"; sc.onload = ok; sc.onerror = () => { h2cP = null; no(new Error("load")); }; document.head.appendChild(sc); });
    await h2cP;
    const bg = getComputedStyle(document.body).backgroundColor || "#fff";
    // 브라우저(특히 아이폰·사파리)는 너무 큰 그림을 못 만들어 잘려 나와요 → 한 장 1,600만 픽셀·세로 16,000픽셀 이하로
    const W = art.scrollWidth, H = art.scrollHeight, AREA = 16e6, TALL = 16000;
    let scale = Math.min(2, Math.sqrt(AREA / (W * H)), TALL / H), MAXH = H;
    if (scale < 1 || window.BG_JPG_MAX) { scale = Math.min(1.5, Math.sqrt(AREA / (W * 4000))); MAXH = Math.floor(Math.min(window.BG_JPG_MAX || 1e9, TALL / scale, AREA / (W * scale * scale))); }
    scale = Math.floor(scale * 100) / 100;
    const title = (art.querySelector("h1")?.textContent || "스터디").trim().replace(/[\\/:*?"<>|]/g, "").slice(0, 60) || "스터디";
    const parts = Math.ceil(H / MAXH), sy = window.scrollY; window.scrollTo(0, 0); const top0 = art.getBoundingClientRect().top;
    for (let i = 0; i < parts; i++) {
      const y = i * MAXH, h = Math.min(MAXH, H - y);
      const h2c = window.html2canvas?.default || window.html2canvas; const cv = await h2c(art, { backgroundColor: bg, scale, useCORS: true, logging: false, ...(parts > 1 ? { y: y, height: h } : {}), scrollX: 0, scrollY: 0, width: W, windowWidth: Math.max(document.documentElement.clientWidth, Math.ceil(art.getBoundingClientRect().left) + W), ignoreElements: (el) => el.classList?.contains("noprint") || el.classList?.contains("bg-toc") || el.classList?.contains("an-tip") });
      const url = cv.toDataURL("image/jpeg", 0.9);
      const a = document.createElement("a"); a.href = url; a.download = `${title}${parts > 1 ? "_" + (i + 1) : ""}.jpg`; document.body.appendChild(a); a.click(); a.remove();
      await new Promise((r) => setTimeout(r, 300));
    }
    window.scrollTo(0, sy);
  } catch (e) { alert("JPG 저장 실패: " + (e.message || e)); }
  btn.disabled = false; btn.textContent = old;
}


// 📋 이미지 복사: 글 전체를 한 장 PNG로 클립보드에 (카톡·노션에 바로 붙여넣기)
async function bgCopy(btn) {
  const art = document.querySelector("#blog .bg-post") || document.querySelector(".bg-post"); if (!art) return;
  if (!navigator.clipboard?.write || !window.ClipboardItem) return alert("이 브라우저는 이미지 복사를 못 해요. 🖼 JPG로 저장을 써 주세요.");
  const old = btn.textContent; btn.disabled = true; btn.textContent = "만드는 중…";
  const sy = window.scrollY;
  const make = (async () => {
    h2cP = h2cP || new Promise((ok, no) => { const sc = document.createElement("script"); sc.src = "https://cdn.jsdelivr.net/npm/html2canvas-pro@2.5.2/dist/html2canvas-pro.min.js"; sc.onload = ok; sc.onerror = () => { h2cP = null; no(new Error("load")); }; document.head.appendChild(sc); });
    await h2cP;
    const bg = getComputedStyle(document.body).backgroundColor || "#fff";
    const W = art.scrollWidth, H = art.scrollHeight;
    const scale = Math.floor(Math.min(2, Math.sqrt(16e6 / (W * H)), 16000 / H) * 100) / 100;
    window.scrollTo(0, 0);
    const h2c = window.html2canvas?.default || window.html2canvas;
    const cv = await h2c(art, { backgroundColor: bg, scale, useCORS: true, logging: false, scrollX: 0, scrollY: 0, width: W, windowWidth: Math.max(document.documentElement.clientWidth, Math.ceil(art.getBoundingClientRect().left) + W), ignoreElements: (el) => el.classList?.contains("noprint") || el.classList?.contains("bg-toc") || el.classList?.contains("an-tip") });
    window.scrollTo(0, sy);
    return await new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error("blob"))), "image/png"));
  })();
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": make })]);
    btn.textContent = "✅ 복사됨 · 붙여넣기 하세요"; setTimeout(() => { btn.textContent = old; }, 2500);
  } catch (e) { window.scrollTo(0, sy); btn.textContent = old; alert("이미지 복사 실패: " + (e.message || e)); }
  btn.disabled = false;
}

document.addEventListener("click", (e) => { if (e.target.id !== "cOldTog") return; const o = $("cOld"); o.hidden = !o.hidden; e.target.textContent = o.hidden ? "예전 차트 (큰 사건 표시·저장된 그림)" : "예전 차트 닫기"; if (!o.hidden) window.openChartTab?.(); });
// ── 할일: 주식 관련 투두 (서버 stk:todo 하나에 통째로 저장). 다른 탭에서는 window.stkTodoAdd(글, {tab, ref, label}) 로 넘겨요
let TD = null, tdTag = ls.get("stk-tdtag", "전체"), tdUndo = null;
let TD_TAGS = ["매매", "공부", "확인", "월례회", "기타"], tdTagEdit = false;
const tdDay = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
let tdBase = 0;
// 탭을 열 때마다 새로 받아요 (자동으로 들어온 것 반영)
function loadTodo() { setTimeout(async () => { if (!TD) $("tdList").innerHTML = `<p class="note">불러오는 중…</p>`; try { const t0 = Date.now(), j = await api("op=todo"); TD = j.list || []; if (Array.isArray(j.tags)) TD_TAGS = j.tags; tdBase = t0; } catch { if (!TD) { $("tdList").innerHTML = `<p class="msg no">못 불러왔어요.</p>`; return; } } tdRender(); $("tdIn").focus(); }); }
let tdSaveT = null; function tdSave() { clearTimeout(tdSaveT); tdSaveT = setTimeout(async () => { try { const t0 = Date.now(), r = await api("", { op: "todo", list: TD, base: tdBase }); tdBase = t0; if (r.added?.length) { const ids = new Set(TD.map((x) => x.id)); TD.unshift(...r.added.filter((x) => !ids.has(x.id))); tdRender(); } } catch { $("tdCnt").textContent = "⚠️ 저장 실패, 다시 시도해 주세요"; } }, 400); }
function tdRender() {
  if (!TD) return; const today = tdDay(), open = TD.filter((x) => !x.done), done = TD.filter((x) => x.done);
  const tags = ["전체", ...TD_TAGS.filter((g) => TD.some((x) => x.tag === g)), ...[...new Set(TD.map((x) => x.tag))].filter((g) => g && !TD_TAGS.includes(g)), ...(TD.some((x) => x.src?.auto) ? ["🤖 자동"] : [])];
  if (!tags.includes(tdTag)) tdTag = "전체";
  $("tdCnt").textContent = `남은 ${open.length} · 끝낸 ${done.length}`;
  $("tdTags").innerHTML = tags.map((g) => `<button type="button" class="pill" data-tdg="${g}" aria-pressed="${g === tdTag}">${g} <span class="note">${g === "전체" ? open.length : open.filter((x) => (g === "🤖 자동" ? x.src?.auto : x.tag === g)).length}</span></button>`).join("") + `<span class="note" style="margin:0 0 0 8px">새로 넣을 때 분류:</span>` + TD_TAGS.map((g) => `<button type="button" class="pill" data-tdnew="${esc(g)}" aria-pressed="${(ls.get("stk-tdnew", "") || "") === g}">${esc(g)}</button>`).join("") + `<button type="button" class="pill" data-tdtagedit="1" aria-pressed="${tdTagEdit}" title="분류 추가·이름 바꾸기·지우기·순서">⚙ 분류 관리</button>` + (tdTagEdit ? tdTagBox() : "");
  const F = (L) => L.filter((x) => tdTag === "전체" || (tdTag === "🤖 자동" ? x.src?.auto : x.tag === tdTag));
  const ord = (a, b) => (b.star - a.star) || ((a.due || "9") < (b.due || "9") ? -1 : (a.due || "9") > (b.due || "9") ? 1 : b.at - a.at);
  const row = (x) => { const late = x.due && !x.done && x.due < today, td = x.due === today; return `<div class="td-i${x.done ? " dn" : ""}" data-tdi="${x.id}"><input type="checkbox" data-tdc="${x.id}" ${x.done ? "checked" : ""} aria-label="끝냄"><div class="tx"><b data-tde="${x.id}" title="눌러서 고치기">${esc(x.t)}</b><div class="mt">${x.tag ? `<span class="tg">${esc(x.tag)}</span>` : ""}${x.due ? `<span class="${late ? "late" : td ? "today" : ""}">${late ? "⏰ 지남 " : td ? "오늘 " : ""}${esc(x.due.slice(5).replace("-", "/"))}까지</span>` : ""}${x.src?.auto ? `<span class="tg" title="자동으로 들어온 할일">🤖 자동</span>` : ""}${x.src?.label ? `<span class="src" data-tdsrc="${x.id}" title="${esc(x.src.tab)}에서 넘어옴">↪ ${esc(x.src.label)}</span>` : ""}${x.done ? `<span>${new Date(x.done).toLocaleDateString("ko-KR", { month: "numeric", day: "numeric" })} 끝냄</span>` : ""}${x.memo ? `<span>📝 ${esc(x.memo.slice(0, 60))}</span>` : ""}</div></div><div class="bt"><button type="button" data-tds="${x.id}" class="${x.star ? "on" : ""}" title="중요">★</button><button type="button" data-tdm="${x.id}" title="메모">📝</button><button type="button" data-tdx="${x.id}" title="지우기">✕</button></div></div>`; };
  const O = F(open).sort(ord), D = F(done).sort((a, b) => b.done - a.done);
  $("tdList").innerHTML = (O.length ? O.map(row).join("") : `<p class="note">남은 할일이 없어요.</p>`) + (D.length ? `<div class="td-h">끝낸 것 ${D.length}</div>${D.slice(0, ls.get("stk-tdall", false) ? 999 : 10).map(row).join("")}${D.length > 10 ? `<button type="button" class="btn g s" data-tdall="1" style="margin-top:6px">${ls.get("stk-tdall", false) ? "접기" : "끝낸 것 다 보기"}</button>` : ""}` : "");
}
// 분류 관리: 이름 바꾸면 그 분류의 할일도 같이 바뀌고, 지우면 그 할일들은 '분류 없음'이 돼요
function tdTagBox() { return `<div class="td-tagbox" style="flex-basis:100%;display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:8px;border:1px dashed var(--line);border-radius:10px;margin-top:4px">${TD_TAGS.map((g, i) => `<span class="row" style="gap:2px;align-items:center;border:1px solid var(--line);border-radius:999px;padding:2px 4px 2px 8px;background:var(--card,#fff)"><input data-tdtn="${i}" value="${esc(g)}" style="width:${Math.max(3, g.length + 1)}em;border:0;background:none;font-weight:700;padding:2px"><span class="note" style="margin:0">${TD.filter((x) => x.tag === g).length}</span>${i ? `<button type="button" data-tdtl="${i}" title="앞으로" style="border:0;background:none;cursor:pointer">◀</button>` : ""}<button type="button" data-tdtx="${i}" title="지우기" style="border:0;background:none;cursor:pointer;color:var(--muted)">✕</button></span>`).join("")}<input id="tdTagNew" placeholder="+ 새 분류" style="width:8em"><button type="button" class="btn y s" data-tdtadd="1">추가</button><span class="note" style="margin:0">이름은 칸을 눌러 바로 고쳐요</span></div>`; }
function tdTagsSave() { api("", { op: "todotags", tags: TD_TAGS }).catch(() => { $("tdCnt").textContent = "⚠️ 분류 저장 실패"; }); }
document.addEventListener("change", (e) => { const i = e.target.dataset?.tdtn; if (i == null || !TD) return; const old = TD_TAGS[+i], nw = e.target.value.trim().slice(0, 20); if (!nw || nw === old) { e.target.value = old; return; } if (TD_TAGS.includes(nw)) { TD_TAGS.splice(+i, 1); } else TD_TAGS[+i] = nw; TD.forEach((x) => { if (x.tag === old) x.tag = nw; }); if (ls.get("stk-tdnew", "") === old) ls.set("stk-tdnew", nw); if (tdTag === old) tdTag = nw; tdTagsSave(); tdSave(); tdRender(); });
document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.id === "tdTagNew") { e.preventDefault(); document.querySelector("[data-tdtadd]")?.click(); } if (e.key === "Enter" && e.target.dataset?.tdtn != null) e.target.blur(); });
function tdToast(msg, undo) { document.querySelector(".td-undo")?.remove(); clearTimeout(tdUndo); const d = document.createElement("div"); d.className = "td-undo"; d.innerHTML = `${esc(msg)}${undo ? `<button type="button">되돌리기</button>` : ""}`; document.body.appendChild(d); if (undo) d.querySelector("button").onclick = () => { undo(); d.remove(); }; tdUndo = setTimeout(() => d.remove(), 5000); }
window.stkTodoAdd = async (t, src, opt = {}) => { if (!TD) { try { TD = (await api("op=todo")).list || []; } catch { return false; } } TD.unshift({ id: uid(), t: String(t).trim(), tag: opt.tag || "", due: opt.due || "", star: false, at: Date.now(), done: 0, src: src || null, memo: opt.memo || "" }); tdSave(); tdRender(); tdToast("할일에 넣었어요"); return true; };
$("tdForm").onsubmit = (e) => { e.preventDefault(); const t = $("tdIn").value.trim(); if (!t || !TD) return; TD.unshift({ id: uid(), t, tag: ls.get("stk-tdnew", "") || (tdTag !== "전체" ? tdTag : ""), due: $("tdDue").value || "", star: false, at: Date.now(), done: 0, src: null, memo: "" }); $("tdIn").value = ""; $("tdDue").value = ""; tdSave(); tdRender(); $("tdIn").focus(); };
document.addEventListener("click", (e) => {
  if (!TD || !e.target.closest("#todo")) return; const g = (a) => e.target.closest(`[${a}]`)?.getAttribute(a), it = (id) => TD.find((x) => x.id === id);
  let id;
  if ((id = g("data-tdg"))) { tdTag = id; ls.set("stk-tdtag", id); return tdRender(); }
  if ((id = g("data-tdnew"))) { ls.set("stk-tdnew", ls.get("stk-tdnew", "") === id ? "" : id); return tdRender(); }
  if (g("data-tdtagedit")) { tdTagEdit = !tdTagEdit; return tdRender(); }
  if (g("data-tdtadd")) { const v = ($("tdTagNew")?.value || "").trim().slice(0, 20); if (v && !TD_TAGS.includes(v)) { TD_TAGS.push(v); tdTagsSave(); } tdRender(); $("tdTagNew")?.focus(); return; }
  if ((id = g("data-tdtl"))) { const i = +id; [TD_TAGS[i - 1], TD_TAGS[i]] = [TD_TAGS[i], TD_TAGS[i - 1]]; tdTagsSave(); return tdRender(); }
  if ((id = g("data-tdtx"))) { const i = +id, old = TD_TAGS[i], had = TD.filter((x) => x.tag === old); TD_TAGS.splice(i, 1); had.forEach((x) => (x.tag = "")); tdTagsSave(); tdSave(); tdRender(); tdToast(`'${old}' 분류를 지웠어요`, () => { TD_TAGS.splice(i, 0, old); had.forEach((x) => (x.tag = old)); tdTagsSave(); tdSave(); tdRender(); }); return; }
  if (g("data-tdall")) { ls.set("stk-tdall", !ls.get("stk-tdall", false)); return tdRender(); }
  if ((id = g("data-tdc"))) { const x = it(id); if (!x) return; const was = x.done; x.done = x.done ? 0 : Date.now(); tdSave(); tdRender(); if (x.done) tdToast("끝냄 ✓", () => { x.done = was; tdSave(); tdRender(); }); return; }
  if ((id = g("data-tds"))) { const x = it(id); if (x) { x.star = !x.star; tdSave(); tdRender(); } return; }
  if ((id = g("data-tdx"))) { const k = TD.findIndex((x) => x.id === id); if (k < 0) return; const [x] = TD.splice(k, 1); tdSave(); tdRender(); tdToast("지웠어요", () => { TD.splice(k, 0, x); tdSave(); tdRender(); }); return; }
  if ((id = g("data-tdsrc"))) { const x = it(id); if (x?.src?.tab && document.querySelector(`[data-tab="${x.src.tab}"]`)) showTab(x.src.tab); return; }
  if ((id = g("data-tdm")) || (id = g("data-tde"))) { const x = it(id); if (!x) return; const memo = !!g("data-tdm"), box = e.target.closest(".td-i").querySelector(".tx");
    box.innerHTML = memo ? `<b>${esc(x.t)}</b><textarea rows="3" style="width:100%;margin-top:4px" placeholder="메모 (근거, 가격, 링크 등)">${esc(x.memo)}</textarea>` : `<input value="${esc(x.t)}" style="width:100%"><div class="row" style="gap:4px;margin-top:4px"><input type="date" value="${esc(x.due)}"><select>${["", ...TD_TAGS].map((t) => `<option value="${t}" ${t === x.tag ? "selected" : ""}>${t || "분류 없음"}</option>`).join("")}</select></div>`;
    box.insertAdjacentHTML("beforeend", `<div class="row" style="gap:4px;margin-top:4px"><button type="button" class="btn y s" data-tdok="1">저장</button><button type="button" class="btn g s" data-tdno="1">취소</button></div>`);
    const f = box.querySelector(memo ? "textarea" : "input"); f.focus();
    box.querySelector("[data-tdok]").onclick = () => { if (memo) x.memo = f.value.trim(); else { if (f.value.trim()) x.t = f.value.trim(); x.due = box.querySelector("input[type=date]").value || ""; x.tag = box.querySelector("select").value; } tdSave(); tdRender(); };
    box.querySelector("[data-tdno]").onclick = () => tdRender();
    f.onkeydown = (ev) => { if (ev.key === "Enter" && (!memo || ev.ctrlKey)) box.querySelector("[data-tdok]").click(); if (ev.key === "Escape") tdRender(); };
  }
});


// ── 주리딩 (주식 스터디 모임): 회차마다 기록 · 사람별 대시보드·탭 · 파일 · 클로드 다듬기 (stk:juri, 정리안 stk:jrdraft)
let JR = null, jrSel = ls.get("stk-jrsel", ""), jrView = ls.get("stk-jrview", "m"), jrQ = "", jrSym = "", jrWho = "", jrPWho = ls.get("stk-jrpwho", "");
const JR_K = ["아이디어", "정보", "질문", "결론", "기타"], JR_KC = ["k0", "k1", "k2", "k3", "k4"];
const jrNo = (m) => m.no || [...JR.meetings].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)).indexOf(m) + 1;
function loadJuri() { setTimeout(async () => { if (!JR) $("jrBody").innerHTML = `<p class="note">불러오는 중…</p>`; try { JR = await api("op=juri"); JR.meetings ||= []; JR.drafts ||= {}; JR.meetings.forEach((m) => { m.files ||= []; m.summary ||= ""; m.posts ||= []; }); } catch { if (!JR) { $("jrBody").innerHTML = `<p class="msg no">못 불러왔어요.</p>`; return; } } jrRender(); }); }
let jrT = null; function jrSave() { clearTimeout(jrT); jrT = setTimeout(() => api("", { op: "juri", meetings: JR.meetings }).catch(() => { $("jrCnt").textContent = "⚠️ 저장 실패, 다시 시도해 주세요"; }), 500); }
const jrAll = () => JR.meetings.flatMap((m) => m.items.map((x) => ({ ...x, m })));
const jrHit = (x) => { const q = jrQ.trim().toLowerCase(); return !q || (x.t + " " + x.who + " " + x.syms.join(" ") + " " + x.kind).toLowerCase().includes(q); };
const jrSize = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + "MB" : Math.max(1, Math.round(n / 1024)) + "KB");
const jrIcon = (f) => (/^image\//.test(f.type) ? "🖼" : /pdf/.test(f.type) ? "📕" : /audio\//.test(f.type) ? "🎙" : /video\//.test(f.type) ? "🎬" : /sheet|excel|csv/.test(f.type + f.name) ? "📊" : /presentation|powerpoint|\.ppt/.test(f.type + f.name) ? "📽" : "📄");
const jrTextF = (f) => /^text\//.test(f.type) || /\.(txt|md|csv|srt|vtt|json)$/i.test(f.name);
function jrItem(x, mShow) { const ki = JR_K.indexOf(x.kind); return `<div class="jr-i" data-jri="${x.id}"><span class="k ${JR_KC[ki] || ""}">${esc(x.kind || "기타")}</span><div class="tx"><b>${esc(x.t)}</b><div class="mt">${x.who ? `<span class="jr-who" data-jrwho="${esc(x.who)}">🗣 ${esc(x.who)}</span>` : ""}${x.syms.map((y) => `<span class="sy" data-jrsym="${esc(y)}">${esc(y)}</span>`).join("")}${mShow && x.m ? `<span>📅 ${jrNo(x.m)}회차 ${esc(x.m.d)}</span>` : ""}</div></div><div class="bt"><button type="button" data-jrstar="${x.id}" class="${x.star ? "on" : ""}" title="중요">★</button><button type="button" data-jrtodo="${x.id}" title="할일로 보내기">✅</button><button type="button" data-jredit="${x.id}" title="고치기">✏️</button><button type="button" data-jrdel="${x.id}" title="지우기">✕</button></div></div>`; }
// 사람별 대시보드 카드: 몇 개, 종류별, 가져온 종목, 가져온 파일
function jrPeople(items, files, posts = []) { const P = {}, g = (w) => (P[w || "(이름 없음)"] ||= { it: [], f: [], p: [] }); items.forEach((x) => g(x.who).it.push(x)); files.forEach((f) => g(f.who).f.push(f)); posts.forEach((x) => x.who && g(x.who).p.push(x)); return Object.entries(P).sort((a, b) => b[1].it.length + b[1].f.length + b[1].p.length - a[1].it.length - a[1].f.length - a[1].p.length); }
function jrDash(items, files, sel, posts = []) { const P = jrPeople(items, files, posts); if (!P.length) return ""; const mx = Math.max(...P.map(([, v]) => v.it.length), 1);
  return `<div class="jr-dash">${P.map(([w, v]) => { const sy = {}; v.it.forEach((x) => x.syms.forEach((y) => (sy[y] = (sy[y] || 0) + 1))); return `<button type="button" class="jr-pc" data-jrwho="${esc(w)}" aria-pressed="${w === sel}"><div class="nm">🗣 ${esc(w)} <span class="note">${v.it.length}개${v.f.length ? ` · 파일 ${v.f.length}` : ""}${v.p.length ? ` · 스터디 글 ${v.p.length}` : ""}</span></div><div class="bar">${JR_K.map((k, i) => { const n = v.it.filter((x) => (x.kind || "기타") === k).length; return n ? `<i class="${JR_KC[i]}" style="width:${(n / mx) * 100}%" title="${k} ${n}"></i>` : ""; }).join("")}</div><div class="kk">${JR_K.map((k) => { const n = v.it.filter((x) => (x.kind || "기타") === k).length; return n ? `<span>${k} ${n}</span>` : ""; }).join("")}</div>${Object.keys(sy).length ? `<div class="sy2">${Object.entries(sy).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([y]) => `<span>${esc(y)}</span>`).join("")}</div>` : ""}${v.p.length ? `<div class="fl">${v.p.slice(0, 3).map((x) => `📝 ${esc(x.title.slice(0, 24))}`).join("<br>")}</div>` : ""}${v.f.length ? `<div class="fl">${v.f.slice(0, 3).map((f) => `${jrIcon(f)} ${esc(f.name.slice(0, 22))}`).join("<br>")}</div>` : ""}</button>`; }).join("")}</div>`; }
const jrTabs = (names, sel) => `<div class="row jr-ptabs">${["", ...names].map((w) => `<button type="button" class="pill" data-jrwho="${esc(w)}" aria-pressed="${w === sel}">${w ? "🗣 " + esc(w) : "전체"}</button>`).join("")}</div>`;
function jrRender() {
  if (!JR) return; JR.meetings.forEach((m) => { m.posts ||= []; m.files ||= []; }); const M = [...JR.meetings].sort((a, b) => (a.d < b.d ? 1 : -1)), all = jrAll();
  $("jrCnt").textContent = `${M.length}회차 · 이야기 ${all.length}`;
  $("jrView").innerHTML = [["m", "회차별"], ["p", "사람별"], ["s", "종목별"], ["k", "종류별"], ["star", "★ 중요"]].map(([k, n]) => `<button type="button" class="pill" data-jrv="${k}" aria-pressed="${k === jrView}">${n}</button>`).join("");
  const B = $("jrBody");
  if (jrView === "m") {
    if (!M.length) { B.innerHTML = `<p class="note">아직 기록이 없어요. '+ 새 회차'를 눌러 시작하세요.</p>`; return; }
    if (!M.some((m) => m.id === jrSel)) jrSel = M[0].id; const m = M.find((x) => x.id === jrSel), dr = JR.drafts[m.id];
    const names = jrPeople(m.items, m.files, m.posts).map(([w]) => w).filter((w) => w !== "(이름 없음)"); if (jrWho && !names.includes(jrWho)) jrWho = "";
    const its = m.items.map((x) => ({ ...x, m })).filter((x) => jrHit(x) && (!jrWho || x.who === jrWho)), fs = m.files.filter((f) => !jrWho || f.who === jrWho);
    B.innerHTML = `<div class="jr-wrap"><div class="jr-ml">${M.map((x) => `<button type="button" class="jr-m" data-jrsel="${x.id}" aria-pressed="${x.id === jrSel}"><b>${jrNo(x)}회차${x.title ? " · " + esc(x.title) : ""}</b><small>${esc(x.d)} · 이야기 ${x.items.length}${x.posts.length ? ` · 📝 ${x.posts.length}` : ""}${x.files.length ? ` · 파일 ${x.files.length}` : ""}${JR.drafts[x.id] ? " · ✨정리안" : ""}</small></button>`).join("")}</div>
      <div class="jr-d"><div class="hd"><b style="font-size:20px">${jrNo(m)}회차</b><input type="date" data-jrmf="d" value="${esc(m.d)}"><input data-jrmf="title" value="${esc(m.title)}" placeholder="이번 주제 (선택)" style="flex:1;min-width:160px"><button type="button" class="btn g s" data-jrmdel="${m.id}">회차 지우기</button></div>
        ${m.summary ? `<div class="jr-sum"><b>📌 이번 회차 한눈에</b><div>${esc(m.summary).replace(/\n/g, "<br>")}</div></div>` : ""}
        ${jrDash(m.items, m.files, jrWho, m.posts)}
        ${names.length ? jrTabs(names, jrWho) : ""}
        ${jrPostsHtml(m)}
        ${dr ? jrDraftHtml(m, dr) : ""}
        <div class="jr-files">${fs.map((f) => `<span class="jr-f"><a href="#" data-jrfo="${f.id}">${jrIcon(f)} ${esc(f.name)}</a> <span class="note">${jrSize(f.size)}${f.who ? " · " + esc(f.who) : ""}</span><button type="button" data-jrfx="${f.id}" title="지우기">✕</button></span>`).join("")}<label class="btn g s" style="cursor:pointer">📎 파일 올리기<input type="file" id="jrFile" multiple hidden></label><span class="note" id="jrFMsg">한 파일 20MB까지${jrWho ? ` · '${esc(jrWho)}'가 가져온 파일로 올라가요` : ""}</span></div>
        <div class="jr-add"><textarea id="jrT" rows="2" placeholder="나온 이야기 (Enter = 추가, Shift+Enter = 줄바꿈)"></textarea><div class="row" style="gap:6px"><input id="jrWho" placeholder="누가" style="flex:0 1 120px" list="jrWhoL" value="${esc(jrWho)}"><datalist id="jrWhoL">${[...new Set(all.map((x) => x.who).filter(Boolean))].map((w) => `<option value="${esc(w)}">`).join("")}</datalist><input id="jrSyms" placeholder="종목 (쉼표로)" style="flex:1;min-width:140px"><span class="row" style="gap:3px">${JR_K.map((k) => `<button type="button" class="pill" data-jrk="${k}" aria-pressed="${ls.get("stk-jrk", "정보") === k}">${k}</button>`).join("")}</span><button type="button" class="btn y s" id="jrAdd">추가</button></div></div>
        <details class="jr-ai"${dr ? "" : ""}><summary>✨ 받은 내용 붙여 넣고 클로드에게 정리 맡기기</summary><textarea id="jrRaw" rows="6" placeholder="카톡 대화, 녹음 받아쓰기, 메모 등을 그대로 붙여 넣으세요. 누가 무슨 얘기를 가져왔는지로 나눠서 이야기 칸으로 정리해 줘요."></textarea>${m.files.filter(jrTextF).length ? `<div class="row" style="gap:6px;margin:4px 0"><span class="note" style="margin:0">같이 읽을 글 파일:</span>${m.files.filter(jrTextF).map((f) => `<label style="font-size:13px"><input type="checkbox" data-jraif="${f.id}" checked> ${esc(f.name)}</label>`).join("")}</div>` : ""}<div class="row" style="gap:6px"><button type="button" class="btn y s" id="jrAi">클로드에게 맡기기</button><span class="note" id="jrAiMsg">구독 Claude가 처리해요. 바로 하려면 이 스레드에 '처리해줘'라고 하세요.</span></div></details>
        ${its.length ? its.map((x) => jrItem(x)).join("") : `<p class="note">${jrQ || jrWho ? "해당하는 이야기가 없어요." : "아직 이야기가 없어요."}</p>`}</div></div>`;
  } else if (jrView === "p") {
    const P = jrPeople(all.filter(jrHit), JR.meetings.flatMap((m) => m.files.map((f) => ({ ...f, m })))), names = P.map(([w]) => w);
    if (!names.length) { B.innerHTML = `<p class="note">아직 이름을 단 이야기가 없어요.</p>`; return; }
    if (!names.includes(jrPWho)) jrPWho = names[0]; const v = P.find(([w]) => w === jrPWho)[1];
    B.innerHTML = `<div class="row jr-ptabs">${names.map((w) => `<button type="button" class="pill" data-jrpw="${esc(w)}" aria-pressed="${w === jrPWho}">🗣 ${esc(w)} <span class="note">${P.find(([x]) => x === w)[1].it.length}</span></button>`).join("")}</div>${jrDash(v.it, v.f, jrPWho)}${M.map((m) => { const L = v.it.filter((x) => x.m.id === m.id), F = v.f.filter((f) => f.m.id === m.id); return L.length || F.length ? `<h3 style="margin:14px 0 2px">${jrNo(m)}회차 <span class="note">${esc(m.d)}${m.title ? " · " + esc(m.title) : ""}</span></h3>${F.map((f) => `<span class="jr-f"><a href="#" data-jrfo="${f.id}">${jrIcon(f)} ${esc(f.name)}</a></span>`).join(" ")}${L.map((x) => jrItem(x)).join("")}` : ""; }).join("")}`;
  } else if (jrView === "s") {
    const S = {}; all.filter(jrHit).forEach((x) => x.syms.forEach((y) => (S[y] ||= []).push(x))); const ks = Object.keys(S).sort((a, b) => S[b].length - S[a].length);
    if (jrSym && !S[jrSym]) jrSym = "";
    B.innerHTML = ks.length ? `<div class="row" style="gap:4px;margin-bottom:8px">${ks.map((k) => `<button type="button" class="pill" data-jrsym="${esc(k)}" aria-pressed="${k === jrSym}">${esc(k)} <span class="note">${S[k].length}</span></button>`).join("")}</div>${(jrSym ? [jrSym] : ks).map((k) => `<h3 style="margin:12px 0 2px">${esc(k)} <span class="note">${S[k].length}</span></h3>${S[k].sort((a, b) => (a.m.d < b.m.d ? 1 : -1)).map((x) => jrItem(x, true)).join("")}`).join("")}` : `<p class="note">종목을 단 이야기가 아직 없어요.</p>`;
  } else if (jrView === "k") {
    B.innerHTML = JR_K.map((k) => { const L = all.filter((x) => (x.kind || "기타") === k && jrHit(x)).sort((a, b) => (a.m.d < b.m.d ? 1 : -1)); return L.length ? `<h3 style="margin:12px 0 2px">${k} <span class="note">${L.length}</span></h3>${L.map((x) => jrItem(x, true)).join("")}` : ""; }).join("") || `<p class="note">이야기가 아직 없어요.</p>`;
  } else {
    const L = all.filter((x) => x.star && jrHit(x)).sort((a, b) => (a.m.d < b.m.d ? 1 : -1)); B.innerHTML = L.length ? L.map((x) => jrItem(x, true)).join("") : `<p class="note">★ 표시한 이야기가 없어요.</p>`;
  }
}
function jrDraftHtml(m, dr) { return `<div class="jr-draft"><div class="row" style="justify-content:space-between"><b>✨ 클로드 정리안 · 이야기 ${dr.items.length}개</b><span class="row" style="gap:4px"><button type="button" class="btn y s" data-jrdok="${m.id}">고른 것 넣기</button><button type="button" class="btn g s" data-jrdno="${m.id}">버리기</button></span></div>${dr.summary ? `<label class="jr-dsum"><input type="checkbox" id="jrDSum" checked> <b>한눈에 요약으로 넣기:</b> ${esc(dr.summary).replace(/\n/g, "<br>")}</label>` : ""}${dr.items.map((x, i) => `<label class="jr-di"><input type="checkbox" data-jrdi="${i}" checked> <span class="k ${JR_KC[JR_K.indexOf(x.kind)] || ""}">${esc(x.kind)}</span> ${x.who ? `<b>${esc(x.who)}</b>: ` : ""}${esc(x.t)}${x.syms.length ? ` <span class="note">${esc(x.syms.join(", "))}</span>` : ""}</label>`).join("")}</div>`; }
const jrFind = (id) => { for (const m of JR.meetings) { const x = m.items.find((y) => y.id === id); if (x) return { m, x }; } return {}; };
function jrAddItem() { const m = JR.meetings.find((x) => x.id === jrSel), t = $("jrT").value.trim(); if (!m || !t) return; m.items.push({ id: uid(), t, who: $("jrWho").value.trim(), kind: ls.get("stk-jrk", "정보"), syms: $("jrSyms").value.split(/[,，]/).map((y) => y.trim()).filter(Boolean), star: false, at: Date.now() }); const who = $("jrWho").value; jrSave(); jrRender(); $("jrWho").value = who; $("jrT").focus(); }
async function jrUpload(files) {
  const m = JR.meetings.find((x) => x.id === jrSel); if (!m) return; const msg = $("jrFMsg"), who = jrWho || $("jrWho")?.value.trim() || "";
  for (const file of files) {
    if (file.size > 20 * 1048576) { msg.textContent = `${file.name}: 20MB가 넘어서 못 올려요`; continue; }
    const id = uid().replace(/[^a-z0-9]/g, "") || String(Date.now()), CH = 540000, n = Math.max(1, Math.ceil(file.size / CH));
    try { for (let i = 0; i < n; i++) { msg.textContent = `${file.name} 올리는 중… ${Math.round((i / n) * 100)}%`; const buf = new Uint8Array(await file.slice(i * CH, (i + 1) * CH).arrayBuffer()); let bin = ""; for (let k = 0; k < buf.length; k += 8192) bin += String.fromCharCode(...buf.subarray(k, k + 8192)); await api("", { op: "jrfile", id, i, data: btoa(bin) }); }
      m.files.push({ id, name: file.name, type: file.type || "", size: file.size, n, who, at: Date.now() }); jrSave(); } catch { msg.textContent = `${file.name} 올리기 실패`; return; }
  }
  jrRender();
}
async function jrOpenFile(fid) { let f = null; JR.meetings.forEach((m) => m.files.forEach((x) => { if (x.id === fid) f = x; })); if (!f) return; const w = $("jrFMsg"); if (w) w.textContent = `${f.name} 받는 중…`;
  try { const parts = []; for (let i = 0; i < f.n; i++) parts.push((await api(`op=jrfile&id=${f.id}&i=${i}`)).data || ""); const bytes = parts.map((b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0))); const url = URL.createObjectURL(new Blob(bytes, { type: f.type || "application/octet-stream" }));
    if (/^image\/|pdf|^text\/|^audio\/|^video\//.test(f.type)) window.open(url, "_blank"); else { const a = document.createElement("a"); a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); } if (w) w.textContent = ""; } catch { if (w) w.textContent = "파일을 못 받았어요"; } }
$("jrNew").onclick = () => { if (!JR) return; const no = Math.max(0, ...JR.meetings.map(jrNo)) + 1, m = { id: uid(), no, d: tdDay(), title: "", memo: "", summary: "", files: [], items: [] }; JR.meetings.push(m); jrSel = m.id; jrWho = ""; ls.set("stk-jrsel", m.id); jrView = "m"; ls.set("stk-jrview", "m"); jrSave(); jrRender(); };
document.addEventListener("input", (e) => { if (e.target.id === "jrQ") { jrQ = e.target.value; jrRender(); $("jrQ").focus(); } });
document.addEventListener("change", (e) => { if (e.target.id === "jrFile") { jrUpload([...e.target.files]); return; } const f = e.target.dataset?.jrmf; if (!f || !JR) return; const m = JR.meetings.find((x) => x.id === jrSel); if (!m) return; m[f] = e.target.value; jrSave(); jrRender(); });
document.addEventListener("keydown", (e) => { if (e.target.id === "jrT" && e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); jrAddItem(); } });
document.addEventListener("click", async (e) => {
  if (!JR || !e.target.closest("#juri")) return; const g = (a) => e.target.closest(`[${a}]`)?.getAttribute(a); let id;
  if ((id = g("data-jrv"))) { jrView = id; ls.set("stk-jrview", id); return jrRender(); }
  if ((id = g("data-jrsel"))) { jrSel = id; jrWho = ""; ls.set("stk-jrsel", id); return jrRender(); }
  if ((id = g("data-jrpw")) != null) { jrPWho = id; ls.set("stk-jrpwho", id); return jrRender(); }
  if ((id = g("data-jrwho")) != null) { if (jrView === "m") { jrWho = jrWho === id ? "" : id; } else { jrPWho = id; jrView = "p"; ls.set("stk-jrview", "p"); } return jrRender(); }
  if ((id = g("data-jrk"))) { ls.set("stk-jrk", id); document.querySelectorAll("[data-jrk]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.jrk === id)); return; }
  if (e.target.id === "jrAdd") return jrAddItem();
  if ((id = g("data-jrfo"))) { e.preventDefault(); return jrOpenFile(id); }
  if ((id = g("data-jrfx"))) { const m = JR.meetings.find((x) => x.files.some((f) => f.id === id)); const k = m.files.findIndex((f) => f.id === id), [f] = m.files.splice(k, 1); jrSave(); jrRender(); let undone = false; tdToast("파일을 지웠어요", () => { undone = true; m.files.splice(k, 0, f); jrSave(); jrRender(); }); setTimeout(() => { if (!undone) api("", { op: "jrfiledel", id: f.id, n: f.n }).catch(() => {}); }, 5500); return; }
  if (e.target.id === "jrAi") { const m = JR.meetings.find((x) => x.id === jrSel), text = $("jrRaw").value.trim(), fileIds = [...document.querySelectorAll("[data-jraif]:checked")].map((c) => c.dataset.jraif); if (!m || (!text && !fileIds.length)) return; const b = e.target; b.disabled = true; $("jrAiMsg").textContent = "맡겼어요. 끝나면 이 회차에 ✨정리안이 떠요 (창을 닫아도 저장돼요).";
    try { const r = await api("", { op: "jrai", mid: m.id, text, fileIds }); if (r.draft) { JR.drafts[m.id] = r.draft; jrRender(); } else $("jrAiMsg").textContent = "정리하지 못했어요. 다시 맡겨 주세요."; } catch { const x = $("jrAiMsg"); if (x) x.textContent = "정리하지 못했어요. 다시 맡겨 주세요."; } b.disabled = false; return; }
  if ((id = g("data-jrdok"))) { const m = JR.meetings.find((x) => x.id === id), dr = JR.drafts[id]; if (!m || !dr) return; dr.items.forEach((x, i) => { if (document.querySelector(`[data-jrdi="${i}"]`)?.checked) m.items.push({ id: uid(), t: x.t, who: x.who, kind: x.kind, syms: x.syms, star: false, at: Date.now() }); }); if ($("jrDSum")?.checked && dr.summary) m.summary = dr.summary; delete JR.drafts[id]; api("", { op: "jrdraftdel", mid: id }).catch(() => {}); jrSave(); return jrRender(); }
  if ((id = g("data-jrdno"))) { delete JR.drafts[id]; api("", { op: "jrdraftdel", mid: id }).catch(() => {}); return jrRender(); }
  if ((id = g("data-jrsym"))) { jrSym = jrView === "s" && jrSym === id ? "" : id; jrView = "s"; ls.set("stk-jrview", "s"); return jrRender(); }
  if ((id = g("data-jrstar"))) { const { x } = jrFind(id); if (x) { x.star = !x.star; jrSave(); jrRender(); } return; }
  if ((id = g("data-jrtodo"))) { const { m, x } = jrFind(id); if (x) window.stkTodoAdd(x.t, { tab: "juri", ref: "juri:" + x.id, label: `주리딩 ${jrNo(m)}회차${x.who ? " · " + x.who : ""}` }, { memo: [x.who && "가져온 사람: " + x.who, x.syms.length && "종목: " + x.syms.join(", ")].filter(Boolean).join(" · ") }); return; }
  if ((id = g("data-jrdel"))) { const { m, x } = jrFind(id); if (!x) return; const k = m.items.indexOf(x); m.items.splice(k, 1); jrSave(); jrRender(); tdToast("지웠어요", () => { m.items.splice(k, 0, x); jrSave(); jrRender(); }); return; }
  if ((id = g("data-jrmdel"))) { const k = JR.meetings.findIndex((x) => x.id === id); if (k < 0) return; const [m] = JR.meetings.splice(k, 1); jrSave(); jrRender(); tdToast(`회차를 지웠어요 (이야기 ${m.items.length}개)`, () => { JR.meetings.splice(k, 0, m); jrSel = m.id; jrSave(); jrRender(); }); return; }
  if ((id = g("data-jredit"))) { const { x } = jrFind(id); if (!x) return; const box = e.target.closest(".jr-i").querySelector(".tx");
    box.innerHTML = `<textarea rows="3" style="width:100%">${esc(x.t)}</textarea><div class="row" style="gap:4px;margin-top:4px"><input value="${esc(x.who)}" placeholder="누가" style="width:110px"><input value="${esc(x.syms.join(", "))}" placeholder="종목 (쉼표)" style="flex:1;min-width:140px"><select>${JR_K.map((k) => `<option ${k === x.kind ? "selected" : ""}>${k}</option>`).join("")}</select><button type="button" class="btn y s" data-jrok="1">저장</button><button type="button" class="btn g s" data-jrno="1">취소</button></div>`;
    const [ta] = box.querySelectorAll("textarea"), [wi, si] = box.querySelectorAll("input"); ta.focus();
    box.querySelector("[data-jrok]").onclick = () => { if (ta.value.trim()) x.t = ta.value.trim(); x.who = wi.value.trim(); x.syms = si.value.split(/[,，]/).map((y) => y.trim()).filter(Boolean); x.kind = box.querySelector("select").value; jrSave(); jrRender(); };
    box.querySelector("[data-jrno]").onclick = () => jrRender(); }
});

// ── 스터디 ↔ 주리딩 연결: 스터디 글을 회차에 넣고(m.posts), 스터디 쪽엔 몇 회차에서 다뤘는지 / 아직 안 다룬 글인지 표시
let JRB = null; // 주리딩 화면에서 고를 스터디 글 목록
async function jrEnsure() { if (JR) return JR; try { JR = await api("op=juri"); JR.meetings ||= []; JR.drafts ||= {}; JR.meetings.forEach((m) => { m.files ||= []; m.summary ||= ""; m.posts ||= []; }); } catch {} return JR; }
const jrPostMeets = (pid) => (JR?.meetings || []).filter((m) => m.posts.some((x) => x.id === pid)).sort((a, b) => jrNo(a) - jrNo(b));
const jrNoTag = (L) => L.map((m) => `${jrNo(m)}회차`).join(" · ");
function jrPostsHtml(m) {
  if (!JRB) { api("op=blog").then((j) => { JRB = j.list || []; if (jrView === "m") jrRender(); }).catch(() => { JRB = []; }); }
  const ps = m.posts.filter((x) => !jrWho || x.who === jrWho), opts = (JRB || []).filter((b) => !m.posts.some((x) => x.id === b.id));
  return `<div class="jr-posts"><b>📝 이번 회차 스터디 글 <span class="note">${m.posts.length}</span></b>${ps.map((x) => { const o = jrPostMeets(x.id).filter((y) => y.id !== m.id); return `<span class="jr-pp"><a href="#" data-jrpo="${esc(x.id)}">📝 ${esc((JRB || []).find((b) => b.id === x.id)?.title || x.title || "제목 없음")}</a>${x.who ? ` <span class="note">🗣 ${esc(x.who)}</span>` : ""}${o.length ? ` <span class="jr-again">🔁 ${jrNoTag(o)}에도 다룸</span>` : ""}<button type="button" data-jrpx="${esc(x.id)}" title="이 회차에서 빼기">✕</button></span>`; }).join("")}
    <span class="row" style="gap:4px"><select id="jrPSel"><option value="">+ 스터디 글 넣기…</option>${opts.map((b) => { const o = jrPostMeets(b.id); return `<option value="${esc(b.id)}">${o.length ? "🔁 " : "🆕 "}${esc(b.title || "제목 없음")}${o.length ? ` (${jrNoTag(o)}에서 다룸)` : ""}</option>`; }).join("")}</select><input id="jrPWho" placeholder="발표자" style="width:7em" value="${esc(jrWho)}"><button type="button" class="btn y s" data-jrpadd="1">넣기</button></span></div>`;
}
function jrLink(m, id, title, who) { if (m.posts.some((x) => x.id === id)) return false; m.posts.push({ id, title, who: who || "", at: Date.now() }); jrSave(); return true; }
// 스터디 쪽 표시줄 (보기·편집 화면 맨 위)
function bgJrBar(p) {
  if (!JR) return `<div class="bg-jr" id="bgJr"><span class="note" style="margin:0">📚 주리딩 불러오는 중…</span></div>`;
  const L = p.id ? jrPostMeets(p.id) : [], M = [...JR.meetings].sort((a, b) => jrNo(b) - jrNo(a)), rest = M.filter((m) => !L.includes(m));
  return `<div class="bg-jr" id="bgJr"><b>📚 주리딩</b>${L.length ? L.map((m) => `<span class="jr-pp">${jrNo(m)}회차${m.title ? " · " + esc(m.title) : ""} <span class="note">${esc(m.d)}</span>${m.posts.find((x) => x.id === p.id)?.who ? ` <span class="note">🗣 ${esc(m.posts.find((x) => x.id === p.id).who)}</span>` : ""}<button type="button" data-bgjrx="${m.id}" title="이 회차에서 빼기">✕</button></span>`).join("") + `<span class="jr-again">✔ 이미 다룬 글</span>` : `<span class="jr-new">🆕 아직 안 다룬 글</span>`}
    <span class="row noprint" style="gap:4px;margin-left:auto">${rest.length ? `<select id="bgJrM">${rest.map((m) => `<option value="${m.id}">${jrNo(m)}회차 · ${esc(m.d)}${m.title ? " · " + esc(m.title) : ""}</option>`).join("")}</select>` : ""}<input id="bgJrWho" placeholder="발표자" style="width:7em"><button type="button" class="btn y s" data-bgjr="${rest.length ? "1" : "new"}">${rest.length ? (L.length ? "다른 회차에도 넣기" : "회차에 넣기") : "새 회차 만들어 넣기"}</button></span></div>`;
}
function bgJrPaint() { const el = $("bgJr"); if (el && BG.post) el.outerHTML = bgJrBar(BG.post); }
document.addEventListener("click", async (e) => {
  const t = e.target.closest("[data-bgjr],[data-bgjrx],[data-jrpo],[data-jrpx],[data-jrpadd],[data-bgflt]"); if (!t) return; const d = t.dataset;
  if (d.bgflt != null) { BG.flt = d.bgflt; ls.set("stk-bgflt", d.bgflt); return renderBlog(); }
  if (d.bgjr) { const p = BG.post; if (!p) return; if (!p.title.trim()) { p.title = "제목 없음"; } if (!p.id) await bgSave(); if (!p.id) return; await jrEnsure(); if (!JR) return;
    let m = d.bgjr === "new" ? null : JR.meetings.find((x) => x.id === $("bgJrM")?.value);
    if (!m) { const no = Math.max(0, ...JR.meetings.map(jrNo)) + 1; m = { id: uid(), d: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), title: p.title.slice(0, 120), memo: "", no, summary: "", files: [], posts: [], items: [] }; JR.meetings.push(m); }
    jrLink(m, p.id, p.title, $("bgJrWho")?.value.trim()); return bgJrPaint(); }
  if (d.bgjrx) { const m = JR?.meetings.find((x) => x.id === d.bgjrx), p = BG.post; if (!m || !p) return; const old = m.posts; m.posts = m.posts.filter((x) => x.id !== p.id); jrSave(); bgJrPaint(); tdToast(`${jrNo(m)}회차에서 뺐어요`, () => { m.posts = old; jrSave(); bgJrPaint(); }); return; }
  if (d.jrpo) { e.preventDefault(); try { BG.post = await api("op=blog&id=" + d.jrpo); BG.mode = "view"; showTab("blog"); } catch {} return; }
  if (d.jrpx) { const m = JR.meetings.find((x) => x.id === jrSel); if (!m) return; const old = m.posts; m.posts = m.posts.filter((x) => x.id !== d.jrpx); jrSave(); jrRender(); tdToast("스터디 글을 이 회차에서 뺐어요", () => { m.posts = old; jrSave(); jrRender(); }); return; }
  if (d.jrpadd) { const m = JR.meetings.find((x) => x.id === jrSel), id = $("jrPSel")?.value; if (!m || !id) return; const b = (JRB || []).find((x) => x.id === id); jrLink(m, id, b?.title || "", $("jrPWho")?.value.trim()); jrRender(); }
});
