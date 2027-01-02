// 월 탭 맨 위 한 달 달력 + 1년 탭 맨 위 연력.
// 기간: 달 목표에 붙은 할 일 {gid, pc:1, t, s, e, q(나눠서 채우기의 분량) 또는 qt(글로 적은 분량), done}
const PC = { e: null, drag: null };
// 색은 1년 목표마다 달라요
const tcOf = (id) => { const g = byId(id), r = g && g.lv === 'M' && byId(g.par) || g; if (!r) return PAL[0]; const l = goalsAt(r.lv, r.p), i = l.indexOf(r); return PAL[(i < 0 ? 0 : i) % PAL.length]; };
const isQ = (g) => !!(g && g.cnt && g.ms === 'sum');
const pcs = (g) => tasksOf(g.id).filter((t) => t.s && t.k !== 'amt');
const qOf = (g, t) => isQ(g) ? (t.q != null ? nf(t.q) + g.cnt.u : '') : t.qt || '';
const pcName = (g, t) => { if (t.rid) return; const q = qOf(g, t); t.t = g.t + (q ? ' ' + q : ''); };
const pcNames = (g) => pcs(g).forEach((t) => { if (t.pc) pcName(g, t); });
const md = (k) => +k.slice(5, 7) + '.' + +k.slice(8);
const span = (t) => md(t.s) + ((t.e || t.s) !== t.s ? '~' + md(t.e) : '');
const leftQ = (g, x) => isQ(g) ? Math.max(0, Math.round((g.cnt.n - Math.max(pcs(g).filter((t) => t.pc && t !== x).reduce((s, t) => s + (+t.q || 0), 0), g.cnt.v || 0)) * 10) / 10) : null;
// 기간을 체크하면 그만큼 달 목표가 채워져요
function pcTog(t) { const g = byId(t.gid); if (!g || !t.pc) return; delete t.mk; if (isQ(g) && t.q) { g.cnt.v = Math.max(0, Math.round(((+g.cnt.v || 0) + (t.done ? +t.q : -t.q)) * 10) / 10); delete g.cnt.pv; } }
// 달 목표를 한 번에 체크·풀기 할 때 기간도 같이
function pcAll(g, on) { const l = pcs(g).filter((t) => t.pc), mk = l.filter((t) => t.mk); (on ? l.filter((t) => !t.done) : mk.length ? mk : l).forEach((t) => { t.done = on; if (on) { t.mk = 1; t.doneAt = Date.now(); t.dd = clampD(TODAY, t); } else { delete t.mk; delete t.dd; delete t.doneAt; } }); }

