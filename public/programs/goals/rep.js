// 1년 목표 안 「반복 일정」: 매달·몇 달마다 같은 날에 할 일을 한 번에 달력에 넣어요 (month.js·cal.js·index.html 함수를 같이 써요)
// 규칙: 1년 목표 rep [{id, t, day(1~31, 31=월말), on:[달 번호], am(그 달 금액도 같이 적기)}]
// 일정: 할 일 {k:'per', pc:1, rid, rp:'2027-01', am, s, e} → 1년 목표에 붙고 진행률에는 안 셈
const RP = { f: null };
const canAm = (g) => !!(g && g.num && g.num.tgt);
const rDate = (y, m, d) => ds(+y, m, Math.min(d, lastDay(+y, m)));
const rTs = (g, r) => tasksOf(g.id).filter((t) => t.rid === r.id).sort((a, b) => a.s.localeCompare(b.s));
const rWhen = (d) => d >= 31 ? '월말' : d === 1 ? '월초(1일)' : d + '일';
const REV = [[1, '매달'], [2, '2달마다'], [3, '3달마다'], [6, '6달마다']];
const evOn = (g, n) => Array.from({ length: 12 }, (_, i) => i + 1).filter((m) => m % n === 0 && m >= firstM(g));
const rEv = (on) => { const l = on.length, d = on[1] - on[0]; return l > 1 && on.every((m, i) => !i || m - on[i - 1] === d) ? (d === 1 ? '매달' : d + '달마다') : on.map((m) => m + '월').join('·'); };
// 규칙대로 일정 맞추기: 끝낸 것은 그대로, 달력에서 옮긴 날짜는 날을 바꿀 때만 새로
function rSync(g, r, dayChg) {
  const have = {}; rTs(g, r).forEach((t) => {
    const m = +t.rp.slice(5); if (!r.on.includes(m) && !t.done) { DATA.tasks = TK().filter((x) => x !== t); return; }
    have[m] = 1; if (t.done) return; t.t = r.t; if (r.am) t.am = 1; else delete t.am; if (dayChg) t.s = t.e = rDate(g.p, m, r.day);
  });
  let n = 0; r.on = r.on.filter((m) => { if (have[m]) return true; const s = rDate(g.p, m, r.day); if (s < TODAY) return false;
    TK().push({ id: uid() + 'r' + m, gid: g.id, k: 'per', pc: 1, rid: r.id, rp: mKey(g.p, m), t: r.t, s, e: s, done: false, at: Date.now(), ...(r.am ? { am: 1 } : {}) }); n++; return true; });
  return n;
}
function repForm(g) {
  const f = RP.f, ev = REV.find(([n]) => String(evOn(g, n)) === String(f.on)), ok = f.on.filter((m) => rDate(g.p, m, f.day) >= TODAY);
  return `<div class="msw rpf"><textarea data-rpi="t" rows="${f.rid ? 1 : 2}" placeholder="${f.rid ? '할 일' : '반복할 일 (한 줄에 하나)\n예: 그로스 발주금 적기'}">${esc(f.t)}</textarea>
    <div class="rpl"><span>얼마마다</span><div class="mk">${REV.map(([n, t]) => `<button data-rp="ev|${n}" class="${ev && ev[0] === n ? 'on' : ''}">${t}</button>`).join('')}</div></div>
    <div class="rpl"><span>어느 달</span><div class="rpm">${Array.from({ length: 12 }, (_, i) => `<button data-rp="m|${i + 1}" class="${f.on.includes(i + 1) ? 'on' : ''}">${i + 1}월</button>`).join('')}</div></div>
    <div class="rpl"><span>언제</span><div class="mk"><button data-rp="d|31" class="${f.day >= 31 ? 'on' : ''}">월말</button><button data-rp="d|1" class="${f.day === 1 ? 'on' : ''}">월초</button><button data-rp="d|15" class="${f.day === 15 ? 'on' : ''}">15일</button><label>매달 <input class="num" data-rpi="day" inputmode="numeric" value="${f.day >= 31 ? '' : f.day}" placeholder="25">일</label></div></div>
    ${canAm(g) ? `<label class="rpa"><input type="checkbox" data-rpi="am" ${f.am ? 'checked' : ''}> 달력에서 누르면 그 달 ${isPt(g) ? '점수' : '금액'}도 바로 적기</label>` : ''}
    <div class="mgo"><button class="go" data-rp="save">${f.rid ? '고치기' : ok.length ? `${ok.length}번 달력에 넣기` : '달력에 넣기'}</button><button data-rp="close">닫기</button><small>${ok.length ? ok.map((m) => md(rDate(g.p, m, f.day))).join(' · ') : '넣을 날짜가 없어요'}</small></div></div>`;
}
function repBox(g) {
  if (g.lv !== 'Y') return ''; const l = g.rep || [], f = RP.f && RP.f.id === g.id;
  return `<div class="stp">반복 일정</div>${l.map((r) => f && RP.f.rid === r.id ? repForm(g) : `<div class="msw rpr"><div><b>🔁 ${esc(r.t)}</b><small>${esc(rEv(r.on))} ${rWhen(r.day)}${r.am ? ' · 💰' : ''}</small><button data-rp="edit|${g.id}|${r.id}">고치기</button><button data-rp="del|${g.id}|${r.id}">지우기</button></div><div class="pcl">${rTs(g, r).map((t) => `<button class="${t.done ? 'dn' : overdue(t) ? 'od' : ''}" data-cal="edit|${t.id}">${t.done ? '✓ ' : ''}${span(t)}</button>`).join('')}</div></div>`).join('')}
    ${f && !RP.f.rid ? repForm(g) : `<button class="mbig" data-rp="new|${g.id}">🔁 ${l.length ? '반복 일정 더 넣기' : '매달·몇 달마다 반복해서 넣기'}</button>`}`;
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-rp]'); if (!b) return; const [op, a, c] = b.dataset.rp.split('|'), f = RP.f, g = byId(f && ['ev', 'm', 'd', 'save', 'close'].includes(op) ? f.id : a); if (!g) return;
  const r = (g.rep || []).find((x) => x.id === (c || (f && f.rid)));
  if (op === 'new') { RP.f = { id: g.id, t: '', on: evOn(g, 1), day: 31, am: canAm(g) }; render(); const n = document.querySelector('.rpf textarea'); return n && n.focus({ preventScroll: true }); }
  if (op === 'edit' && r) { RP.f = { id: g.id, rid: r.id, t: r.t, on: [...r.on], day: r.day, am: !!r.am }; return render(); }
  if (op === 'close') { RP.f = null; return render(); }
  if (op === 'ev') { f.on = evOn(g, +a); return render(); }
  if (op === 'm') { f.on = f.on.includes(+a) ? f.on.filter((m) => m !== +a) : [...f.on, +a].sort((x, y) => x - y); return render(); }
  if (op === 'd') { f.day = +a; return render(); }
  if (op === 'del' && r) {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = '지울까요?'; return; }
    DATA.tasks = TK().filter((t) => !(t.rid === r.id && !t.done)); g.rep = g.rep.filter((x) => x !== r); if (!g.rep.length) delete g.rep; if (f && f.rid === r.id) RP.f = null; save(); render(); return toast('반복 일정을 지웠어요. 끝낸 것은 남겨 뒀어요');
  }
  if (op === 'save') {
    const names = f.t.split('\n').map((x) => x.trim()).filter(Boolean); if (!names.length) return toast('반복할 일을 적어 주세요');
    if (!f.on.length) return toast('달을 하나 이상 켜 주세요');
    if (r) { const ch = r.day !== f.day; Object.assign(r, { t: names.join(' '), on: [...f.on], day: f.day, am: f.am ? 1 : 0 }); rSync(g, r, ch); RP.f = null; save(); render(); return toast('반복 일정을 고쳤어요'); }
    if (!f.on.some((m) => rDate(g.p, m, f.day) >= TODAY)) return toast('오늘 이후 날짜가 없어요');
    let n = 0; names.forEach((t, i) => { const x = { id: uid() + 'R' + i, t, on: [...f.on], day: f.day, am: f.am ? 1 : 0 }; (g.rep = g.rep || []).push(x); n += rSync(g, x); });
    RP.f = null; save(); render(); return toast(`📅 달력에 ${n}번 넣었어요`);
  }
});
document.addEventListener('input', (ev) => { const k = ev.target.dataset && ev.target.dataset.rpi; if (RP.f && k === 't') RP.f.t = ev.target.value; });
document.addEventListener('change', (ev) => { const k = ev.target.dataset && ev.target.dataset.rpi; if (!RP.f) return; if (k === 'am') RP.f.am = ev.target.checked; if (k === 'day') { const v = Math.round(pNum(ev.target.value) || 0); if (v >= 1) { RP.f.day = Math.min(31, v); render(); } } });
