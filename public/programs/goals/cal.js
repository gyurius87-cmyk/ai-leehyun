// 월 탭 맨 위 한 달 달력 + 1년 탭 맨 위 연력.
// 기간: 달 목표에 붙은 할 일 {gid, pc:1, t, s, e, q(나눠서 채우기의 분량) 또는 qt(글로 적은 분량), done}
const PC = { e: null, drag: null };
// 색은 1년 목표마다 달라요
const tcOf = (id) => { const g = byId(id), r = g && g.lv === 'M' && byId(g.par) || g; if (!r) return PAL[0]; const l = goalsAt(r.lv, r.p), i = l.indexOf(r); return PAL[(i < 0 ? 0 : i) % PAL.length]; };
const isQ = (g) => !!(g && g.cnt && g.ms === 'sum');
const pcs = (g) => tasksOf(g.id).filter((t) => t.s && t.k !== 'amt');
const qOf = (g, t) => isQ(g) ? (t.q != null ? nf(t.q) + g.cnt.u : '') : t.qt || '';
const pcName = (g, t) => { const q = qOf(g, t); t.t = g.t + (q ? ' ' + q : ''); };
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
  const e = PC.e; if (!e) return ''; const t = e.id && TK().find((x) => x.id === e.id), g = byId(e.gid), k = keyOf('M');
  const ms = goalsAt('M', k).filter((c) => !c.ma && !c.cry), ys = todoY(S.y), when = `<input type="date" data-calf="s" value="${e.s || ''}"><span>~</span><input type="date" data-calf="e" value="${e.e || ''}">`;
  const who = t ? `<b class="nm">${esc(t.pc && g ? g.t : t.t)}</b>` : `<select data-calf="gid"><option value="">무엇을 할까요?</option>${ms.length ? `<optgroup label="${S.m}월 계획">${ms.map((c) => `<option value="${c.id}" ${c.id === e.gid ? 'selected' : ''}>${esc(c.t)}${c.cnt ? ` (${nf(c.cnt.n)}${esc(c.cnt.u)})` : ''}</option>`).join('')}</optgroup>` : ''}<option value="+" ${e.gid === '+' ? 'selected' : ''}>＋ 새로 적기</option>${ys.length ? `<optgroup label="아직 월별로 안 나눈 1년 목표 (고르면 나누러 가요)">${ys.map((c) => `<option value="y:${c.id}">${esc(c.t)}</option>`).join('')}</optgroup>` : ''}</select>${e.gid === '+' ? `<input class="nw" data-calf="nt" value="${esc(e.nt || '')}" placeholder="할 일 이름">` : ''}`;
  const amt = t && !t.pc ? '' : isQ(g) ? `<input class="num" data-calf="q" inputmode="decimal" value="${e.q ?? ''}"><span>${esc(g.cnt.u)}</span>` : `<input class="am" data-calf="qt" value="${esc(e.qt || '')}" placeholder="얼마나 (예: 3번, 10km)">`;
  return `<div class="msw pce" id="pce"><div class="mt">${who}</div><div class="mt">${when}${amt}</div><div class="mgo"><button class="go" data-cal="save">${t ? '고치기' : '넣기'}</button>${t ? `<button data-cal="done">${t.done ? '↶ 안 했어요' : '✓ 했어요'}</button><button data-cal="del">지우기</button>` : ''}<button data-cal="close">닫기</button><small>${e.w ? '끝나는 날을 달력에서 누르세요' : '달력에서 날짜를 눌러도 바뀌어요'}</small></div></div>`;
}
function monthCal() {
  const { y, m } = S, a = ds(y, m, 1), n = lastDay(y, m), first = wdOf(a), st = addDays(a, -first), wk = Math.ceil((first + n) / 7), e = PC.e;
  const ts = TK().filter((t) => t.s && byId(t.gid) && t.s <= addDays(st, wk * 7 - 1) && (t.e || t.s) >= st).sort((p, q) => p.s.localeCompare(q.s) || (q.e || q.s).localeCompare(p.e || p.s) || p.at - q.at);
  let h = WD.map((w, i) => `<div class="wd ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${w}</div>`).join('');
  for (let w = 0; w < wk; w++) {
    const s0 = addDays(st, w * 7), e0 = addDays(s0, 6), lanes = []; let b = '';
    ts.filter((t) => t.s <= e0 && (t.e || t.s) >= s0).forEach((t) => {
      const c1 = Math.max(0, dayDiff(s0, t.s)), c2 = Math.min(6, dayDiff(s0, t.e || t.s)); let l = lanes.findIndex((x) => x < c1); if (l < 0) { l = lanes.length; lanes.push(-1); } lanes[l] = c2;
      b += `<button class="mb1 ${t.done ? 'dn' : overdue(t) ? 'od' : ''} ${e && e.id === t.id ? 'on' : ''} ${t.s < s0 ? 'cl' : ''} ${(t.e || t.s) > e0 ? 'cr' : ''}" style="grid-row:${l + 2};grid-column:${c1 + 1}/${c2 + 2};--tc:${tcOf(t.gid)}" ${t.k === 'amt' ? `data-tck="${t.id}"` : `data-cal="edit|${t.id}"`} title="${esc(t.t)} · ${span(t)}">${t.done ? '✓ ' : ''}${esc(t.k === 'amt' ? '💰 ' + byId(t.gid).t : t.t)}</button>`;
    });
    const cells = Array.from({ length: 7 }, (_, i) => { const k = addDays(s0, i), inM = k.slice(0, 7) === a.slice(0, 7); return `<div class="mcd ${inM ? '' : 'out'} ${k === TODAY ? 'td' : ''} ${e && e.s && k >= e.s && k <= (e.e || e.s) ? 'pk' : ''}" data-cd="${k}" style="grid-column:${i + 1}"><b class="${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${+k.slice(8)}</b></div>`; }).join('');
    h += `<div class="mwk" style="grid-template-rows:26px repeat(${Math.max(lanes.length, 2)},22px) 4px">${cells}${b}</div>`;
  }
  const no = goalsAt('M', keyOf('M')).filter((g) => !g.ma && !g.cry && !pcs(g).length && prog(g) < 100);
  return `<div class="mcal" id="mcal">${h}</div>${e ? pcEdit() : `<div class="mcn">${no.length ? `<b>기간 정할 것 ${no.length}</b>${no.map((g) => `<button data-cal="new|${g.id}" style="--tc:${tcOf(g.id)}">${esc(g.t)}${g.cnt && g.ms === 'sum' ? ' ' + nf(g.cnt.n) + esc(g.cnt.u) : ''}</button>`).join('')}` : '<small>날짜를 누르거나 쭉 끌면 그 기간에 할 일을 넣어요</small>'}</div>`}`;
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
  if (op === 'new') { const g = byId(id); if (!g) return; toM(g.p); const [a, z] = bounds('M', g.p), last = pcs(g).map((t) => t.e || t.s).sort().pop(); let s = last && last < z ? addDays(last, 1) : TODAY > a && TODAY <= z ? TODAY : a; if (s < a) s = a; PC.e = { s, e: z, w: 0 }; pickGoal(id); open = null; render(); return calTop(); }
  if (op === 'edit') { const t = TK().find((x) => x.id === id); if (!t) return; const g = byId(t.gid); toM(g && g.lv === 'M' ? g.p : t.s.slice(0, 7)); PC.e = { id, gid: t.gid, s: t.s, e: t.e || t.s, q: t.q, qt: t.qt, w: 0 }; open = null; render(); return calTop(); }
  if (!e) return; const t = e.id && TK().find((x) => x.id === e.id);
  if (op === 'close') { PC.e = null; return render(); }
  if (op === 'done' && t) { t.done = !t.done; t.doneAt = t.done ? Date.now() : undefined; t.dd = t.done ? clampD(TODAY, t) : undefined; pcTog(t); PC.e = null; save(); render(); return t.done && toast('✓ ' + t.t); }
  if (op === 'del' && t) { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = '한 번 더 누르면 지워요'; return; } const g = byId(t.gid); if (g && g.tk === t.id) delete g.tk; DATA.tasks = TK().filter((x) => x !== t); PC.e = null; save(); return render(); }
  if (op === 'save') {
    if (!e.s) return toast('날짜를 골라 주세요'); const end = e.e && e.e > e.s ? e.e : e.s;
    if (!t) {
      let g = byId(e.gid);
      if (e.gid === '+') { if (!(e.nt || '').trim()) return toast('할 일 이름을 적어 주세요'); const at = Date.now(); g = { id: uid(), lv: 'M', p: e.s.slice(0, 7), t: e.nt.trim(), pct: 0, at, o: at, ms: 'free' }; DATA.goals.push(g); }
      if (!g) return toast('무엇을 할지 골라 주세요');
      const n = { id: uid() + 'p', gid: g.id, pc: 1, t: g.t, s: e.s, e: end, done: false, at: Date.now() }, q = pNum(e.q); if (isQ(g)) { if (q) n.q = q; } else if ((e.qt || '').trim()) n.qt = e.qt.trim(); pcName(g, n); TK().push(n); toast('📅 ' + n.t + ' · ' + span(n));
    } else {
      const g = byId(t.gid), q = pNum(e.q); if (t.pc && isQ(g)) { if (t.done) { t.done = false; pcTog(t); t.q = q || undefined; t.done = true; pcTog(t); } else t.q = q || undefined; } else if (t.pc) t.qt = (e.qt || '').trim() || undefined;
      t.s = e.s; t.e = end; if (t.dd) t.dd = clampD(t.dd, t); if (t.pc) pcName(g, t);
    }
    PC.e = null; save(); return render();
  }
});
document.addEventListener('input', (ev) => { const f = ev.target.dataset && ev.target.dataset.calf; if (PC.e && (f === 'q' || f === 'qt' || f === 'nt')) PC.e[f] = ev.target.value; });
document.addEventListener('change', (ev) => {
  const f = ev.target.dataset && ev.target.dataset.calf, e = PC.e, v = ev.target.value; if (!f || !e) return;
  if (f === 'gid') { if (v.startsWith('y:')) { const g = byId(v.slice(2)); PC.e = null; go('Y', g.p); open = g.id; newSet(g); render(); return show(g.id); } if (v === '+') e.gid = v; else pickGoal(v); render(); return calTop(v === '+' ? '[data-calf=nt]' : isQ(byId(v)) ? '[data-calf=q]' : '[data-calf=qt]'); }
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