// 카드·1년 목표 안에 보이는 기간 줄
function pcLine(g) {
  if (g.ma) return ''; const l = pcs(g);
  return `<div class="pcl">${l.map((t) => `<button class="${t.done ? 'dn' : overdue(t) ? 'od' : ''}" data-cal="edit|${t.id}">${t.done ? '✓ ' : ''}${span(t)}${t.pc ? (qOf(g, t) ? ' · ' + esc(qOf(g, t)) : '') : ' · ' + esc(t.t)}</button>`).join('')}<button class="ad" data-cal="new|${g.id}">${l.length ? '＋ 기간' : '📅 언제부터 언제까지'}</button></div>`;
}
function pcEdit() {
  const e = PC.e; if (!e) return ''; const t = e.id && TK().find((x) => x.id === e.id), g = byId(e.gid);
  const l = srcs().filter((x) => !x.t), when = `<input type="date" data-calf="s" value="${e.s || ''}"><span>~</span><input type="date" data-calf="e" value="${e.e || ''}">`;
  const who = t ? `<b class="nm">${esc(t.pc && !t.rid && g ? g.t : t.t)}${t.rid && g ? ` <small>${esc(g.t)}</small>` : ''}</b>` : `<select data-calf="gid"><option value="">무엇을 할까요?</option>${l.map((x) => `<option value="${x.g.id}" ${x.g.id === e.gid ? 'selected' : ''}>${esc(srcName(x))}</option>`).join('')}<option value="+" ${e.gid === '+' ? 'selected' : ''}>＋ 새로 적기</option></select>${e.gid === '+' ? `<input class="nw" data-calf="nt" value="${esc(e.nt || '')}" placeholder="할 일 이름">` : ''}`;
  const amt = t && t.am && g ? `<span>${+t.rp.slice(5)}월</span><input class="w" data-calf="am" inputmode="decimal" value="${esc(e.am ?? '')}" placeholder="${isPt(g) ? '점수' : '금액'} 적기"><span>/ ${fmtV(g, maTgt({ par: g.id, p: t.rp }))}${g.num.rev ? ' 이하' : ''}</span>` : t && (!t.pc || t.rid) ? '' : isQ(g) ? `<input class="num" data-calf="q" inputmode="decimal" value="${e.q ?? ''}"><span>${esc(g.cnt.u)}</span>` : `<input class="am" data-calf="qt" value="${esc(e.qt || '')}" placeholder="얼마나 (예: 3번, 10km)">`;
  return `<div class="msw pce" id="pce"><div class="mt">${who}</div><div class="mt">${when}${amt}</div><div class="mgo"><button class="go" data-cal="save">${t ? '고치기' : '넣기'}</button>${t ? `<button data-cal="done">${t.done ? '↶ 안 했어요' : '✓ 했어요'}</button><button data-cal="del">달력에서 빼기</button>` : ''}<button data-cal="close">닫기</button><small>${e.w ? '끝나는 날을 달력에서 누르세요' : '달력에서 날짜를 눌러도 바뀌어요'}</small></div></div>`;
}
// 반복 일정에서 그 달 금액을 적으면 월 목표 금액에도 같이 들어가요
function amSave(t, e) { const g = byId(t.gid), m = g && { par: g.id, p: t.rp }; if (!m || e.am == null) return; const x = e.am.trim(), v = x ? parseV(g, x) : null, o = maVal(m); if (x && v == null) return toast('숫자를 알아볼 수 없어요'); if (v === o || (x && o != null && fmtV(g, o) === x)) return; writeMa(m, v); }
// 달력에서 빼기: 달력에 올리면서 생긴 기간은 지우고, 쪼갠 할 일은 날짜만 없애요
function calOff(t) { const g = byId(t.gid), ru = t.rid && g && (g.rep || []).find((x) => x.id === t.rid); if (ru) { ru.on = ru.on.filter((m) => m !== +t.rp.slice(5)); if (!ru.on.length) g.rep = g.rep.filter((x) => x !== ru); } if (t.pc) { if (g && g.tk === t.id) delete g.tk; DATA.tasks = TK().filter((x) => x !== t); } else { delete t.s; delete t.e; } }
// 달력에 올릴 수 있는 것: 올해 1년 계획 전부(그 달로 나눈 게 있으면 그 달 계획으로) + 달에만 적은 계획 + 날짜 없는 쪼갠 할 일
function srcs() {
  const k = keyOf('M'), ms = goalsAt('M', k).filter((c) => !c.cry), used = new Set(), out = [];
  goalsAt('Y', String(S.y)).forEach((Y) => {
    const l = ms.filter((c) => c.par === Y.id); l.forEach((c) => used.add(c.id));
    if (prog(Y) >= 100 && !l.length) return;
    (l.length ? l : [Y]).forEach((c) => out.push({ g: c, Y }));
    tasksOf(Y.id).filter((t) => isSub(t) && !t.pc && !t.done).forEach((t) => out.push({ t, g: Y, Y }));
  });
  ms.filter((c) => !used.has(c.id)).forEach((c) => out.push({ g: c, Y: c }));
  return out;
}
const srcName = (x) => x.t ? x.t.t : x.g.t + (isQ(x.g) ? ' ' + nf(x.g.cnt.n) + x.g.cnt.u : '');
// 목록 묶음: 한 번 / 여러 번 / 꾸준히 / 숫자. 저절로 나누고, 다른 묶음에 끌어다 놓으면 Y.kg에 기억해요
const KG = [['one', '한 번 하기'], ['many', '여러 번 하기'], ['keep', '꾸준히 하기'], ['num', '숫자 채우기']];
function kgOf(Y) {
  if (Y.kg) return Y.kg;
  const k = (Y.ms && Y.ms.k) || guess(Y).k;
  return /^첫\s/.test(Y.t) ? 'one' : k === 'amt' || k === 'cum' || /매출|%/.test(Y.t) ? 'num' : k === 'sum' ? 'many' : k === 'same' ? 'keep' : 'one';
}
let KGX = {}; try { KGX = JSON.parse(localStorage.getItem('goals-kg') || '{}') || {}; } catch {}
function calChips() {
  const [a, z] = bounds('M', keyOf('M')), l = srcs();
  const row = (x) => {
    const on = x.t ? (x.t.s ? [x.t] : []) : TK().filter((t) => t.s && t.pc && (t.gid === x.g.id || t.gid === x.Y.id) && t.s <= z && (t.e || t.s) >= a), d = on.map(span).join(', '), n = srcName(x);
    return `<button class="cp ${x.t ? 'sb' : ''} ${on.length ? 'in' : ''}" data-src="${x.t ? 't|' + x.t.id : 'g|' + x.g.id}" data-cal="${x.t ? (x.t.s ? 'edit|' + x.t.id : '') : 'new|' + x.g.id}" title="${esc(n + (d ? ' · ' + d : ''))}" style="--tc:${tcOf(x.g.id)}"><i></i><span>${esc(n)}</span>${d ? `<em>${d}</em>` : ''}</button>`;
  };
  return `<div class="mcn" id="mcn">${l.length ? KG.map(([k, n]) => {
    const r = l.filter((x) => kgOf(x.Y) === k), c = r.filter((x) => !x.t).length, off = KGX[k];
    return `<section data-kg="${k}"><button class="kh" data-kgt="${k}" aria-expanded="${!off}"><b>${n}</b><span>${c}</span><u>${off ? '▸' : '▾'}</u></button>${off ? '' : `<div>${r.map(row).join('')}</div>`}</section>`; }).join('') : ''}<small>${l.length ? '끌어서 달력에 놓기 · 막대를 여기로 끌어오면 빼기 · 묶음이 다르면 맞는 묶음으로 끌기' : '날짜를 누르거나 쭉 끌면 그 기간에 할 일을 넣어요'}</small></div>`;
}
document.addEventListener('click', (ev) => { const b = ev.target.closest('[data-kgt]'); if (!b) return; const k = b.dataset.kgt; KGX[k] = !KGX[k]; try { localStorage.setItem('goals-kg', JSON.stringify(KGX)); } catch {} render(); });
const monthCal = () => `<div class="mcw"><div class="mcal" id="mcal">${calGrid()}</div>${calChips()}</div>${PC.e ? pcEdit() : ''}`;
function calGrid() {
  const { y, m } = S, a = ds(y, m, 1), n = lastDay(y, m), first = wdOf(a), st = addDays(a, -first), wk = Math.ceil((first + n) / 7), e = PC.e;
  const mv = PC.mv, ts = (mv && mv.d ? [...TK().filter((t) => t.id !== mv.d.id), ...(mv.d.s ? [mv.d] : [])] : TK()).filter((t) => t.s && byId(t.gid) && t.s <= addDays(st, wk * 7 - 1) && (t.e || t.s) >= st).sort((p, q) => p.s.localeCompare(q.s) || (q.e || q.s).localeCompare(p.e || p.s) || p.at - q.at);
  let h = WD.map((w, i) => `<div class="wd ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${w}</div>`).join('');
  for (let w = 0; w < wk; w++) {
    const s0 = addDays(st, w * 7), e0 = addDays(s0, 6), lanes = []; let b = '';
    ts.filter((t) => t.s <= e0 && (t.e || t.s) >= s0).forEach((t) => {
      const c1 = Math.max(0, dayDiff(s0, t.s)), c2 = Math.min(6, dayDiff(s0, t.e || t.s)); let l = lanes.findIndex((x) => x < c1); if (l < 0) { l = lanes.length; lanes.push(-1); } lanes[l] = c2;
      b += `<button class="mb1 ${t.done ? 'dn' : overdue(t) ? 'od' : ''} ${e && e.id === t.id ? 'on' : ''} ${mv && mv.d && mv.d.id === t.id ? 'mv' : ''} ${t.s < s0 ? 'cl' : ''} ${(t.e || t.s) > e0 ? 'cr' : ''}" style="grid-row:${l + 2};grid-column:${c1 + 1}/${c2 + 2};--tc:${tcOf(t.gid)}" data-cal="edit|${t.id}" title="${esc(t.t)} · ${span(t)}">${t.s < s0 ? '' : '<i class="l"></i>'}${t.done ? '✓ ' : ''}${esc(t.t)}${(t.e || t.s) > e0 ? '' : '<i class="r"></i>'}</button>`;
    });
    const cells = Array.from({ length: 7 }, (_, i) => { const k = addDays(s0, i), inM = k.slice(0, 7) === a.slice(0, 7); return `<div class="mcd ${inM ? '' : 'out'} ${k === TODAY ? 'td' : ''} ${e && e.s && k >= e.s && k <= (e.e || e.s) ? 'pk' : ''}" data-cd="${k}" style="grid-column:${i + 1}"><b class="${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${+k.slice(8)}</b></div>`; }).join('');
    h += `<div class="mwk" style="grid-template-rows:26px repeat(${Math.max(lanes.length, 2)},22px) 4px">${cells}${b}</div>`;
  }
  return h;
}
// 1년 탭: 연력. 칸 색은 그날 할 일을 얼마나 했는지
function yearCal(y) {
  let h = ''; const nowK = mKey(T.y, T.m);
  for (let mo = 1; mo <= 12; mo++) {
    const k = mKey(y, mo), gs = goalsAt('M', k).filter((c) => !c.cry), n = lastDay(y, mo), seen = new Set();
    let g = WD.map((w) => `<span>${w}</span>`).join('') + '<span></span>'.repeat(wdOf(ds(y, mo, 1)));
    for (let d = 1; d <= n; d++) {
      const key = ds(y, mo, d), ts = tasksOn(key), N = ts.length, D = ts.filter((t) => t.done).length, pc = N ? D / N * 100 : 0; ts.forEach((t) => seen.add(t.id));
      g += `<button class="${!N ? '' : pc >= 100 ? 'p3' : key > TODAY ? 'pf' : pc >= 50 ? 'p2' : pc > 0 ? 'p1' : key === TODAY ? 'pf' : 'p0'} ${key === TODAY ? 'td' : ''}" data-l="M" data-k="${k}" title="${md(key)}${N ? ' · ' + esc(ts.map((t) => (t.done ? '✓ ' : '') + t.t).join(', ')) : ''}"><b>${d}</b></button>`;
    }
    h += `<div class="mm ${k === nowK ? 'nw' : ''}"><h4><button data-l="M" data-k="${k}">${mo}월</button><span>${gs.length && k <= nowK ? avg(gs) + '%' : seen.size ? seen.size + '개' : ''}</span></h4><div class="yg">${g}</div></div>`;
  }
  return `<div class="yr y6">${h}</div><div class="ylg"><span><i style="background:#c9dcf7"></i>할 일 있는 날</span><span><i style="background:#1f9d55"></i>다 했어요</span><span><i style="background:#f6d58e"></i>조금</span><span><i style="background:#f3c3c3"></i>못 했어요</span></div>`;
}

