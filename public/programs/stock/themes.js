// 🎨 테마: 국장·미장 테마별 기간 등락표 · 한눈에 히트맵 · 추이 차트 · 52주 신고가/신저가
(() => {
  const T = { d: null, mk: ls.get("thm-mk", "all"), view: ls.get("thm-view", "tbl"), sort: ["m1", -1], grp: true, opn: new Set(), q: "", only: false, pick: new Set(JSON.parse(localStorage.getItem("thm-pick") || "[]")), spick: new Set(JSON.parse(localStorage.getItem("thm-spick") || "[]")), fav: new Set(JSON.parse(localStorage.getItem("thm-fav") || "[]")), favOnly: false, ssel: [], sc: {}, hp: "d1", rg: "3mo", sel: null, base: "idx", ch: null, cu: ls.get("thm-cu", null), sv: {} };
  if (!T.cu?.f) T.cu = { f: new Date(Date.now() - 30 * 864e5 + 9 * 36e5).toISOString().slice(0, 10), t: "" };
  // 📅 기간 칸: 고른 날짜(이하 마지막 종가) 사이 등락률. S = [[날짜, 값]]
  const atD = (S, d) => { let v = null; for (const p of S) { if (p[0] <= d) v = p[1]; else break; } return v; };
  const retS = (S) => { if (!S?.length || S[0][0] > T.cu.f) return null; const a = atD(S, T.cu.f), b = atD(S, T.cu.t || "9999"); return a && b ? Math.round((b / a - 1) * 1e4) / 100 : null; };
  const cuT = (t) => retS(t.etf && t.etfS ? t.etfS : t.idx);
  const cuS = (sy) => (T.sv[sy] ? retS(T.sv[sy]) : undefined);
  const rv = (t, k) => (k === "cu" ? cuT(t) : t.r?.[k]);
  const xv = (x, k) => (k === "cu" ? cuS(x.s) ?? null : x.r?.[k]);
  // 펼친 종목의 기간 등락은 2년치 종가를 한 번씩 불러와 계산 (동시에 6개씩)
  function needSv(syms) {
    T.svq ||= new Set(); const q = [...new Set(syms)].filter((sy) => !T.sv[sy] && !T.svq.has(sy)); if (!q.length) return; q.forEach((sy) => T.svq.add(sy));
    let i = 0; const go = async () => { while (i < q.length) { const sy = q[i++]; const rows = await (T.sc[sy] ||= api("op=chart&s=" + encodeURIComponent(sy) + "&r=2y").then((g) => g.rows || []).catch(() => [])); T.sv[sy] = rows.filter((r) => r.c > 0).map((r) => [r.d, r.c]); } };
    Promise.all(Array.from({ length: 6 }, go)).then(() => { if (T.view === "tbl") { clearTimeout(T.svT); T.svT = setTimeout(paint, 50); } });
  }
  const P = [["d1", "1일"], ["d5", "5일"], ["m1", "1개월"], ["m3", "3개월"], ["ytd", "YTD"], ["y1", "1년"]];
  const SC = { d1: 3, d5: 6, m1: 12, m3: 25, ytd: 45, y1: 60, cu: 25 };
  const FL = { kr: "🇰🇷", us: "🇺🇸" };
  const COL = ["#e03131", "#1c7ed6", "#2b8a3e", "#f08c00", "#7048e8", "#0ca678", "#d6336c", "#495057", "#1098ad", "#a61e4d", "#5c940d", "#e8590c"];
  const pct = (v) => { if (v == null) return "-"; const s = v.toFixed(Math.abs(v) >= 100 ? 0 : 1); return (+s > 0 ? "+" : "") + (+s === 0 ? s.replace("-", "") : s) + "%"; };
  const bg = (v, k) => { if (v == null) return ""; const t = Math.min(1, Math.abs(v) / SC[k]); return `background:color-mix(in srgb, var(${v >= 0 ? "--up" : "--down"}) ${Math.round(8 + t * 47)}%, transparent)`; };
  const hcol = (v, k) => { if (v == null) return "#3b4250"; const t = Math.min(1, Math.abs(v) / SC[k]), a = v >= 0 ? [224, 49, 49] : [25, 113, 194], z = [59, 66, 80]; return `rgb(${z.map((c, i) => Math.round(c + (a[i] - c) * (0.25 + 0.75 * t))).join(",")})`; };
  const list = () => (T.d?.themes || []).filter((t) => T.mk === "all" || t.m === T.mk);
  // 표에 보일 테마: 검색어(테마·속 종목 이름·코드) + '체크한 것만'
  const hitQ = (t) => { const q = T.q.trim().toLowerCase(); if (!q) return true; return t.n.toLowerCase().includes(q) || (t.etf || "").toLowerCase().includes(q) || t.st.some((x) => x.n.toLowerCase().includes(q) || x.s.toLowerCase().includes(q)); };
  const favT = (t) => T.fav.has("t:" + t.id) || t.st.some((x) => T.fav.has("s:" + x.s));
  const shown = () => list().filter((t) => hitQ(t) && (!T.only || T.pick.has(t.id) || t.st.some((x) => T.spick.has(x.s))) && (!T.favOnly || favT(t)));
  const saveS = () => { localStorage.setItem("thm-spick", JSON.stringify([...T.spick])); localStorage.setItem("thm-fav", JSON.stringify([...T.fav])); };
  const star = (k) => `<button type="button" class="thStar" data-fav="${k}" title="즐겨찾기">${T.fav.has(k) ? "★" : "☆"}</button>`;
  const sName = (sym) => { for (const t of T.d?.themes || []) { if (t.etf === sym) return t.en || sym + " ETF"; const x = t.st.find((y) => y.s === sym); if (x) return x.n; } return sym; };
  const savePick = () => localStorage.setItem("thm-pick", JSON.stringify([...T.pick]));
  const seg = (id, opts, cur) => `<span class="seg" id="${id}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${v === cur}">${l}</button>`).join("")}</span>`;

  function css() {
    if (!document.getElementById("thStarCss")) { const st = document.createElement("style"); st.id = "thStarCss"; st.textContent = ".thSn{cursor:pointer;font-weight:600;text-decoration:underline dotted;text-underline-offset:3px}.thSn:hover{color:#e03131}.thStar{border:0;background:none;cursor:pointer;color:#f59f00;font-size:15px;padding:0 3px;line-height:1}"; document.head.appendChild(st); }
    if (document.getElementById("thmCss")) return;
    const st = document.createElement("style"); st.id = "thmCss";
    st.textContent = `#thmTop{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px}
