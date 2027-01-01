// 1년 목표 → 월별 계획 → 하루 루틴을 한 줄로 잇는 부분 (index.html 의 함수들을 같이 써요)
// 월 목표: {lv:'M', p:'2027-03', par:1년 목표 id, ms:'same'|'sum'|'cum'|'free'|'amt', cnt:{n,v,u,st}, ma:1, tk, cry}
// 1년 목표: ms {k, tot, st, u}
const MX = { set: null, sel: null, more: {}, undo: null, bulk: {} };
const mKey = (y, i) => y + '-' + pad(i);
const mKids = (g) => DATA.goals.filter((c) => c.par === g.id && c.lv === 'M').sort((a, b) => a.p.localeCompare(b.p) || (a.o ?? a.at) - (b.o ?? b.at));
const nf = (n) => (Math.round((+n || 0) * 10) / 10).toLocaleString();
const pNum = (v) => { v = String(v ?? '').trim(); if (!v) return null; return /[만억천]/.test(v) ? parseAmt(v) : (isFinite(+v.replace(/[,\s]/g, '').replace(/[^\d.-]+$/, '')) && /\d/.test(v) ? +v.replace(/[,\s]/g, '').replace(/[^\d.-]+$/, '') : null); };
const rgOf = (g) => (g.lv === 'M' && g.par && byId(g.par)) || g; // 루틴은 1년 목표에 붙어 있어요
const liveOf = (g) => { const a = rgOf(g).id; return liveR().filter((r) => r.gid === a || r.gid === g.id); };
const clamp100 = (n) => Math.max(0, Math.min(100, Math.round(n)));

// ── 진행률 ──
const maVal = (g) => { const Y = byId(g.par); if (!Y) return null; const l = amtTs(Y).filter((t) => t.s.slice(0, 7) === g.p && t.v != null && t.v !== ''); return !l.length ? null : Y.num && Y.num.rev ? +l[l.length - 1].v : l.reduce((s, t) => s + +t.v, 0); };
const maTgt = (g) => { const Y = byId(g.par); if (!Y || !Y.num || !Y.num.tgt) return 0; const [a, b] = bounds('M', g.p); return Y.num.rev ? revAt(Y, b) : amtSpan(Y, a, b); };
const isRate = (g) => g.lv === 'M' && g.ms === 'same' && !tasksOf(g.id).length && liveOf(g).length > 0;
function mProg(g) { // 월 목표. 숫자로 재지 않는 목표면 null
  if (g.ma) { const Y = byId(g.par), v = maVal(g), t = maTgt(g); if (v == null || !t && !(Y.num || {}).rev) return 0; return Y.num.rev ? clamp100(revRate(Y.num.st, v, t)) : clamp100(v / t * 100); }
  const c = g.cnt;
  if (c) { if (c.v == null) return 0; if (g.ms !== 'cum') return c.n ? clamp100(c.v / c.n * 100) : 100; return c.n === c.st ? (c.v >= c.n ? 100 : 0) : clamp100((c.v - c.st) / (c.n - c.st) * 100); }
  if (isRate(g)) return Math.min(100, mPct(+g.p.slice(0, 4), +g.p.slice(5), liveOf(g)) || 0);
  return null;
}
function yProg(g) { // 달로 나눈 1년 목표. 숫자로 나눈 게 아니면 null
  const m = g.ms; if (!m || (m.k !== 'sum' && m.k !== 'cum')) return null;
  const k = mKids(g).filter((c) => c.cnt); if (!k.length) return null;
  if (m.k === 'sum') return m.tot ? clamp100(k.reduce((s, c) => s + (+c.cnt.v || 0), 0) / m.tot * 100) : null;
  const l = k.filter((c) => c.cnt.v != null).pop(); return !l ? 0 : m.tot === m.st ? (l.cnt.v >= m.tot ? 100 : 0) : clamp100((l.cnt.v - m.st) / (m.tot - m.st) * 100);
}
// 색: ok 해냄 · mid 조금 모자람 · low 못 함 · now 이번 달 잘 가는 중 · slow 이번 달 밀림 · fut 아직
const isOk = (g) => prog(g) >= (isRate(g) ? 80 : 100);
function toneM(list, key) {
  if (!list.length) return ''; const nowK = mKey(T.y, T.m), a = avg(list);
  if (list.every(isOk)) return key > nowK ? 'fut' : 'ok';
  if (key > nowK) return 'fut';
  if (key === nowK) return a + 20 < timeInfo('M', key).pct && !list.every((g) => g.ma || g.ms === 'cum') ? 'slow' : 'now';
  return a >= 50 ? 'mid' : 'low';
}
const atM = (g, k) => mKids(g).filter((c) => c.p === k && !c.cry);
const dots = (g) => { const ks = mKids(g); if (!ks.length) return ''; return `<span class="mdots" title="1월~12월">${Array.from({ length: 12 }, (_, i) => `<i class="${toneM(atM(g, mKey(g.p, i + 1)), mKey(g.p, i + 1)) || 'no'}"></i>`).join('')}</span>`; };
const missN = (g) => [...new Set(mKids(g).filter((c) => c.p < mKey(T.y, T.m) && !isOk(c) && !c.cry).map((c) => c.p))].length;