const calTop = (f) => setTimeout(() => { const el = document.getElementById('mcal'); if (el && el.getBoundingClientRect().top < 110) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); if (f) { const i = document.querySelector('#pce ' + f); if (i) i.focus({ preventScroll: true }); } }, 60);
const toM = (k) => { if (VIEW !== 'goals' || S.lv !== 'M' || keyOf('M') !== k) { VIEW = 'goals'; keepSched(); go('M', k); } };
function pickGoal(id) { const e = PC.e, g = byId(id); e.gid = id; if (isQ(g)) e.q = leftQ(g) || ''; }
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-cal]'); if (!b) return; const [op, id] = b.dataset.cal.split('|'), e = PC.e;
  if (op === 'new') { const g = byId(id); if (!g) return; if (g.lv === 'M') toM(g.p); const [a, z] = bounds('M', keyOf('M')), last = pcs(g).map((t) => t.e || t.s).sort().pop(); let s = last && last < z ? addDays(last, 1) : TODAY > a && TODAY <= z ? TODAY : a; if (s < a) s = a; PC.e = { s, e: g.lv === 'M' && !g.ma ? z : s, w: 0 }; pickGoal(id); open = null; render(); return calTop(); }
  if (op === 'edit') { const t = TK().find((x) => x.id === id); if (!t) return; const g = byId(t.gid); toM(g && g.lv === 'M' ? g.p : t.s.slice(0, 7)); PC.e = { id, gid: t.gid, s: t.s, e: t.e || t.s, q: t.q, qt: t.qt, w: 0 }; if (t.am && g) { const v = maVal({ par: g.id, p: t.rp }); PC.e.am = v != null ? fmtV(g, v) : ''; } open = null; render(); return calTop(t.am && !t.done ? '[data-calf=am]' : ''); }
  if (!e) return; const t = e.id && TK().find((x) => x.id === e.id);
  if (op === 'close') { PC.e = null; return render(); }
  if (op === 'done' && t) { const to = !t.done; if (to && t.am) amSave(t, e); t.done = to; t.doneAt = t.done ? Date.now() : undefined; t.dd = t.done ? clampD(TODAY, t) : undefined; pcTog(t); PC.e = null; save(); render(); return t.done && toast('✓ ' + t.t); }
  if (op === 'del' && t) { calOff(t); PC.e = null; save(); return render(); }
  if (op === 'save') {
    if (!e.s) return toast('날짜를 골라 주세요'); const end = e.e && e.e > e.s ? e.e : e.s;
    if (!t) {
      let g = byId(e.gid);
      if (e.gid === '+') { if (!(e.nt || '').trim()) return toast('할 일 이름을 적어 주세요'); const at = Date.now(); g = { id: uid(), lv: 'M', p: e.s.slice(0, 7), t: e.nt.trim(), pct: 0, at, o: at, ms: 'free' }; DATA.goals.push(g); }
      if (!g) return toast('무엇을 할지 골라 주세요');
      const n = { id: uid() + 'p', gid: g.id, pc: 1, ...(g.lv === 'Y' ? { k: 'per' } : {}), t: g.t, s: e.s, e: end, done: false, at: Date.now() }, q = pNum(e.q); if (isQ(g)) { if (q) n.q = q; } else if ((e.qt || '').trim()) n.qt = e.qt.trim(); pcName(g, n); TK().push(n); toast('📅 ' + n.t + ' · ' + span(n));
    } else {
      const g = byId(t.gid), q = pNum(e.q); if (t.am) amSave(t, e); if (t.pc && isQ(g)) { if (t.done) { t.done = false; pcTog(t); t.q = q || undefined; t.done = true; pcTog(t); } else t.q = q || undefined; } else if (t.pc) t.qt = (e.qt || '').trim() || undefined;
      t.s = e.s; t.e = end; if (t.dd) t.dd = clampD(t.dd, t); if (t.pc) pcName(g, t);
    }
    PC.e = null; save(); return render();
  }
});
document.addEventListener('input', (ev) => { const f = ev.target.dataset && ev.target.dataset.calf; if (PC.e && (f === 'q' || f === 'qt' || f === 'nt' || f === 'am')) PC.e[f] = ev.target.value; });
document.addEventListener('change', (ev) => {
  const f = ev.target.dataset && ev.target.dataset.calf, e = PC.e, v = ev.target.value; if (!f || !e) return;
  if (f === 'gid') { if (v === '+') e.gid = v; else pickGoal(v); render(); return calTop(v === '+' ? '[data-calf=nt]' : isQ(byId(v)) ? '[data-calf=q]' : '[data-calf=qt]'); }
  if (f === 's' && v) { e.s = v; if (!e.e || e.e < v) e.e = v; e.w = 0; render(); }
  if (f === 'e' && v) { e.e = v; if (v < e.s) e.s = v; e.w = 0; render(); }
});
document.addEventListener('keydown', (ev) => { if (ev.target.dataset && ev.target.dataset.calf && ev.key === 'Enter' && !ev.isComposing) { const b = document.querySelector('[data-cal=save]'); if (b) b.click(); } });
// 달력에서 고르기: 마우스는 쭉 끌기, 손가락은 시작하는 날·끝나는 날 두 번 누르기
const cdAt = (ev) => { const el = document.elementsFromPoint(ev.clientX, ev.clientY).find((x) => x.dataset && x.dataset.cd); return el && el.dataset.cd; };
document.addEventListener('pointerdown', (ev) => { const c = ev.target.closest && ev.target.closest('[data-cd]'); if (!c || ev.button) return; PC.drag = { a: c.dataset.cd, b: c.dataset.cd, mouse: ev.pointerType === 'mouse' }; if (PC.drag.mouse) ev.preventDefault(); });
document.addEventListener('pointermove', (ev) => { const d = PC.drag; if (!d || !d.mouse) return; const k = cdAt(ev); if (!k || k === d.b) return; d.b = k; const [s, e] = d.a < k ? [d.a, k] : [k, d.a]; document.querySelectorAll('[data-cd]').forEach((x) => x.classList.toggle('pk', x.dataset.cd >= s && x.dataset.cd <= e)); });
document.addEventListener('pointercancel', () => { PC.drag = null; });
document.addEventListener('pointerup', (ev) => {
  const d = PC.drag; PC.drag = null; if (!d) return; const k = cdAt(ev); if (!k || (!d.mouse && k !== d.a)) return; if (d.mouse) d.b = k;
  const e = PC.e || (PC.e = { gid: '' });
  if (d.a !== d.b) { [e.s, e.e] = d.a < d.b ? [d.a, d.b] : [d.b, d.a]; e.w = 0; }
  else if (e.w && k >= e.s) { e.e = k; e.w = 0; } else { e.s = e.e = k; e.w = 1; }
  render();
});

