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

  const MSG = "받고 싶은 책을 단톡방에 말해 주시면 선물해 드려요";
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

  const cut = (g, t, max) => { if (g.measureText(t).width <= max) return t; while (t && g.measureText(t + "…").width > max) t = t.slice(0, -1); return t + "…"; };
  const icon = (g, hb, x, y, u) => { const e = (hb.icon && ICONS[hb.icon]) || Object.values(ICONS).find(([re]) => re.test(hb.name || "")) || ICONS.star; px(g, e[1], IPAL, x, y, u); };

  function draw(cv, people) {
    const W = 1080, [, a, b, ink, red] = PAL[st.bg], n = people.length, cols = Math.min(n, 2), rows = Math.ceil(n / cols), MAXH = 5;
    const cw = n === 1 ? 800 : 476, k = n === 1 ? 1.4 : 1, gap = 28, y0 = 420, hc = Math.max(...people.map((p) => Math.min(MAXH, p.hs.length))), need = (230 + hc * 76 + 72) * k;
    const others = st.list.filter((p) => !people.some((q) => q.m.id === p.m.id)), crowd = others.length ? 246 : 0, foot = 140;
    const H = Math.max(1350, Math.ceil(y0 + rows * (need + gap) + crowd + foot)), ch = (H - y0 - crowd - foot) / rows - gap, g = (cv.width = W, cv.height = H, cv.getContext("2d"));
    // 햇살
    g.fillStyle = a; g.fillRect(0, 0, W, H); g.fillStyle = b;
    for (let i = 0; i < 24; i += 2) { const t = (i / 24) * Math.PI * 2, z = ((i + 1) / 24) * Math.PI * 2; g.beginPath(); g.moveTo(W / 2, 600); g.lineTo(W / 2 + Math.cos(t) * 3000, 600 + Math.sin(t) * 3000); g.lineTo(W / 2 + Math.cos(z) * 3000, 600 + Math.sin(z) * 3000); g.fill(); }
    // 색종이 (볼 때마다 같은 자리)
    let s = 11; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, C = ["#e5484d", "#3a7bd5", "#2fa36b", "#ffffff", "#8e5bd8", "#f08a1c"];
    for (let i = 0; i < 170; i++) { const x = R() * W, y = Math.pow(R(), 1.4) * (H - 160), z = 10 + R() * 14, q = R() * 6; g.save(); g.translate(x, y); g.rotate(q); g.fillStyle = C[i % C.length]; if (i % 4) g.fillRect(-z / 2, -z / 4, z, z / 2); else { g.beginPath(); g.arc(0, 0, z / 3, 0, 7); g.fill(); } g.restore(); }
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    const F = (z) => (g.font = `${z}px Jua, "IBM Plex Sans KR", sans-serif`);
    // 달 이름표
    const top = `${+S.month.slice(5)}월 ${/습관/.test(S.meta.title) ? S.meta.title : "습관 챌린지"}`; fit(g, top, 700, 44); const tw = g.measureText(top).width + 72;
    g.fillStyle = ink; rr(g, W / 2 - tw / 2, 52, tw, 78, 39); g.fill(); g.fillStyle = "#fff"; g.fillText(top, W / 2, 93);
    // 빵빠레 나팔
    const tc = document.createElement("canvas"); tc.width = 14 * 14; tc.height = 8 * 14; px(tc.getContext("2d"), TRUMPET, P2, 0, 0, 14);
    [1, -1].forEach((d) => { g.save(); g.translate(W / 2 - d * 440, 395); g.scale(d, 1); g.rotate(-1.95); g.imageSmoothingEnabled = false; g.drawImage(tc, 0, -56); g.restore();
      [[-505, 140], [-470, 108], [-420, 122]].forEach(([x, y], i) => { g.fillStyle = [red, "#fff", ink][i]; rr(g, W / 2 + d * x - 7, y, 14, 34, 7); g.fill(); }); });
    F(150); g.lineWidth = 30; g.strokeStyle = "#fff"; g.strokeText("축하합니다!", W / 2, 240); g.fillStyle = red; g.fillText("축하합니다!", W / 2, 240);
    const sub = "꾸준함으로 뽑힌 이달의 우수 챌린저"; fit(g, sub, 700, 46); g.lineWidth = 14; g.strokeText(sub, W / 2, 362); g.fillStyle = ink; g.fillText(sub, W / 2, 362);
    // 우수자: 캐릭터 · 달성률 · 습관마다 얼마나 했는지
    people.forEach((p, i) => {
      const r = Math.floor(i / cols), inRow = r === rows - 1 ? n - cols * r : cols, x = W / 2 - (inRow * cw + gap * (inRow - 1)) / 2 + (i % cols) * (cw + gap), y = y0 + r * (ch + gap), pad = 32 * k, hs = p.hs.slice(0, MAXH);
      g.fillStyle = "rgba(0,0,0,.14)"; rr(g, x + 8, y + 10, cw, ch, 36); g.fill(); g.fillStyle = "#fff"; rr(g, x, y, cw, ch, 36); g.fill();
      const rowH = Math.min(104 * k, (ch - 302 * k) / Math.max(1, hs.length)), body = 230 * k + hs.length * rowH, off = Math.max(0, (ch - body - 72 * k) / 2);
      const u = 11 * k, c = u * .8, ax = x + pad + 6 * k, ay = y + off + 62 * k; px(g, CROWN, P2, ax + 5 * u - 5 * c, ay - 4.4 * c, c); who(g, p.m, ax, ay, u);
      const tx = ax + 10 * u + 30 * k, tm = x + cw - pad - tx; g.textAlign = "left";
      g.fillStyle = ink; fit(g, p.m.name + " 님", tm, 54 * k); g.fillText(p.m.name + " 님", tx, ay + 24 * k);
      g.fillStyle = red; F(92 * k); g.fillText(p.pct + "%", tx, ay + 104 * k); const pw = g.measureText(p.pct + "%").width; F(28 * k); g.fillStyle = ink; if (pw + 90 * k < tm) g.fillText("달성", tx + pw + 10 * k, ay + 122 * k);
      hs.forEach((q, j) => {
        const hy = y + off + 230 * k + j * rowH, full = q.g > 0 && q.dn >= q.g, v = `${q.dn}/${q.g}`, lx = x + pad, rx = x + cw - pad;
        icon(g, q.h, lx, hy + 2 * k, 4 * k); F(30 * k); g.textAlign = "right"; g.fillStyle = full ? "#d98200" : ink; const long = (F(26 * k), g.measureText(q.h.name).width) > cw - pad * 2 - 230 * k; F(30 * k); const t = full && !long ? v + " 완벽!" : v; g.fillText(t, rx, hy + 19 * k); const vw = g.measureText(t).width;
        g.textAlign = "left"; g.fillStyle = ink; const nm = rx - vw - 18 * k - (lx + 46 * k); fit(g, q.h.name, nm, 31 * k, 21 * k); g.fillText(cut(g, q.h.name, nm), lx + 46 * k, hy + 19 * k);
        g.fillStyle = "#ececec"; rr(g, lx, hy + 44 * k, cw - pad * 2, 14 * k, 7 * k); g.fill(); const f = q.g ? Math.min(1, q.dn / q.g) : 0; if (f) { g.fillStyle = full ? "#f8b500" : red; rr(g, lx, hy + 44 * k, Math.max(14 * k, (cw - pad * 2) * f), 14 * k, 7 * k); g.fill(); }
      });
      const more = p.hs.length - hs.length, sk = Math.max(0, ...p.hs.map((q) => q.streak)); g.textAlign = "center"; g.fillStyle = ink;
      const line = `이번 달 ${p.dn}번 해냈어요` + (sk >= 3 ? ` · ${sk}일 연속` : "") + (more > 0 ? ` · 습관 ${p.hs.length}개` : ""); fit(g, line, cw - pad * 2, 32 * k); g.fillText(line, x + cw / 2, y + off + body + 26 * k);
    });
    // 함께한 사람들의 축하
    if (crowd) {
      const cy = H - foot - crowd, m = others.length, line = `함께한 ${m}명도 모두 축하해요!`; F(44); g.textAlign = "center"; g.lineWidth = 14; g.strokeStyle = "#fff"; g.strokeText(line, W / 2, cy + 30); g.fillStyle = red; g.fillText(line, W / 2, cy + 30);
      const step = Math.min(140, (W - 100) / m), u = Math.max(3, Math.min(8, Math.floor((step - 14) / 10))), base = cy + 72 + 8 * 14;
      others.forEach((p, i) => { const x = W / 2 + (i - (m - 1) / 2) * step, up = i % 2 ? 10 : 0; who(g, p.m, x - 5 * u, base - 14 * u - up, u);
        if (step >= 84) { fit(g, p.m.name, step - 8, 28, 18); g.lineWidth = 8; g.strokeStyle = "#fff"; g.strokeText(p.m.name, x, base + 24); g.fillStyle = ink; g.fillText(p.m.name, x, base + 24); } });
    }
    // 책 선물은 작게 한 줄
    g.fillStyle = ink; rr(g, 50, H - 112, W - 100, 76, 38); g.fill(); const t = st.msg.replace(/\s+/g, " ").trim(), z = fit(g, t, W - 260, 36, 22), wd = Math.min(W - 260, g.measureText(t).width), bx = W / 2 - (wd + 64) / 2;
    px(g, BOOK, { ...P2, R: red }, bx, H - 92, 4); g.textAlign = "left"; F(z); g.fillStyle = "#fff"; g.fillText(cut(g, t, W - 260), bx + 64, H - 73);
  }

  const picked = () => st.list.filter((p) => st.on.has(p.m.id));
  async function paint() {
    const P = picked(), out = st.el.querySelector(".out");
    st.el.querySelector("[data-cnt]").textContent = `${P.length}명 골랐어요 · 4명당 1명이면 ${st.n}명`;
    if (!P.length) { out.innerHTML = '<div class="note">왼쪽에서 사람을 고르면 이미지가 나와요.</div>'; return; }
    const sets = st.each ? P.map((p) => [p]) : [P], id = ++st.run;
    await Promise.race([ready.then(() => document.fonts.load("60px Jua", `${st.list.map((p) => p.m.name + p.hs.map((q) => q.h.name).join("")).join("")}${st.msg}${S.meta.title}축하합니다!꾸준함으로 뽑힌 이달의 우수 챌린저월습관님달성완벽번해냈어요일연속개함께한명도모두축하해요%0123456789/·…`)), new Promise((r) => setTimeout(r, 4000))]).catch(() => {});
    if (id !== st.run) return;
    if (out.querySelectorAll("canvas").length !== sets.length) out.innerHTML = sets.map((_, i) => `<div><canvas></canvas><div class="row"><button class="main" data-gc="${i}">이미지 복사</button><button data-gs="${i}">저장</button></div></div>`).join("");
    out.querySelectorAll("canvas").forEach((c, i) => { c.setAttribute("role", "img"); c.setAttribute("aria-label", sets[i].map((p) => p.m.name).join(", ") + " 책 선물 축하 이미지"); c.dataset.n = sets[i].map((p) => p.m.name).join("-"); draw(c, sets[i]); });
  }
  function ui() {
    const b = (on, k, v, t) => `<button data-g${k}="${v}" class="${on ? "main" : ""}" aria-pressed="${on}">${t}</button>`;
    st.el.querySelector("[data-ps]").innerHTML = st.list.map((p, i) => `<button data-gp="${esc(p.m.id)}" class="${st.on.has(p.m.id) ? "on" : ""}" aria-pressed="${st.on.has(p.m.id)}"><span class="ck">${st.on.has(p.m.id) ? "✓" : ""}</span>${avatar(p.m)}<span>${esc(p.m.name)}</span><span class="p">${i + 1}위 · ${p.pct}%</span></button>`).join("");
    st.el.querySelector("[data-op]").innerHTML = b(!st.each, "e", "", "한 장에 같이") + b(st.each, "e", "1", "사람마다 한 장");
    st.el.querySelector("[data-bg]").innerHTML = Object.keys(PAL).map((k) => b(st.bg === k, "b", k, PAL[k][0])).join("");
    paint();
  }
  function open() {
    const list = monthStat(S.month, S.members, S.checks).map((p) => ({ ...p, pct: pctOf(p.dn, p.g) })).sort((a, b) => b.pct - a.pct || b.dn - a.dn), n = Math.max(1, Math.floor(list.length / 4));
    st?.el.remove();
    st = { list, n, run: 0, on: new Set(list.slice(0, n).map((p) => p.m.id)), each: false, bg: PAL[ls.get("habit-gift-bg")] ? ls.get("habit-gift-bg") : "sun", msg: ls.get("habit-gift-msg2") || MSG, el: document.createElement("div") };
    st.el.className = "gift";
    st.el.innerHTML = `<div class="card" role="dialog" aria-label="책 선물 이미지"><div class="l"><div class="row" style="justify-content:space-between"><h2>🎺 ${+S.month.slice(5)}월 책 선물 이미지</h2><button data-gx="1">닫기</button></div>
      <div><div class="lb">우수자 고르기 <small data-cnt></small></div><div class="ps" data-ps></div></div>
      <div><div class="lb">책 선물 안내 <small>맨 아래 작은 한 줄</small></div><textarea rows="2" maxlength="60">${esc(st.msg)}</textarea></div>
      <div><div class="lb">모양</div><div class="row" data-op></div><div class="row" data-bg style="margin-top:8px"></div></div></div><div class="out"></div></div>`;
    document.body.append(st.el);
    st.el.querySelector("textarea").oninput = (e) => { st.msg = e.target.value.trim() ? e.target.value : MSG; ls.set("habit-gift-msg2", st.msg); paint(); };
    st.el.onclick = async (e) => {
      if (e.target === st.el || e.target.closest("[data-gx]")) { st.el.remove(); return; }
      const t = e.target.closest("button"); if (!t) return; const d = t.dataset;
      if (d.gp) { st.on.has(d.gp) ? st.on.delete(d.gp) : st.on.add(d.gp); ui(); }
      else if ("ge" in d) { st.each = !!d.ge; ui(); }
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