// ── 한 달 목표의 체크 칸 (월 탭 카드·1년 목표 안에서 같이 써요) ──
function trk(g, edit) {
  const Y = byId(g.par);
  if (g.ma && Y) { const v = maVal(g), t = maTgt(g), pt = isPt(Y); return `<div class="mtr"><input class="num w" data-mxi="ma|${g.id}" inputmode="decimal" value="${v != null ? fmtV(Y, v) : ''}" placeholder="${pt ? '점수' : '금액'} 적기"><span>/ ${fmtV(Y, t)}${Y.num.rev ? ' 이하' : ''}</span></div>`; }
  const c = g.cnt;
  if (c) { const tg = edit ? `<input class="num" data-mxi="n|${g.id}" inputmode="decimal" value="${nf(c.n)}" title="이 달 목표">` : `<b>${nf(c.n)}</b>`;
    return g.ms === 'cum' ? `<div class="mtr"><input class="num w" data-mxi="v|${g.id}" inputmode="decimal" value="${c.v != null ? nf(c.v) : ''}" placeholder="지금 숫자"><span>/ ${tg}${esc(c.u)}</span></div>`
      : `<div class="mtr"><button data-mx="stp|${g.id}|-1" aria-label="하나 빼기">−</button><input class="num" data-mxi="v|${g.id}" inputmode="decimal" value="${nf(c.v || 0)}"><button class="pl" data-mx="stp|${g.id}|1" aria-label="하나 더하기">＋</button><span>/ ${tg}${esc(c.u)}</span></div>`; }
  return '';
}
function writeMa(g, v) {
  const Y = byId(g.par); if (!Y) return; const end = bounds('M', g.p)[1];
  let l = amtTs(Y).filter((t) => t.s.slice(0, 7) === g.p), t = l[l.length - 1];
  if (!t) { if (v == null) return; t = { id: uid(), gid: Y.id, k: 'amt', t: `💰 ${+end.slice(5, 7)}.${+end.slice(8)} 금액 적기`, s: end, e: end, at: Date.now() }; TK().push(t); }
  if (!Y.num.rev && v != null) v -= l.filter((x) => x !== t).reduce((s, x) => s + (+x.v || 0), 0); // 한 달에 여러 번 적었으면 나머지만
  if (v == null) l.forEach((x) => { delete x.v; x.done = false; delete x.dd; delete x.doneAt; }); else { t.v = v; t.done = true; t.dd = t.s; t.doneAt = Date.now(); }
}
// 체크 단추. 처리했으면 true
function mCheck(g) {
  if (g.lv !== 'M' || !g.ms) return false;
  if (g.ma || g.ms === 'cum') { const el = document.querySelector(`[data-mxi$="|${g.id}"]`); if (el) el.focus(); toast('숫자를 적으면 저절로 체크돼요'); return true; }
  if (g.cnt) { const c = g.cnt; if (prog(g) >= 100) { c.v = c.pv || 0; delete c.pv; } else { c.pv = c.v || 0; c.v = c.n; } }
  else { g.done = !g.done; g.doneAt = g.done ? Date.now() : undefined; const t = g.tk && TK().find((x) => x.id === g.tk); if (t) { t.done = g.done; t.doneAt = g.doneAt; t.dd = g.done && t.s ? clampD(TODAY, t) : undefined; } }
  save(); render(); if (prog(g) >= 100) { toast('🎉 ' + g.t); yay(); } return true;
}