// ── 끌기: 계획을 달력에 올리기(new) · 막대 옮기기(move) · 양 끝으로 늘리고 줄이기(l, r) · 계획 칸으로 끌어와 빼기 ──
(() => {
  let p = null, eat = 0, raf = 0;
  const grid = () => { const el = document.getElementById('mcal'); if (el) el.innerHTML = calGrid(); };
  const days = () => { const l = [...document.querySelectorAll('#mcal [data-cd]')].map((x) => x.dataset.cd); return [l[0], l[l.length - 1]]; };
  const navB = () => { const r = document.querySelector('.lv').getBoundingClientRect(); return r.top < 30 ? Math.max(0, r.bottom) : 0; };
  const overOut = () => { const r = document.getElementById('mcn').getBoundingClientRect(); return p.cx >= r.left - 4 && p.cx <= r.right + 4 && p.cy >= r.top - 4 && p.cy <= r.bottom + 4; };
  const block = (e) => { if (p && p.on) e.preventDefault(); };
  function begin() {
    p.on = true; clearTimeout(p.tm); const cl = document.documentElement.classList; cl.add('cdg'); if (p.m === 'l' || p.m === 'r') cl.add('rs');
    if (p.m === 'new') { p.gh = document.createElement('div'); p.gh.className = 'mgh'; p.gh.style.setProperty('--tc', tcOf(p.d.gid)); p.gh.textContent = p.d.t; document.body.appendChild(p.gh); }
    if (p.touch && navigator.vibrate) navigator.vibrate(12);
    PC.mv = { d: p.d }; raf = requestAnimationFrame(auto);
  }
  // 화면 끝에 가까이 가면 저절로 굴러가요
  function auto() { if (!p || !p.on) return; const nb = navB(), top = nb + 40, v = p.cy < top ? -Math.min(16, (top - p.cy) / 4) : p.cy > innerHeight - 50 ? (p.cy - innerHeight + 50) / 4 : 0; if (v) { const y = scrollY; scrollBy(0, v); if (scrollY !== y) step(); } raf = requestAnimationFrame(auto); }
  function step() {
    const k = p.cy > navB() ? cdAt({ clientX: p.cx, clientY: p.cy }) : null, d = p.d, o = p.o; let s = d.s, e = d.e;
    if (p.gh) { p.gh.style.left = Math.min(p.cx + 12, innerWidth - 120) + 'px'; p.gh.style.top = p.cy + 10 + 'px'; p.gh.style.opacity = k ? .35 : 1; }
    if (p.Y) { const x = !k && document.elementFromPoint(p.cx, p.cy), b = x && x.closest('[data-kg]'), v = b && b.dataset.kg !== kgOf(p.Y) ? b : null; if (v !== p.kb) { if (p.kb) p.kb.classList.remove('to'); if (v) v.classList.add('to'); p.kb = v; } }
    if (p.m === 'new') { s = k || undefined; e = k ? addDays(k, p.len || 0) : undefined; }
    else {
      const el = document.getElementById('mcn'), out = p.m === 'move' && !k && overOut(); if (el) el.classList.toggle('out', out); p.out = out;
      if (k) { if (p.m === 'move') { const n = dayDiff(p.k0, k); s = addDays(o.s, n); e = addDays(o.e, n); } else if (p.m === 'l') { s = k > o.e ? o.e : k; e = o.e; } else { e = k < o.s ? o.s : k; s = o.s; } }
    }
    if (s !== d.s || e !== d.e) { d.s = s; d.e = e; grid(); }
  }
  function drop(ok) {
    const q = p; p = null; if (!q) return; clearTimeout(q.tm); cancelAnimationFrame(raf); if (!q.on) return;
    eat = Date.now() + 150; document.documentElement.classList.remove('cdg', 'rs'); if (q.gh) q.gh.remove(); PC.mv = null;
    const d = q.d, t = TK().find((x) => x.id === d.id);
    if (ok && q.out && t) { calOff(t); if (PC.e && PC.e.id === t.id) PC.e = null; save(); toast('달력에서 뺐어요: ' + t.t); }
    else if (ok && q.kb && !d.s) { q.Y.kg = q.kb.dataset.kg; save(); toast(`「${KG.find((x) => x[0] === q.Y.kg)[1]}」로 옮겼어요`); }
    else if (ok && d.s && (!q.o || d.s !== q.o.s || d.e !== q.o.e)) {
      if (q.m === 'new' && !t) TK().push(d); else { t.s = d.s; t.e = d.e; if (t.dd) t.dd = clampD(t.dd, t); }
      if (PC.e && PC.e.id === d.id) { PC.e.s = d.s; PC.e.e = d.e; } save(); toast('📅 ' + d.t + ' · ' + span(d));
    }
    render();
  }
  document.addEventListener('pointerdown', (ev) => {
    if (p || ev.button || !ev.target.closest) return; const b = ev.target.closest('.mb1[data-cal],[data-src]'); if (!b) return;
    const touch = ev.pointerType !== 'mouse', n = { touch, id: ev.pointerId, x: ev.clientX, y: ev.clientY, cx: ev.clientX, cy: ev.clientY };
    if (b.dataset.src) {
      const [k, id] = b.dataset.src.split('|'); n.m = 'new';
      if (k === 't') { const t = TK().find((x) => x.id === id); if (!t) return; n.d = { ...t }; n.len = t.s ? dayDiff(t.s, t.e || t.s) : 0; }
      else { const g = byId(id); if (!g) return; n.Y = (g.lv === 'M' && byId(g.par)) || g; n.d = { id: uid() + 'p', gid: id, pc: 1, ...(g.lv === 'Y' ? { k: 'per' } : {}), t: g.t, done: false, at: Date.now() }; const q = leftQ(g); if (q) n.d.q = q; pcName(g, n.d); }
    } else {
      const t = TK().find((x) => x.id === b.dataset.cal.split('|')[1]); if (!t) return; n.d = { ...t, e: t.e || t.s }; n.o = { s: t.s, e: t.e || t.s }; n.k0 = cdAt(ev) || t.s;
      const r = b.getBoundingClientRect(), z = Math.min(touch ? 16 : 11, r.width / 3); n.m = !b.classList.contains('cr') && ev.clientX > r.right - z ? 'r' : !b.classList.contains('cl') && ev.clientX < r.left + z ? 'l' : 'move';
    }
    p = n; if (touch) { b.addEventListener('touchmove', block, { passive: false }); p.tm = setTimeout(() => { if (p === n) begin(); }, 260); } else ev.preventDefault();
  });
  document.addEventListener('pointermove', (ev) => {
    if (!p || ev.pointerId !== p.id) return; p.cx = ev.clientX; p.cy = ev.clientY;
    if (!p.on) { if (Math.hypot(p.cx - p.x, p.cy - p.y) < (p.touch ? 9 : 4)) return; if (p.touch) { clearTimeout(p.tm); p = null; return; } begin(); }
    step();
  });
  document.addEventListener('pointerup', (ev) => { if (p && ev.pointerId === p.id) drop(true); });
  document.addEventListener('pointercancel', (ev) => { if (p && ev.pointerId === p.id) drop(false); });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && p && p.on) drop(false); });
  document.addEventListener('contextmenu', (ev) => { if (p && p.touch) ev.preventDefault(); });
  document.addEventListener('click', (ev) => { if (Date.now() < eat) { eat = 0; ev.stopPropagation(); ev.preventDefault(); } }, true);
})();