.seg{display:inline-flex;border:1px solid var(--line);border-radius:10px;overflow:hidden}.seg button{border:0;background:var(--panel);color:var(--ink);padding:7px 12px;font:inherit;font-size:13.5px;cursor:pointer}.seg button+button{border-left:1px solid var(--line)}.seg button[aria-pressed=true]{background:var(--ink);color:var(--bg);font-weight:700}
.tht{width:100%;border-collapse:collapse;font-size:14px}.tht th{position:sticky;top:0;background:var(--panel);font-weight:600;padding:7px 6px;border-bottom:2px solid var(--line);cursor:pointer;white-space:nowrap;text-align:right}.tht th:first-child,.tht th:nth-child(2){text-align:left}
.tht td{padding:6px;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.tht td:first-child,.tht td:nth-child(2){text-align:left}.tht tr.th{cursor:pointer}.tht tr.th:hover td:first-child{text-decoration:underline}
.tht tr.gs td{border-top:2px solid var(--line)}.tht .tk{font-size:12px;color:var(--muted)}.tht tr.sub td{background:var(--soft);font-size:13px}.tht tr.sub td:first-child{padding-left:26px}
.thHm{display:flex;flex-wrap:wrap;gap:3px;background:#1d2129;padding:3px;border-radius:10px}.thB{flex:1 1 200px;display:flex;flex-direction:column;background:#262b35;border-radius:6px;overflow:hidden;min-width:170px}
.thB h4{margin:0;padding:4px 7px;font-size:12.5px;color:#fff;display:flex;justify-content:space-between;gap:6px;font-weight:700}.thB .tl{display:flex;flex-wrap:wrap;gap:2px;padding:0 2px 2px;flex:1}
.thTile{flex:1 1 64px;min-height:54px;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;text-align:center;font-size:12px;line-height:1.2;padding:3px;border-radius:3px;cursor:default}.thTile b{font-size:13px}
.thChips{display:flex;flex-wrap:wrap;gap:5px;margin:8px 0}.thChips button{border:1px solid var(--line);background:var(--panel);color:var(--ink);border-radius:99px;padding:4px 10px;font:inherit;font-size:13px;cursor:pointer}.thChips button[aria-pressed=true]{color:#fff;font-weight:700}
#thCh{height:420px}.thLg{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:13.5px;margin-top:8px}.thLg i{display:inline-block;width:12px;height:3px;vertical-align:middle;margin-right:4px}
.thHL{display:grid;grid-template-columns:1fr 1fr;gap:12px}@media(max-width:760px){.thHL{grid-template-columns:1fr}}
#themes .cd{border:1px solid var(--line);border-radius:12px;padding:12px;background:var(--panel)}#themes .cd h3{margin:0 0 8px;font-size:16px}#themes .rw{display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--line);font-size:14px}
.tht th.cuH{border-left:2px solid var(--line)}.tht td.cuC{border-left:2px solid var(--line);font-weight:700}.cuIn{display:flex;gap:3px;align-items:center;justify-content:flex-end;margin-top:3px;font-weight:400}.cuIn input{font:inherit;font-size:12px;padding:1px 3px;border:1px solid var(--line);border-radius:6px;background:var(--panel);color:var(--ink);width:118px}
.tht tr.etfR td{background:color-mix(in srgb, #7048e8 12%, var(--soft));font-weight:600}.etfP{background:#7048e8!important;color:#fff;border-color:#7048e8!important;font-weight:700}
.pill{font-size:11.5px;padding:1px 7px;border-radius:99px;background:var(--soft);border:1px solid var(--line);white-space:nowrap}.thSum{margin:10px 0 0;font-size:14px}`;
    document.head.appendChild(st);
  }

  function top() {
    const at = T.d ? new Date(T.d.at + 9 * 36e5).toISOString().slice(5, 16).replace("T", " ") : "";
    const day = T.d?.themes?.find((t) => t.m === "us" && t.etf)?.st?.find((x) => x.d)?.d || "";
    return `<div id="thmTop">${seg("thMk", [["kr", "🇰🇷 국장"], ["us", "🇺🇸 미장"], ["all", "🌐 둘 다"]], T.mk)}${seg("thView", [["tbl", "📋 등락표"], ["hm", "🟩 한눈에"], ["line", "📈 추이"], ["hl", "🔝 신고가·신저가"]], T.view)}
<span class="note" style="margin-left:auto">${day ? "미장 " + day.slice(5) + " 마감 · " : ""}${at} 기준 <button type="button" class="btn g s" id="thRe">🔄</button></span></div>`;
  }

  // ── 📋 기간별 등락표
  function rowsSorted() {
    const [k, dir] = T.sort, val = (t) => (k === "n" ? t.n : rv(t, k) ?? -1e9);
    const cmp = (a, b) => (k === "n" ? a.n.localeCompare(b.n, "ko") * dir : (val(a) - val(b)) * dir);
    const L = shown();
    if (T.mk !== "all" || !T.grp) return L.slice().sort(cmp).map((t) => [t, false]);
    const G = {}; L.forEach((t) => (G[t.k] = G[t.k] || []).push(t));
    const gv = (g) => { const v = g.map((t) => rv(t, k)).filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : -1e9; };
    const gs = Object.values(G).sort((a, b) => (k === "n" ? a[0].n.localeCompare(b[0].n, "ko") * dir : (gv(a) - gv(b)) * dir));
    return gs.flatMap((g) => g.sort((a, b) => (a.m === b.m ? 0 : a.m === "kr" ? -1 : 1)).map((t, i) => [t, i === 0]));
  }
  const cells = (r, cu) => P.map(([k]) => `<td style="${bg(r?.[k], k)}">${pct(r?.[k])}</td>`).join("") + `<td class="cuC" style="${bg(cu, "cu")}">${cu === undefined ? "…" : pct(cu)}</td>`;
  const lastD = () => T.d.themes.flatMap((t) => t.idx.slice(-1).map((p) => p[0])).sort().at(-1) || "";
  const minD = () => T.d.themes.map((t) => t.idx[0]?.[0]).filter(Boolean).sort().at(-1) || "";
  function tbl() {
    const arrow = (k) => (T.sort[0] === k ? (T.sort[1] < 0 ? " ▼" : " ▲") : "");
    const need = [];
    const rows = rowsSorted().map(([t, gs]) => {
      const sub = T.opn.has(t.id) || (T.favOnly && !T.fav.has("t:" + t.id)) || (T.q.trim() && t.st.some((x) => x.n.toLowerCase().includes(T.q.trim().toLowerCase()))) ? t.st.filter((x) => !x.none && (!T.favOnly || T.fav.has("t:" + t.id) || T.fav.has("s:" + x.s))).sort((a, b) => (xv(b, T.sort[0]) ?? -1e9) - (xv(a, T.sort[0]) ?? -1e9)).map((x) => (need.push(x.s), `<tr class="sub"><td><input type="checkbox" class="thSpk" data-spk="${esc(x.s)}" ${T.spick.has(x.s) ? "checked" : ""} style="margin:0 4px 0 18px">${star("s:" + x.s)} <b class="thSn" data-sn="${esc(x.s)}" title="눌러서 차트">${esc(x.n)}</b> <span class="tk">${esc(x.s.replace(/\.K[SQ]$/, ""))}</span>${x.newHi ? ' <span class="pill" style="color:var(--up)">신고가</span>' : x.newLo ? ' <span class="pill" style="color:var(--down)">신저가</span>' : ""}</td><td class="tk">고점 ${pct(x.fromHi)}</td>${cells(x.r, cuS(x.s))}</tr>`)).join("") : "";
      // 맨 위 = 이 테마 ETF
      const eRow = sub && t.e ? `<tr class="sub etfR"><td><input type="checkbox" class="thSpk" data-spk="${esc(t.etf)}" ${T.spick.has(t.etf) ? "checked" : ""} style="margin:0 4px 0 18px">${star("s:" + t.etf)} <span class="pill etfP">ETF</span> <b class="thSn" data-sn="${esc(t.etf)}" title="눌러서 차트">${esc(t.en || t.etf)}</b> <span class="tk">${esc(t.etf.replace(/\.K[SQ]$/, ""))}</span>${t.e.newHi ? ' <span class="pill" style="color:var(--up)">신고가</span>' : t.e.newLo ? ' <span class="pill" style="color:var(--down)">신저가</span>' : ""}</td><td class="tk">고점 ${pct(t.e.fromHi)}</td>${cells(t.e.r, t.etfS ? retS(t.etfS) : null)}</tr>` : "";
      return `<tr class="th${gs && T.mk === "all" ? " gs" : ""}" data-id="${t.id}"><td><input type="checkbox" class="thPk" data-pk="${t.id}" ${T.pick.has(t.id) ? "checked" : ""} style="margin-right:4px">${star("t:" + t.id)} ${T.opn.has(t.id) ? "▾" : "▸"} ${FL[t.m]} <b>${esc(t.n)}</b></td><td class="tk">${t.etf ? esc(t.en || t.etf) : t.etfOnly ? "ETF 묶음" : "종목 " + t.st.length + "개 평균"}</td>${cells(t.r, cuT(t))}</tr>${eRow}${sub}`;
    }).join("");
    return `<div class="row" style="gap:8px;margin-bottom:6px">${T.mk === "all" ? `<label class="note"><input type="checkbox" id="thGrp" ${T.grp ? "checked" : ""}> 같은 테마 국장·미장 나란히</label>` : ""}<input id="thQ" placeholder="🔍 테마·종목 찾기" value="${esc(T.q)}" style="padding:5px 9px;border:1px solid var(--line);border-radius:8px;min-width:170px"><label class="note"><input type="checkbox" id="thOnly" ${T.only ? "checked" : ""}> ✔ 체크한 것만</label><label class="note"><input type="checkbox" id="thFav" ${T.favOnly ? "checked" : ""}> ⭐ 즐겨찾기만</label><button type="button" class="btn g s" id="thOpenAll">▾ 모두 펼치기</button><button type="button" class="btn g s" id="thCloseAll">▸ 모두 접기</button><button type="button" class="btn s" id="thCmp" ${T.pick.size + T.spick.size ? "" : "disabled"}>📈 차트 비교 (테마 ${T.pick.size} · 종목 ${T.spick.size})</button>${T.pick.size + T.spick.size ? `<button type="button" class="btn g s" id="thPkClr">체크 지우기</button>` : ""}<span class="note">이름 누르면 속 종목 펼치기 · 여러 개 펼쳐 둘 수 있어요</span></div>
<div style="overflow-x:auto"><table class="tht"><thead><tr><th data-s="n">테마${arrow("n")}</th><th>대표</th>${P.map(([k, l]) => `<th data-s="${k}">${l}${arrow(k)}</th>`).join("")}<th data-s="cu" class="cuH">📅 기간${arrow("cu")}<div class="cuIn"><input type="date" id="thCuF" value="${T.cu.f}" min="${minD()}" max="${lastD()}"> ~ <input type="date" id="thCuT" value="${T.cu.t || lastD()}" min="${minD()}" max="${lastD()}"></div></th></tr></thead><tbody>${rows}</tbody></table></div>${(setTimeout(() => needSv(need)), "")}`;
  }

  // ── 🟩 한눈에 (히트맵)
  function hm() {
    const k = T.hp, L = list().slice().sort((a, b) => (b.r?.[k] ?? -1e9) - (a.r?.[k] ?? -1e9));
    const blocks = L.map((t) => {
      const tiles = t.st.filter((x) => !x.none).sort((a, b) => (b.r?.[k] ?? -1e9) - (a.r?.[k] ?? -1e9)).map((x) => `<div class="thTile" style="background:${hcol(x.r?.[k], k)}" title="${esc(x.n)} ${esc(x.s)}\n${P.map(([q, l]) => l + " " + pct(x.r?.[q])).join(" · ")}"><span>${esc(x.n)}</span><b>${pct(x.r?.[k])}</b></div>`).join("");
      return `<div class="thB" style="flex-grow:${t.st.length}"><h4 style="background:${hcol(t.r?.[k], k)}"><span>${FL[t.m]} ${esc(t.n)}${t.etf ? ` <span style="opacity:.7;font-weight:400">${esc(t.etf)}</span>` : ""}</span><span>${pct(t.r?.[k])}</span></h4><div class="tl">${tiles}</div></div>`;
    }).join("");
    return `<div class="row" style="gap:8px;margin-bottom:8px">${seg("thHp", P, k)}</div><div class="thHm">${blocks}</div>`;
  }

  // ── 📈 추이
  function defSel() { return list().slice().sort((a, b) => (b.r?.m3 ?? -1e9) - (a.r?.m3 ?? -1e9)).slice(0, 5).map((t) => t.id); }
  function line() {
    if (!T.sel || (!T.sel.some((id) => list().some((t) => t.id === id)) && !(T.cmpMode && (T.ssel.length || !T.sel.length)))) T.sel = defSel();
    const chips = list().map((t) => { const i = T.sel.indexOf(t.id); return `<button type="button" data-id="${t.id}" aria-pressed="${i >= 0}" style="${i >= 0 ? `background:${COL[i % COL.length]};border-color:${COL[i % COL.length]}` : ""}">${FL[t.m]} ${esc(t.n)}</button>`; }).join("");
    return `<div class="row" style="gap:8px;flex-wrap:wrap">${seg("thRg", [["1mo", "1개월"], ["3mo", "3개월"], ["6mo", "6개월"], ["ytd", "YTD"], ["1y", "1년"]], T.rg)}${seg("thBase", [["idx", "종목 같은 비중"], ["etf", "ETF"]], T.base)}<button type="button" class="btn g s" id="thTop5">상위 5</button><button type="button" class="btn g s" id="thNone">모두 끄기</button></div>
<div class="thChips" id="thChips">${chips}</div>${T.ssel.length ? `<div class="thChips" id="thSChips"><span class="note">종목:</span>${T.ssel.map((sy, i) => `<button type="button" data-sx="${esc(sy)}" aria-pressed="true" style="background:${COL[(T.sel.length + i) % COL.length]};border-color:${COL[(T.sel.length + i) % COL.length]}">${esc(sName(sy))} ✕</button>`).join("")}</div>` : ""}<div id="thCh"></div><div class="thLg" id="thLg"></div>`;
  }
  function drawLine() {
    const el = $("thCh"); if (!el) return; if (T.ch) { T.ch.remove(); T.ch = null; }
    const last = T.d.themes.flatMap((t) => t.idx.slice(-1).map((p) => p[0])).sort().at(-1) || "";
    const from = T.rg === "ytd" ? last.slice(0, 4) + "-01-01" : new Date(Date.parse(last) - { "1mo": 31, "3mo": 92, "6mo": 183, "1y": 366 }[T.rg] * 864e5).toISOString().slice(0, 10);
    const dark = getComputedStyle(document.body).getPropertyValue("--bg").trim().startsWith("#0");
    T.ch = lwChart(el, { autoSize: true, layout: { background: { color: "transparent" }, textColor: dark ? "#ccc" : "#333" }, grid: { vertLines: { visible: false }, horzLines: { color: dark ? "#2d3440" : "#eee" } }, rightPriceScale: { borderVisible: false }, timeScale: { borderVisible: false }, localization: { priceFormatter: (v) => (v > 0 ? "+" : "") + v.toFixed(1) + "%" } });
    const lg = [];
    T.sel.forEach((id, i) => {
      const t = T.d.themes.find((x) => x.id === id); if (!t) return;
      const src = T.base === "etf" && t.etfS ? t.etfS : t.idx, pts = src.filter((p) => p[0] >= from); if (pts.length < 2) return;
      const b = pts[0][1], c = COL[i % COL.length];
      const s = T.ch.addLineSeries({ color: c, lineWidth: 2, priceLineVisible: false, lastValueVisible: true, title: "" });
      s.setData(pts.map(([d, v]) => ({ time: d, value: Math.round((v / b - 1) * 1e4) / 100 })));
      lg.push([c, `${FL[t.m]} ${t.n}${T.base === "etf" && t.etfS ? " " + t.etf : ""}`, (pts.at(-1)[1] / b - 1) * 100]);
    });
    const ch0 = T.ch, n0 = T.sel.length;
    const lgHtml = () => lg.slice().sort((a, b) => b[2] - a[2]).map(([c, n, v]) => `<span><i style="background:${c}"></i>${esc(n)} <b class="${v >= 0 ? "up" : "down"}">${pct(v)}</b></span>`).join("");
    T.ssel.forEach(async (sy, i) => {
      const R = await (T.sc[sy] ||= api("op=chart&s=" + encodeURIComponent(sy) + "&r=2y").then((g) => g.rows || []).catch(() => { delete T.sc[sy]; return []; }));
      if (T.ch !== ch0) return; const pts = R.filter((r) => r.d >= from && r.c > 0); if (pts.length < 2) return;
      const b = pts[0].c, c = COL[(n0 + i) % COL.length];
      const s2 = T.ch.addLineSeries({ color: c, lineWidth: 2, lineStyle: 2, priceLineVisible: false, lastValueVisible: true, title: "" });
      s2.setData(pts.map((r) => ({ time: r.d, value: Math.round((r.c / b - 1) * 1e4) / 100 })));
      lg.push([c, `${/\.(KS|KQ)$/.test(sy) ? FL.kr : FL.us} ${sName(sy)} (종목)`, (pts.at(-1).c / b - 1) * 100]); $("thLg").innerHTML = lgHtml(); T.ch.timeScale().fitContent();
    });
    T.ch.timeScale().fitContent();
    $("thLg").innerHTML = lg.sort((a, b) => b[2] - a[2]).map(([c, n, v]) => `<span><i style="background:${c}"></i>${esc(n)} <b class="${v >= 0 ? "up" : "down"}">${pct(v)}</b></span>`).join("");
  }

  // ── 🔝 52주 신고가·신저가
  function hl() {
    const M = new Map();
    list().forEach((t) => t.st.forEach((x) => { if (x.none) return; const o = M.get(x.s) || { ...x, th: [] }; o.th.push((T.mk === "all" ? FL[t.m] + " " : "") + t.n); M.set(x.s, o); }));
    const all = [...M.values()], hi = all.filter((x) => x.newHi).sort((a, b) => (b.r?.d1 ?? 0) - (a.r?.d1 ?? 0)), lo = all.filter((x) => x.newLo).sort((a, b) => (a.r?.d1 ?? 0) - (b.r?.d1 ?? 0));
    const near = all.filter((x) => !x.newHi && x.fromHi != null && x.fromHi > -3).sort((a, b) => b.fromHi - a.fromHi);
    const row = (x, extra) => `<div class="rw"><b>${esc(x.n)}</b><span class="tk note">${esc(x.s.replace(/\.K[SQ]$/, ""))}</span>${x.th.map((n) => `<span class="pill">${esc(n)}</span>`).join("")}<span style="margin-left:auto" class="${(x.r?.d1 ?? 0) >= 0 ? "up" : "down"}">${extra ?? pct(x.r?.d1)}</span></div>`;
    const cnt = (arr) => { const c = {}; arr.forEach((x) => x.th.forEach((n) => (c[n] = (c[n] || 0) + 1))); return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, v]) => `${n} ${v}`).join(", "); };
    return `<div class="thHL"><div class="cd"><h3 class="up">🔺 52주 신고가 <span class="note">${hi.length}종목</span></h3>${hi.map((x) => row(x)).join("") || '<p class="note">오늘은 없어요</p>'}</div>
<div class="cd"><h3 class="down">🔻 52주 신저가 <span class="note">${lo.length}종목</span></h3>${lo.map((x) => row(x)).join("") || '<p class="note">오늘은 없어요</p>'}</div></div>
<p class="thSum"><b>${hi.length > lo.length ? "신고가 우위" : hi.length < lo.length ? "신저가 우위" : "균형"}</b> · 신고가 ${hi.length} : 신저가 ${lo.length}${hi.length ? ` · 신고가 많은 테마: ${esc(cnt(hi))}` : ""}${lo.length ? ` · 신저가 많은 테마: ${esc(cnt(lo))}` : ""}</p>
<div class="cd" style="border:1px solid var(--line);border-radius:12px;padding:12px;margin-top:12px"><h3 style="margin:0 0 8px;font-size:15px">⛰ 신고가 코앞 <span class="note">고점 3% 이내 · ${near.length}종목</span></h3>${near.slice(0, 30).map((x) => row(x, `<span style="color:var(--ink)">고점 ${pct(x.fromHi)}</span>`)).join("") || '<p class="note">없어요</p>'}</div>`;
  }

  function paint() {
    const el = $("themes"); if (!el) return;
    if (T.ch) { T.ch.remove(); T.ch = null; }
    if (!T.d) { el.innerHTML = `<section class="box">${top()}<p class="note">테마 종목 320여 개 시세를 모으는 중이에요… 처음엔 30초쯤 걸려요.</p></section>`; bind(); return; }
    el.innerHTML = `<section class="box">${top()}${{ tbl, hm, line, hl }[T.view]()}</section>`;
    bind(); if (T.view === "line") drawLine();
  }
  function bind() {
    const on = (id, f) => $(id)?.addEventListener("click", (e) => { const b = e.target.closest("button[data-v]"); if (b) f(b.dataset.v); });
    on("thMk", (v) => { T.mk = v; ls.set("thm-mk", v); T.opn.clear(); paint(); });
    on("thView", (v) => { T.view = v; ls.set("thm-view", v); paint(); });
    on("thHp", (v) => { T.hp = v; paint(); });
    on("thRg", (v) => { T.rg = v; paint(); });
    on("thBase", (v) => { T.base = v; paint(); });
    $("thRe")?.addEventListener("click", () => load(true));
    $("thGrp")?.addEventListener("change", (e) => { T.grp = e.target.checked; paint(); });
    $("thTop5")?.addEventListener("click", () => { T.sel = defSel(); paint(); });
    $("thNone")?.addEventListener("click", () => { T.sel = []; paint(); });
    $("thChips")?.addEventListener("click", (e) => { const b = e.target.closest("button[data-id]"); if (!b) return; const i = T.sel.indexOf(b.dataset.id); i >= 0 ? T.sel.splice(i, 1) : T.sel.push(b.dataset.id); paint(); });
    $("themes").querySelector(".tht thead")?.addEventListener("click", (e) => { if (e.target.closest(".cuIn")) return; const th = e.target.closest("th[data-s]"); if (!th) return; const k = th.dataset.s; T.sort = T.sort[0] === k ? [k, -T.sort[1]] : [k, k === "n" ? 1 : -1]; paint(); });
    $("themes").querySelector(".tht tbody")?.addEventListener("click", (e) => {
      const sn = e.target.closest(".thSn"); if (sn) return stockChart(sn.dataset.sn);
      const fv = e.target.closest("button.thStar"); if (fv) { const k = fv.dataset.fav; T.fav.has(k) ? T.fav.delete(k) : T.fav.add(k); saveS(); const y = scrollY; paint(); scrollTo(0, y); return; }
      const sp = e.target.closest("input.thSpk"); if (sp) { sp.checked ? T.spick.add(sp.dataset.spk) : T.spick.delete(sp.dataset.spk); saveS(); const y = scrollY; paint(); scrollTo(0, y); return; }
      const pk = e.target.closest("input.thPk"); if (pk) { pk.checked ? T.pick.add(pk.dataset.pk) : T.pick.delete(pk.dataset.pk); savePick(); const y = scrollY; paint(); scrollTo(0, y); return; }
      const tr = e.target.closest("tr.th"); if (!tr) return; const id = tr.dataset.id; T.opn.has(id) ? T.opn.delete(id) : T.opn.add(id); const y = scrollY; paint(); scrollTo(0, y); });
    $("thQ")?.addEventListener("input", (e) => { T.q = e.target.value; clearTimeout(T.qt); T.qt = setTimeout(() => { paint(); const q = $("thQ"); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }, 250); });
    const cuSet = () => { const f = $("thCuF").value, t = $("thCuT").value; if (!f) return; T.cu = { f: t && t < f ? t : f, t: t && t < f ? f : t >= lastD() ? "" : t }; ls.set("thm-cu", T.cu); T.sort = ["cu", -1]; paint(); };
    $("thCuF")?.addEventListener("change", cuSet); $("thCuT")?.addEventListener("change", cuSet);
    $("thOnly")?.addEventListener("change", (e) => { T.only = e.target.checked; paint(); });
    $("thFav")?.addEventListener("change", (e) => { T.favOnly = e.target.checked; paint(); });
    $("thSChips")?.addEventListener("click", (e) => { const b = e.target.closest("button[data-sx]"); if (!b) return; T.ssel = T.ssel.filter((x) => x !== b.dataset.sx); paint(); });
    $("thOpenAll")?.addEventListener("click", () => { shown().forEach((t) => T.opn.add(t.id)); paint(); });
    $("thCloseAll")?.addEventListener("click", () => { T.opn.clear(); paint(); });
    $("thPkClr")?.addEventListener("click", () => { T.pick.clear(); T.spick.clear(); saveS(); savePick(); T.only = false; paint(); });
    $("thCmp")?.addEventListener("click", () => { T.sel = [...T.pick].filter((id) => T.d.themes.some((t) => t.id === id)); T.ssel = [...T.spick]; T.cmpMode = 1; T.view = "line"; ls.set("thm-view", "line"); if (T.mk !== "all" && T.sel.some((id) => !list().some((t) => t.id === id))) { T.mk = "all"; ls.set("thm-mk", "all"); } paint(); scrollTo(0, $("themes").offsetTop); });
  }
  // 속 종목 이름 누르면 캔들 차트 창
  async function stockChart(sy) {
    // 모의투자 차트 창과 같은 기능 (이동평균·분봉·RSI·MACD·빗금·📊 비교) → 그 페이지를 차트 전용으로 띄워요
    const favs = [...T.fav].filter((k) => k.startsWith("s:")).map((k) => k.slice(2)).map((x) => ({ s: x, n: sName(x) }));
    localStorage.setItem("pp-favs", JSON.stringify([{ f: "테마 즐겨찾기 ★", items: favs }]));
    let d = document.getElementById("thSD");
    if (!d) { d = document.createElement("dialog"); d.id = "thSD"; d.style.cssText = "max-width:980px;width:calc(100% - 16px);height:calc(100vh - 32px);border:1px solid var(--line);border-radius:14px;padding:0;overflow:hidden"; document.body.appendChild(d);
      d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
      d.addEventListener("close", () => { d.innerHTML = ""; });
      window.addEventListener("message", (e) => { if (e.origin === location.origin && e.data?.ppChartClose) d.close(); }); }
    d.innerHTML = `<iframe src="/programs/stock/paper/?chart=${encodeURIComponent(sy)}&n=${encodeURIComponent(sName(sy))}" style="border:0;width:100%;height:100%;display:block" title="차트"></iframe>`;
    if (!d.open) d.showModal();
  }
  async function load(force) {
    if (force) { T.d = null; paint(); }
    const j = await api("op=themes" + (force ? "&force=1" : "")).catch(() => null);
    if (!j?.themes) { $("themes").innerHTML = `<section class="box">${top()}<p class="msg no">시세를 못 불러왔어요. 🔄 다시 눌러 주세요.</p></section>`; bind(); return; }
    T.d = j; paint();
  }
  window.loadThemes = () => { css(); if (!T.d) { paint(); load(false); } else paint(); };
})();
