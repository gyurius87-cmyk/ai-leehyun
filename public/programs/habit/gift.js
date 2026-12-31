/* 책 선물 축하 이미지: 관리 화면에서 우수자를 고르면 바로 그려요 (브라우저 안에서만, 저장소·AI 안 씀) */
(function () {
  if (!MANAGE) return;
  const css = document.createElement("style");
  css.textContent = `
.gift { position: fixed; inset: 0; background: rgba(0,0,0,.5); z-index: 20; overflow: auto; padding: 16px; display: grid; place-items: start center; }
.gift .card { background: var(--panel); border-radius: 16px; width: min(940px, 100%); display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 400px); gap: 20px; padding: 20px; }
.gift h2 { font-size: 20px; margin: 0; } .gift .l { display: grid; gap: 16px; align-content: start; min-width: 0; }
.gift .lb { font-weight: 700; margin-bottom: 6px; } .gift .lb small { font-weight: 400; color: var(--muted); }
.gift .ps { display: grid; gap: 6px; }
.gift .ps button { display: grid; grid-template-columns: 22px 24px minmax(0,1fr) auto; gap: 8px; align-items: center; text-align: left; width: 100%; }
.gift .ps button.on { border-color: var(--acc); box-shadow: inset 0 0 0 1px var(--acc); font-weight: 700; }
.gift .ps .ck { width: 20px; height: 20px; border-radius: 6px; border: 1px solid var(--line); display: grid; place-items: center; font-size: 13px; } .gift .ps .on .ck { background: var(--acc); color: var(--accInk); border-color: var(--acc); }
.gift .ps .p { font-family: var(--mono); font-weight: 400; color: var(--muted); }
.gift textarea { width: 100%; font: inherit; color: inherit; background: var(--bg); border: 1px solid var(--line); border-radius: 8px; padding: 8px 10px; resize: vertical; }
.gift .out { display: grid; gap: 16px; align-content: start; } .gift canvas { width: 100%; height: auto; display: block; border-radius: 12px; border: 1px solid var(--line); }
.gift .out .row { margin-top: 8px; } .gift .out .row button { flex: 1; }
@media (max-width: 760px) { .gift .card { grid-template-columns: 1fr; padding: 16px; } }`;
  document.head.append(css);
  const font = document.createElement("link"); font.rel = "stylesheet"; font.href = "https://fonts.googleapis.com/css2?family=Jua&display=swap";
  const ready = new Promise((r) => { font.onload = r; font.onerror = r; }); document.head.append(font);

  const MSG = "축하 선물로 책 한 권 드려요!\n어떤 책을 받고 싶으세요?";
  const PAL = { sun: ["노랑", "#ffd84d", "#ffcb1f", "#3b2a14", "#e5484d"], sky: ["하늘", "#a9dcff", "#8fcffb", "#12304a", "#e5484d"], pink: ["분홍", "#ffc4d3", "#ffb0c4", "#4a1428", "#c2255c"] };
  const TRUMPET = ["............YY", "...........YYY", ".K........YYYO", "KYYYYYYYYYYYYO", "KYYYYYYYYYYYYO", ".K.Y.Y.Y..YYYO", "...YYYYY...YYO", "....OOO.....YO"];
  const CROWN = ["Y...YY...Y", "YY.YYYY.YY", "YYYYRRYYYY", "YYYYYYYYYY", "OOOOOOOOOO"];
  const BOOK = [".RRRRRRRRR..", "RRRRRRRRRRR.", "RRWWWWWWWRR.", "RRRRRRRRRRR.", "RRRYYYYYRRR.", "RRRRRRRRRRR.", "RRRRRRRRRRR.", "RWWWWWWWWWW.", ".RRRRRRRRRR."];
  const P2 = { Y: "#f8b500", O: "#d98200", K: "#7a4a00", R: "#e5484d", W: "#fff" };
  let st = null;

  const px = (g, rows, pal, x, y, u) => rows.forEach((r, j) => [...r].forEach((c, i) => { if (pal[c]) { g.fillStyle = pal[c]; g.fillRect(Math.round(x + i * u), Math.round(y + j * u), Math.ceil(u), Math.ceil(u)); } }));
  const who = (g, m, x, y, u) => { const h = hashN(m.id || m.name); px(g, SPR[sexOf(m)], { H: HAIR[h % HAIR.length], S: SKIN[(h >>> 3) % SKIN.length], E: "#222", M: "#c4554d", B: "#f59ab0", R: "#e5484d", C: SHIRT[(h >>> 5) % SHIRT.length], P: "#3b4a6b", D: SHIRT[(h >>> 8) % SHIRT.length], K: "#333" }, x, y, u); };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  function fit(g, t, max, size, min = 26) { do { g.font = `${size}px Jua, "IBM Plex Sans KR", sans-serif`; } while (g.measureText(t).width > max && --size > min); return size; }

  function draw(cv, people) {
    const W = 1080, H = 1350, g = cv.getContext("2d"), [, a, b, ink, red] = PAL[st.bg]; cv.width = W; cv.height = H;
    // 햇살
    g.fillStyle = a; g.fillRect(0, 0, W, H); g.fillStyle = b;
    for (let i = 0; i < 24; i += 2) { const t = (i / 24) * Math.PI * 2, z = ((i + 1) / 24) * Math.PI * 2; g.beginPath(); g.moveTo(W / 2, 600); g.lineTo(W / 2 + Math.cos(t) * 1500, 600 + Math.sin(t) * 1500); g.lineTo(W / 2 + Math.cos(z) * 1500, 600 + Math.sin(z) * 1500); g.fill(); }
    // 색종이 (볼 때마다 같은 자리)
    let s = 11; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, C = ["#e5484d", "#3a7bd5", "#2fa36b", "#ffffff", "#8e5bd8", "#f08a1c"];
    for (let i = 0; i < 130; i++) { const x = R() * W, y = Math.pow(R(), 1.3) * 960, k = 10 + R() * 14, q = R() * 6; g.save(); g.translate(x, y); g.rotate(q); g.fillStyle = C[i % C.length]; if (i % 4) g.fillRect(-k / 2, -k / 4, k, k / 2); else { g.beginPath(); g.arc(0, 0, k / 3, 0, 7); g.fill(); } g.restore(); }
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    // 달 이름표
    const top = `${+S.month.slice(5)}월 ${/습관/.test(S.meta.title) ? S.meta.title : "습관 챌린지"}`, ts = fit(g, top, 700, 44), tw = g.measureText(top).width + 72;
    g.fillStyle = ink; rr(g, W / 2 - tw / 2, 62, tw, 78, 39); g.fill(); g.fillStyle = "#fff"; g.fillText(top, W / 2, 103);
    // 빵빠레 나팔
    const tc = document.createElement("canvas"); tc.width = 14 * 14; tc.height = 8 * 14; px(tc.getContext("2d"), TRUMPET, P2, 0, 0, 14);
    [1, -1].forEach((d) => { g.save(); g.translate(W / 2 - d * 440, 405); g.scale(d, 1); g.rotate(-1.95); g.imageSmoothingEnabled = false; g.drawImage(tc, 0, -56);
      g.restore(); [[-505, 150], [-470, 118], [-420, 132]].forEach(([x, y], i) => { g.fillStyle = [red, "#fff", ink][i]; rr(g, W / 2 + d * x - 7, y, 14, 34, 7); g.fill(); }); });
    const big = "축하합니다!"; g.font = `150px Jua, sans-serif`; g.lineWidth = 30; g.strokeStyle = "#fff"; g.strokeText(big, W / 2, 250); g.fillStyle = red; g.fillText(big, W / 2, 250);
    const sub = "꾸준함으로 뽑힌 이달의 우수 챌린저"; fit(g, sub, 700, 46); g.lineWidth = 14; g.strokeText(sub, W / 2, 374); g.fillStyle = ink; g.fillText(sub, W / 2, 374);
    // 우수자
    const n = people.length, cols = n <= 3 ? n : Math.ceil(n / 2), rows = Math.ceil(n / cols), gap = 28, ch = rows > 1 ? 252 : 520, cw = Math.min(n === 1 ? 560 : 440, (W - 120 - gap * (cols - 1)) / cols);
    people.forEach((p, i) => {
      const r = Math.floor(i / cols), inRow = r === rows - 1 ? n - cols * r : cols, tot = inRow * cw + gap * (inRow - 1), x = W / 2 - tot / 2 + (i % cols) * (cw + gap), y = 440 + r * (ch + 20), cx = x + cw / 2;
      g.fillStyle = "rgba(0,0,0,.14)"; rr(g, x + 8, y + 10, cw, ch, 36); g.fill(); g.fillStyle = "#fff"; rr(g, x, y, cw, ch, 36); g.fill();
      const u = rows > 1 ? 7 : 17, av = u * 14, ay = y + (rows > 1 ? 44 : 100), c = u * .8;
      px(g, CROWN, P2, cx - 5 * c, ay - 4.4 * c, c); who(g, p.m, cx - 5 * u, ay, u);
      g.fillStyle = ink; const ny = ay + av + (rows > 1 ? 34 : 62); fit(g, p.m.name + " 님", cw - 40, rows > 1 ? 44 : 72); g.fillText(p.m.name + " 님", cx, ny);
      if (st.pct) { g.fillStyle = red; fit(g, `달성률 ${p.pct}%`, cw - 40, rows > 1 ? 28 : 42); g.fillText(`달성률 ${p.pct}%`, cx, ny + (rows > 1 ? 36 : 66)); }
    });
    // 책 선물 묻는 칸
    g.fillStyle = ink; rr(g, 60, 1000, W - 120, 290, 36); g.fill();
    px(g, BOOK, { ...P2, R: red }, 104, 1056, 16);
    const L = st.msg.split("\n").map((t) => t.trim()).filter(Boolean).slice(0, 4), max = W - 60 - 330 - 50, sz = Math.min(...L.map((t) => fit(g, t, max, L.length > 2 ? 46 : 58))), lh = sz * 1.42;
    g.textAlign = "left"; g.font = `${sz}px Jua, "IBM Plex Sans KR", sans-serif`;
    L.forEach((t, i) => { g.fillStyle = i === L.length - 1 && L.length > 1 ? "#ffd84d" : "#fff"; g.fillText(t, 330, 1112 + (i - (L.length - 1) / 2) * lh); });
    g.fillStyle = "#fff"; g.globalAlpha = .85; g.font = `34px Jua, sans-serif`; g.fillText("책 제목을 답장으로 보내 주세요", 330, 1235); g.globalAlpha = 1;
  }

  const picked = () => st.list.filter((p) => st.on.has(p.m.id));
  async function paint() {
    const P = picked(), out = st.el.querySelector(".out");
    st.el.querySelector("[data-cnt]").textContent = `${P.length}명 골랐어요 · 4명당 1명이면 ${st.n}명`;
    if (!P.length) { out.innerHTML = '<div class="note">왼쪽에서 사람을 고르면 이미지가 나와요.</div>'; return; }
    const sets = st.each ? P.map((p) => [p]) : [P], id = ++st.run;
    await Promise.race([ready.then(() => document.fonts.load("60px Jua", `${P.map((p) => p.m.name).join("")}${st.msg}${S.meta.title}축하합니다!꾸준함으로 뽑힌 이달의 우수 챌린저월습관님달성률%0123456789책제목을답장으로보내주세요`)), new Promise((r) => setTimeout(r, 4000))]).catch(() => {});
    if (id !== st.run) return;
    if (out.querySelectorAll("canvas").length !== sets.length) out.innerHTML = sets.map((_, i) => `<div><canvas></canvas><div class="row"><button class="main" data-gc="${i}">이미지 복사</button><button data-gs="${i}">저장</button></div></div>`).join("");
    out.querySelectorAll("canvas").forEach((c, i) => { c.setAttribute("role", "img"); c.setAttribute("aria-label", sets[i].map((p) => p.m.name).join(", ") + " 책 선물 축하 이미지"); c.dataset.n = sets[i].map((p) => p.m.name).join("-"); draw(c, sets[i]); });
  }
  function ui() {
    const b = (on, k, v, t) => `<button data-g${k}="${v}" class="${on ? "main" : ""}" aria-pressed="${on}">${t}</button>`;
    st.el.querySelector("[data-ps]").innerHTML = st.list.map((p, i) => `<button data-gp="${esc(p.m.id)}" class="${st.on.has(p.m.id) ? "on" : ""}" aria-pressed="${st.on.has(p.m.id)}"><span class="ck">${st.on.has(p.m.id) ? "✓" : ""}</span>${avatar(p.m)}<span>${esc(p.m.name)}</span><span class="p">${i + 1}위 · ${p.pct}%</span></button>`).join("");
    st.el.querySelector("[data-op]").innerHTML = b(!st.each, "e", "", "한 장에 같이") + b(st.each, "e", "1", "사람마다 한 장") + b(st.pct, "r", "1", "달성률 " + (st.pct ? "보임" : "숨김"));
    st.el.querySelector("[data-bg]").innerHTML = Object.keys(PAL).map((k) => b(st.bg === k, "b", k, PAL[k][0])).join("");
    paint();
  }
  function open() {
    const list = monthStat(S.month, S.members, S.checks).map((p) => ({ ...p, pct: pctOf(p.dn, p.g) })).sort((a, b) => b.pct - a.pct || b.dn - a.dn), n = Math.max(1, Math.floor(list.length / 4));
    st?.el.remove();
    st = { list, n, run: 0, on: new Set(list.slice(0, n).map((p) => p.m.id)), each: false, pct: true, bg: PAL[ls.get("habit-gift-bg")] ? ls.get("habit-gift-bg") : "sun", msg: ls.get("habit-gift-msg") || MSG, el: document.createElement("div") };
    st.el.className = "gift";
    st.el.innerHTML = `<div class="card" role="dialog" aria-label="책 선물 이미지"><div class="l"><div class="row" style="justify-content:space-between"><h2>🎺 ${+S.month.slice(5)}월 책 선물 이미지</h2><button data-gx="1">닫기</button></div>
      <div><div class="lb">우수자 고르기 <small data-cnt></small></div><div class="ps" data-ps></div></div>
      <div><div class="lb">이미지에 넣을 말</div><textarea rows="2" maxlength="120">${esc(st.msg)}</textarea></div>
      <div><div class="lb">모양</div><div class="row" data-op></div><div class="row" data-bg style="margin-top:8px"></div></div></div><div class="out"></div></div>`;
    document.body.append(st.el);
    st.el.querySelector("textarea").oninput = (e) => { st.msg = e.target.value.trim() ? e.target.value : MSG; ls.set("habit-gift-msg", st.msg); paint(); };
    st.el.onclick = async (e) => {
      if (e.target === st.el || e.target.closest("[data-gx]")) { st.el.remove(); return; }
      const t = e.target.closest("button"); if (!t) return; const d = t.dataset;
      if (d.gp) { st.on.has(d.gp) ? st.on.delete(d.gp) : st.on.add(d.gp); ui(); }
      else if ("ge" in d) { st.each = !!d.ge; ui(); }
      else if (d.gr) { st.pct = !st.pct; ui(); }
      else if (d.gb) { st.bg = d.gb; ls.set("habit-gift-bg", d.gb); ui(); }
      else if (d.gc || d.gs) {
        const c = st.el.querySelectorAll("canvas")[+(d.gc || d.gs)], blob = new Promise((r) => c.toBlob(r, "image/png"));
        if (d.gc) { try { await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]); toast("복사했어요. 카톡에 Ctrl+V로 붙여 넣으세요"); } catch { toast("복사가 안 되는 브라우저예요. 저장을 눌러 주세요"); } return; }
        const a = document.createElement("a"), u = URL.createObjectURL(await blob); a.href = u; a.download = `${S.month}-책선물-${c.dataset.n}.png`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); toast("저장했어요");
      }
    };
    ui();
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && st?.el.isConnected) st.el.remove(); });
  document.addEventListener("click", (e) => { if (e.target.id === "giftB") S.members.some((m) => m.habits.length) ? open() : toast("이 달에 사람이 없어요"); });
})();