// ── 어떻게 나눌지 짐작 ──
const monTs = (g) => { const ts = tasksOf(g.id).filter((t) => t.k !== 'amt'), l = ts.filter((t) => /^\d{1,2}월$/.test(t.t.trim())); return l.length && l.length === ts.length ? l : []; };
function guess(g) {
  const ts = tasksOf(g.id).filter((t) => t.k !== 'amt'), N = g.num || {};
  if (N.tgt != null && (!N.rev || N.st != null)) return { k: 'amt' };
  if (monTs(g).length) return { k: 'same' };
  if (ts.length) return { k: 'task' };
  const re = /([\d][\d,.]*)\s*(만|천|억)?\s*(권|곳|회|번|개|편|명|점|kg|km|시간|장|건|%)?/g; let m, l = null; while ((m = re.exec(g.t))) if (m[2] || m[3]) l = m; // 단위가 있는 숫자만
  if (/유지/.test(g.t)) return { k: 'same' };
  if (l && l[3] !== '%') { const n = pNum(l[1] + (l[2] || '')), base = (g.t.slice(0, l.index) + g.t.slice(l.index + l[0].length)).replace(/\s*총\s*$/, '').replace(/\s+/g, ' ').trim() || g.t;
    if (n) return /만|천|억/.test(l[2] || '') || /점|kg|명/.test(l[3] || '') || /팔로워|구독|스레드|인스타|유튜브/.test(g.t) ? { k: 'cum', tot: n, u: l[3] || '명', base } : { k: 'sum', tot: n, u: l[3] || '', base }; }
  return { k: liveOf(g).length ? 'same' : 'free', none: !liveOf(g).length };
}
const firstM = (g) => +g.p === T.y ? T.m : 1;
// 다시 나눌 때 그대로 둘 달: 지난달이거나 기록이 있는 달 (루틴 실행률은 루틴에 남아 있어 바꿔도 돼요)
const keepK = (g) => mKids(g).filter((c) => c.p < mKey(T.y, T.m) && g.p === String(T.y) || c.done || c.cry || (c.note || '').trim() || (c.cnt && c.cnt.v) || (c.ma && maVal(c) != null) || tasksOf(c.id).some((t) => t.done) || (!isRate(c) && prog(c) > 0));
function newSet(g) {
  const s = guess(g), f = firstM(g), have = mKids(g);
  MX.set = { id: g.id, k: s.k, base: s.base || g.t, tot: (g.ms && g.ms.tot) ?? s.tot ?? null, u: (g.ms && g.ms.u) ?? s.u ?? '', st: (g.ms && g.ms.st) ?? 0, on: Array.from({ length: 12 }, (_, i) => i + 1 >= f), txt: Array(12).fill(''), val: {}, tm: {} };
  const S_ = MX.set, kp = keepK(g); S_.busy = {}; S_.kept = 0; kp.forEach((c) => { const i = +c.p.slice(5) - 1; S_.busy[i] = 1; S_.on[i] = false; if (c.cnt && c.ms === 'sum') S_.kept += +c.cnt.n || 0; });
  if (g.ms && have.length && g.ms.k) S_.k = g.ms.k;
  tasksOf(g.id).filter((t) => t.k !== 'amt').forEach((t, i, l) => { S_.tm[t.id] = t.s && t.s.slice(0, 4) === g.p ? +t.s.slice(5, 7) : Math.min(12, f + Math.floor((13 - f) * i / l.length)); });
}
function spread(s) { // 켠 달마다 숫자
  const on = s.on.map((x, i) => x ? i : -1).filter((i) => i >= 0), n = on.length, out = {}; if (!n || s.tot == null) return out; const tot = s.k === 'sum' ? Math.max(0, s.tot - (s.kept || 0)) : s.tot;
  on.forEach((i, q) => { const d = Math.abs(s.tot - s.st) >= 24 || Number.isInteger(s.tot) && s.k === 'sum' ? 1 : 10;
    out[i] = s.k === 'cum' ? Math.round((s.st + (s.tot - s.st) * (q + 1) / n) * d) / d : Math.ceil(tot * (q + 1) / n - 1e-9) - Math.ceil(tot * q / n - 1e-9); });
  return out;
}
const KN = { same: '🔁 매달 같게', sum: '🔢 나눠서 채우기', cum: '📈 점점 올리기', free: '✍️ 달마다 다르게', amt: '💰 금액 목표대로', task: '☑ 적어 둔 할 일 넣기' };
function setHTML(g) {
  const s = MX.set, ts = tasksOf(g.id).filter((t) => t.k !== 'amt'), mt = monTs(g);
  const ks = [...(g.num && g.num.tgt != null ? ['amt'] : []), ...(ts.length && !mt.length ? ['task'] : []), 'same', 'sum', 'cum', 'free'], sp = spread(s);
  const top = s.k === 'same' ? `<input data-mxs="base" value="${esc(s.base)}" placeholder="매달 할 일">`
    : s.k === 'sum' ? `<input data-mxs="base" value="${esc(s.base)}" placeholder="이름"><span>1년에</span><input class="num w" data-mxs="tot" inputmode="decimal" value="${s.tot != null ? nf(s.tot) : ''}" placeholder="24"><input class="num" data-mxs="u" value="${esc(s.u)}" placeholder="권">`
    : s.k === 'cum' ? `<input data-mxs="base" value="${esc(s.base)}" placeholder="이름"><span>지금</span><input class="num w" data-mxs="st" inputmode="decimal" value="${nf(s.st)}"><span>→ 12월</span><input class="num w" data-mxs="tot" inputmode="decimal" value="${s.tot != null ? nf(s.tot) : ''}" placeholder="20000"><input class="num" data-mxs="u" value="${esc(s.u)}" placeholder="명">` : '';
  const body = s.k === 'task' ? `<div class="mtl">${ts.map((t) => `<div><span>${t.done ? '✓ ' : ''}${esc(t.t)}</span><select data-mxt="${t.id}">${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${s.tm[t.id] === i + 1 ? 'selected' : ''}>${i + 1}월</option>`).join('')}<option value="0" ${s.tm[t.id] === 0 ? 'selected' : ''}>안 넣기</option></select></div>`).join('')}</div>`
    : `<div class="mq">${[['all', '매달'], ['q', '분기마다'], ['h1', '상반기'], ['h2', '하반기']].map(([k, n]) => `<button data-mx="q|${k}">${n}</button>`).join('')}<small>달을 눌러 켜고 꺼요</small></div>
      <div class="m12 ${s.k === 'free' ? 'fr' : ''}">${s.on.map((on, i) => `<div class="mc2 ${on ? 'on' : ''}"><button data-mx="on|${i}">${on ? '✓ ' : ''}${i + 1}월</button>${!on ? (s.busy[i] ? '<small>그대로</small>' : '') : s.k === 'free' ? `<textarea data-mxf="${i}" rows="2" placeholder="할 일 (한 줄에 하나)">${esc(s.txt[i])}</textarea>` : s.k === 'sum' || s.k === 'cum' ? `<span><input class="num" data-mxv="${i}" inputmode="decimal" value="${s.val[i] != null ? nf(s.val[i]) : sp[i] != null ? nf(sp[i]) : ''}">${esc(s.u)}</span>` : s.k === 'amt' ? `<span>${fmtV(g, maTgt({ par: g.id, p: mKey(g.p, i + 1) }))}</span>` : ''}</div>`).join('')}</div>`;
  return `<div class="msw"><div class="mk">${ks.map((k) => `<button data-mx="k|${k}" class="${s.k === k ? 'on' : ''}">${KN[k]}</button>`).join('')}</div>
    ${top ? `<div class="mt">${top}</div>` : ''}${body}
    <div class="mgo"><button class="go" data-mx="make">월별 계획 만들기</button><button data-mx="cancel">닫기</button>${mKids(g).length ? '<small>체크나 숫자를 적은 달은 그대로 두고, 나머지만 새로 나눠요</small>' : mt.length ? `<small>적어 둔 1월·2월… 칸 ${mt.length}개는 월별 목표로 바뀌어요</small>` : ''}</div></div>`;
}
// s: 설정, 만든 것·바꾼 것은 U 에 적어 되돌릴 수 있게
function build(g, s, U) {
  const kp = keepK(g), dr = mKids(g).filter((c) => !kp.includes(c));
  U.par.push([g.id, g.ms && JSON.parse(JSON.stringify(g.ms))]);
  dr.forEach((c) => { U.gone.push(c); tasksOf(c.id).forEach((t) => { U.ts.push(JSON.parse(JSON.stringify(t))); if (t.s) t.gid = g.id; }); });
  const di = new Set(dr.map((c) => c.id)); DATA.goals = DATA.goals.filter((c) => !di.has(c.id)); DATA.tasks = TK().filter((t) => !di.has(t.gid));
  const busy = new Set(kp.map((c) => c.p)); let n = 0, at = Date.now();
  const mk = (i, o) => { const c = { id: uid() + n, lv: 'M', p: mKey(g.p, i), par: g.id, pct: 0, at: at + n, o: at + n, ...o }; n++; DATA.goals.push(c); U.made.push(c.id); return c; };
  const ts = tasksOf(g.id).filter((t) => t.k !== 'amt');
  if (s.k === 'task') ts.forEach((t) => { const m = s.tm[t.id]; if (!m) return; U.ts.push(JSON.parse(JSON.stringify(t)));
    const c = mk(m, { t: t.t, ms: 'free', ...(t.done ? { done: true, doneAt: t.doneAt } : {}) });
    if (t.s && t.s.slice(0, 7) === c.p) { t.gid = c.id; c.tk = t.id; } else DATA.tasks = TK().filter((x) => x !== t); });
  else {
    const mt = s.k === 'same' ? monTs(g) : [], sp = spread(s);
    s.on.forEach((on, i) => {
      const k = mKey(g.p, i + 1), old = mt.find((t) => parseInt(t.t) === i + 1); if ((!on && !(old && old.done)) || busy.has(k)) return;
      if (s.k === 'free') return s.txt[i].split('\n').map((x) => x.trim()).filter(Boolean).forEach((t) => mk(i + 1, { t, ms: 'free' }));
      if (s.k === 'amt') return mk(i + 1, { t: g.t, ms: 'amt', ma: 1 });
      if (s.k === 'same') return mk(i + 1, { t: s.base, ms: 'same', ...(old && old.done ? { done: true, doneAt: old.doneAt } : {}) });
      const v = s.val[i] ?? sp[i]; if (v == null || (s.k === 'sum' && !v)) return;
      mk(i + 1, { t: s.base, ms: s.k, cnt: { n: v, u: s.u, ...(s.k === 'cum' ? { st: s.st } : { v: 0 }) } });
    });
    if (n && mt.length) { mt.forEach((t) => U.ts.push(JSON.parse(JSON.stringify(t)))); DATA.tasks = TK().filter((t) => !mt.includes(t)); }
  }
  g.ms = { k: s.k === 'task' ? 'free' : s.k, ...(s.k === 'sum' || s.k === 'cum' ? { tot: s.k === 'sum' ? Math.max(s.tot || 0, mKids(g).reduce((a, c) => a + (c.cnt ? +c.cnt.n : 0), 0)) : s.tot, st: s.st, u: s.u } : {}) };
  if (!mKids(g).length) delete g.ms;
  return n;
}
const newU = () => ({ made: [], gone: [], ts: [], par: [] });
function undo() {
  const U = MX.undo; if (!U) return; MX.undo = null; const md = new Set(U.made), ti = new Set(U.ts.map((t) => t.id));
  DATA.goals = DATA.goals.filter((c) => !md.has(c.id)).concat(U.gone); DATA.tasks = TK().filter((t) => !ti.has(t.id) && !md.has(t.gid)).concat(U.ts);
  U.par.forEach(([id, m]) => { const g = byId(id); if (g) { if (m) g.ms = m; else delete g.ms; } }); save(); render(); toast('나누기 전으로 되돌렸어요');
}
const undoBtn = () => MX.undo ? `<button class="mun" data-mx="undo">↶ 방금 나눈 것 되돌리기</button>` : '';

// ── 1년 목표 안: ① 월별 계획 ──
function monthPlan(g) {
  const ks = mKids(g), nowK = mKey(T.y, T.m), ms = missN(g);
  const hd = (x) => `<div class="stp"><b>1</b>월별 계획${x}</div>`;
  if (MX.set && MX.set.id === g.id) return hd('') + setHTML(g);
  if (!ks.length) return hd('') + `<button class="mbig" data-mx="open|${g.id}">📅 월별 계획으로 나누기</button>${undoBtn()}`;
  const sel = MX.sel && MX.sel.slice(0, 4) === g.p ? MX.sel : g.p === String(T.y) ? nowK : ks[0].p, l = mKids(g).filter((c) => c.p === sel);
  return hd(`<small>${ms ? `<em>${ms}달 못 채움</em>` : g.p <= String(T.y) ? '밀린 달 없음' : ''}</small>`) + `<div class="m12 bd">${Array.from({ length: 12 }, (_, i) => { const k = mKey(g.p, i + 1), x = atM(g, k), c = x[0];
      const v = !x.length ? '' : x.length === 1 && c.cnt ? (c.ms === 'cum' ? (c.cnt.v != null ? nf(c.cnt.v) : '~' + nf(c.cnt.n)) : nf(c.cnt.v || 0) + '/' + nf(c.cnt.n)) : x.length > 1 ? x.filter(isOk).length + '/' + x.length : isOk(c) ? '✓' : k > nowK ? '·' : prog(c) + '%';
      return `<button class="mcl ${toneM(x, k)} ${k === sel ? 'sel' : ''}" data-mx="sel|${k}"><b>${i + 1}월</b><span>${v}</span></button>`; }).join('')}</div>
    <div class="msw mrow"><div class="mrh"><b>${+sel.slice(5)}월</b><button data-mx="gom|${sel}">${+sel.slice(5)}월 탭에서 보기 →</button></div>
      ${l.map((c) => `<div class="mr1"><button class="ck ${prog(c) >= 100 ? 'y' : ''}" data-ck="${c.id}">${prog(c) >= 100 ? '✓' : ''}</button><input data-mxi="t|${c.id}" value="${esc(c.t)}">${trk(c, 1) || `<span class="pc">${isRate(c) ? '루틴 ' : ''}${prog(c)}%</span>`}<button class="mx0" data-mx="del|${c.id}" aria-label="지우기">×</button></div>`).join('')}
      <div class="mr1"><span class="ck0">＋</span><input data-mxadd="${g.id}|${sel}" placeholder="${+sel.slice(5)}월에 할 일을 적고 Enter"></div></div>
    <div class="mgo"><button data-mx="open|${g.id}">⚙ 다시 나누기</button>${undoBtn()}</div>`;
}
// ② 하루 루틴
function routPlan(g, n) {
  const Y = rgOf(g), l = [...routinesOf(Y.id), ...(Y !== g ? routinesOf(g.id) : [])], k = g.lv === 'M' ? g.p : mKey(T.y, T.m), p = l.length ? mPct(+k.slice(0, 4), +k.slice(5), l.filter((r) => !r.off)) : null;
  return `<div class="stp r"><b>${n}</b>하루 루틴<small>${p != null && k <= mKey(T.y, T.m) ? `${+k.slice(5)}월 ${p}%` : ''}</small></div>${l.map(rrHTML).join('')}<div class="tadd"><input type="text" id="rIn-${Y.id}" placeholder="이 목표를 위해 매일·매주 할 일을 적고 Enter" data-radd="${Y.id}"></div>`;
}
const xtra = (g, label, html) => `<details class="xtra" data-xo="${g.id}" ${MX.more[g.id] ? 'open' : ''}><summary>더 적기 · ${label}</summary><div class="xin">${html}</div></details>`;
document.addEventListener('toggle', (e) => { const k = e.target.dataset && e.target.dataset.xo; if (k) MX.more[k] = e.target.open; }, true);

// ── 월 탭: 블럭마다 이어진 루틴 한 줄 ──
function routLine(id) {
  const y = S.y, m = S.m, k = mKey(y, m), nowK = mKey(T.y, T.m), l = id ? liveR().filter((r) => r.gid === id) : []; if (!l.length) return '';
  const a = ds(y, m, 1), b = ds(y, m, lastDay(y, m)), td = new Set(k === nowK ? todayR().map((r) => r.id) : []);
  return `<div class="rln">${l.map((r) => { const q = mGoal(r, y, m), c = cntIn(r.id, a, b), on = rDone(r.id, TODAY); return `<span class="rch ${on && k === nowK ? 'on' : ''}">${td.has(r.id) ? `<button data-rck="${r.id}|${TODAY}" title="오늘 했어요">${on ? '✓' : ''}</button>` : '<i>🔁</i>'}<em>${esc(r.t)}</em>${k <= nowK ? `<small class="${c >= q ? 'ok' : ''}">${c}/${q}</small>` : `<small>${fLabel(r)}</small>`}</span>`; }).join('')}</div>`;
}
// 월 탭 위: 12달 이동 줄 + 지난달까지 못 끝낸 일
function monthTop() {
  const nowK = mKey(T.y, T.m), k = mKey(S.y, S.m);
  const line = `<div class="m12 bd top">${Array.from({ length: 12 }, (_, i) => { const q = mKey(S.y, i + 1), x = goalsAt('M', q).filter((c) => !c.cry); return `<button class="mcl ${toneM(x, q)} ${q === k ? 'sel' : ''}" data-l="M" data-k="${q}"><b>${i + 1}월</b><span>${!x.length ? '' : q > nowK ? x.length + '개' : avg(x) + '%'}</span></button>`; }).join('')}</div>`;
  const late = k === nowK ? DATA.goals.filter((c) => c.lv === 'M' && c.p < nowK && c.p.slice(0, 4) === String(T.y) && (c.ms === 'sum' || c.ms === 'free') && !c.cry && prog(c) < 100 && byId(c.par)) : [];
  return line + (late.length ? `<div class="late"><b>지난달까지 못 끝낸 것</b>${late.map((c) => `<button data-mx="cry|${c.id}"><small>${+c.p.slice(5)}월</small> ${esc(c.t)}${c.cnt ? ` ${nf(c.cnt.n - (c.cnt.v || 0))}${esc(c.cnt.u)}` : ''} <u>이번 달로 →</u></button>`).join('')}</div>` : '');
}
function carry(c) {
  const k = mKey(T.y, T.m), at = Date.now(); c.cry = k;
  if (c.cnt) { const left = c.cnt.n - (c.cnt.v || 0), to = DATA.goals.find((x) => x.par === c.par && x.p === k && x.ms === 'sum' && x.t === c.t); if (to) to.cnt.n += left; else DATA.goals.push({ id: uid(), lv: 'M', p: k, par: c.par, pct: 0, at, o: at, t: c.t, ms: 'sum', cnt: { n: left, v: 0, u: c.cnt.u } }); }
  else { const n = { id: uid(), lv: 'M', p: k, par: c.par, pct: 0, at, o: at, t: c.t, ms: 'free', note: c.note }; DATA.goals.push(n); tasksOf(c.id).filter((t) => !t.done).forEach((t) => { t.gid = n.id; if (c.tk === t.id) { n.tk = t.id; delete c.tk; } }); }
  save(); render(); toast('이번 달로 옮겼어요');
}
// 월 탭 아래: 아직 달로 안 나눈 1년 목표를 한 번에
const GN = (g, s) => { const f = firstM(g), n = 13 - f; return s.k === 'amt' ? '금액 목표대로' : s.k === 'same' ? '매달 같게' : s.k === 'task' ? '적어 둔 할 일을 달에' : s.k === 'sum' ? `${n}달에 ${nf(s.tot)}${s.u} 나누기` : s.k === 'cum' ? `12월까지 ${nf(s.tot)}${s.u}` : ''; };
const todoY = (y) => goalsAt('Y', String(y)).filter((g) => !mKids(g).length && prog(g) < 100);
const auto = (g) => { const s = guess(g); return s.none || s.k === 'cum' || s.k === 'task' ? null : s; };
function unsplit() {
  const l = todoY(S.y); if (!l.length) return undoBtn();
  const rows = l.map((g) => [g, guess(g), !!auto(g)]).sort((a, b) => b[2] - a[2]), n = rows.filter(([g, , a]) => a && MX.bulk[g.id] !== 0).length;
  return `<details class="uns" data-xo="uns" ${MX.more.uns ?? !goalsAt('M', keyOf('M')).length ? 'open' : ''}><summary>아직 월별로 안 나눈 1년 목표 ${l.length}개</summary><div class="unl">${rows.map(([g, s, a]) => `<div class="${a ? '' : 'q'}">${a ? `<button class="ck ${MX.bulk[g.id] !== 0 ? 'y' : ''}" data-mx="bk|${g.id}">${MX.bulk[g.id] !== 0 ? '✓' : ''}</button>` : '<span class="ck0"></span>'}<span>${esc(g.t)}</span><small>${s.none ? '' : GN(g, s)}</small><button class="dv" data-mx="goy|${g.id}">직접 나누기</button></div>`).join('')}</div>
    ${n ? `<button class="mbig" data-mx="bulk">✓ 표시한 ${n}개 한 번에 나누기</button>` : ''}</details>${undoBtn()}`;
}
// 1년 탭 아래: 월별 실행표
function yearTable(y) {
  const gs = goalsAt('Y', String(y)).filter((g) => mKids(g).length); if (!gs.length) return '';
  const nowK = mKey(T.y, T.m), M12 = Array.from({ length: 12 }, (_, i) => mKey(y, i + 1));
  return `<div class="ytw"><table class="yt"><tr><th class="nm"></th>${M12.map((k, i) => { const x = goalsAt('M', k).filter((c) => !c.cry), a = avg(x); return `<th class="${k === nowK ? 'nw' : ''}"><button data-l="M" data-k="${k}">${i + 1}월<small>${a != null && k <= nowK ? a + '%' : '&nbsp;'}</small></button></th>`; }).join('')}</tr>
    ${gs.map((g) => `<tr><td class="nm"><button data-jump="${g.id}">${esc(g.t)}</button></td>${M12.map((k) => { const x = atM(g, k), t = toneM(x, k); return `<td class="${k === nowK ? 'nw' : ''}">${x.length ? `<button class="mcl ${t}" data-mx="goc|${g.id}|${k}" title="${esc(x.map((c) => c.t).join(', '))}">${t === 'ok' ? '✓' : t === 'fut' ? '' : avg(x) + '%'}</button>` : ''}</td>`; }).join('')}</tr>`).join('')}</table></div>
    <div class="rleg"><span><i class="mcl ok"></i>해냈어요</span><span><i class="mcl mid"></i>절반 넘게</span><span><i class="mcl low"></i>못 했어요</span><span><i class="mcl slow"></i>이번 달 밀림</span></div>`;
}
// 루틴 탭에서 이 루틴이 이어진 달 목표
function rGo(g) { if (g.lv !== 'Y') return esc(g.t); const c = atM(g, mKey(T.y, T.m))[0]; return `<button class="rgo" data-jump="${(c || g).id}">${c ? T.m + '월 ' : ''}${esc(c ? c.t : g.t)}${c ? ' ' + prog(c) + '%' : ''} ›</button>`; }

// ── 누르기·적기 ──
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-mx]'); if (!b) return; const [op, a, c] = b.dataset.mx.split('|'), s = MX.set, g = byId(a);
  if (op === 'open' && g) { newSet(g); return render(); }
  if (op === 'cancel') { MX.set = null; return render(); }
  if (op === 'k') { s.k = a; s.val = {}; return render(); }
  if (op === 'on') { if (s.busy[+a]) return toast('기록이 있는 달은 그대로 둬요'); s.on[+a] = !s.on[+a]; s.val = {}; return render(); }
  if (op === 'q') { const f = firstM(byId(s.id)); s.val = {}; s.on = s.on.map((_, i) => !s.busy[i] && (a === 'all' ? i + 1 >= f : a === 'q' ? i % 3 === 2 && i + 1 >= f : a === 'h1' ? i < 6 && i + 1 >= f : i >= 6)); return render(); }
  if (op === 'make') {
    const y = byId(s.id); if (!y) return;
    if ((s.k === 'sum' || s.k === 'cum') && s.tot == null) return toast('1년 숫자를 먼저 적어 주세요');
    if (s.k === 'free' && !s.txt.some((t, i) => s.on[i] && t.trim())) return toast('한 달이라도 할 일을 적어 주세요');
    if (s.k !== 'free' && s.k !== 'task' && !s.on.some(Boolean)) return toast('달을 하나 이상 켜 주세요');
    const U = newU(), n = build(y, s, U); MX.undo = U; MX.set = null; MX.sel = null; save(); render(); return toast(n ? `월별 목표 ${n}개를 만들었어요` : '새로 만들 달이 없어요');
  }
  if (op === 'undo') return undo();
  if (op === 'sel') { MX.sel = a; return render(); }
  if (op === 'gom') { VIEW = 'goals'; return go('M', a); }
  if (op === 'goy' && g) { go('Y', g.p); open = g.id; newSet(g); render(); return show(g.id); }
  if (op === 'goc' && g) { MX.sel = c; open = g.id; render(); return show(g.id); }
  if (op === 'del' && g) { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = '지울까요?'; return; } DATA.goals = DATA.goals.filter((x) => x !== g); DATA.tasks = TK().filter((t) => t.gid !== g.id); MX.undo = null; save(); return render(); }
  if (op === 'stp' && g && g.cnt) { const was = prog(g); g.cnt.v = Math.max(0, (+g.cnt.v || 0) + +c); delete g.cnt.pv; save(); render(); if (was < 100 && prog(g) >= 100) { toast('🎉 ' + g.t); yay(); } return; }
  if (op === 'cry' && g) return carry(g);
  if (op === 'bk') { MX.bulk[a] = MX.bulk[a] === 0 ? 1 : 0; return render(); }
  if (op === 'bulk') { const U = newU(); let n = 0; todoY(S.y).filter((x) => auto(x) && MX.bulk[x.id] !== 0).forEach((x) => { newSet(x); if (build(x, MX.set, U)) n++; }); MX.set = null; MX.undo = U; save(); render(); return toast(`1년 목표 ${n}개를 월별로 나눴어요`); }
});
const show = (id) => setTimeout(() => { const el = document.querySelector(`.g[data-gid="${id}"]`); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 60);
document.addEventListener('input', (e) => { const d = e.target.dataset, s = MX.set; if (!s) return;
  if (d.mxf != null) s.txt[+d.mxf] = e.target.value;
  if (d.mxs === 'base' || d.mxs === 'u') s[d.mxs] = e.target.value.trim();
  if (d.mxv != null) { const v = pNum(e.target.value); if (v == null) delete s.val[+d.mxv]; else s.val[+d.mxv] = v; } });
document.addEventListener('change', (e) => { const d = e.target.dataset, s = MX.set;
  if (s && d.mxt) { s.tm[d.mxt] = +e.target.value; return; }
  if (s && (d.mxs === 'tot' || d.mxs === 'st')) { const v = pNum(e.target.value); s[d.mxs] = v == null && d.mxs === 'st' ? 0 : v; s.val = {}; return render(); }
  if (s && d.mxs === 'u') return render();
  if (!d.mxi) return; const [f, id] = d.mxi.split('|'), g = byId(id); if (!g) return; const was = prog(g), x = e.target.value.trim();
  if (f === 't') { if (x) g.t = x; }
  if (f === 'ma') writeMa(g, x ? parseV(byId(g.par), x) : null);
  if (f === 'v') { const v = pNum(x); delete g.cnt.pv; if (v == null) { if (g.ms === 'cum') delete g.cnt.v; else g.cnt.v = 0; } else g.cnt.v = v; }
  if (f === 'n') { const v = pNum(x), Y = byId(g.par); if (v != null) { if (Y && Y.ms && g.ms === 'sum') Y.ms.tot += v - g.cnt.n; g.cnt.n = v; } }
  save(); render(); if (was < 100 && prog(g) >= 100 && f !== 'n') { toast('🎉 ' + g.t); yay(); } });
document.addEventListener('keydown', (e) => { const d = e.target.dataset; if (!d || e.key !== 'Enter' || e.isComposing) return;
  if (d.mxi || d.mxv != null || d.mxs) return e.target.blur();
  if (!d.mxadd) return; const [id, k] = d.mxadd.split('|'), Y = byId(id), t = e.target.value.trim(); if (!Y || !t) return;
  const at = Date.now(); DATA.goals.push({ id: uid(), lv: 'M', p: k, par: id, pct: 0, at, o: at, t, ms: 'free' }); if (!Y.ms) Y.ms = { k: 'free' }; save(); render(); const n = document.querySelector(`[data-mxadd="${id}|${k}"]`); if (n) n.focus(); });
