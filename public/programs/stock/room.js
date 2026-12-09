// 💬 단톡방: 카카오톡 모양. 이현님이 태그한 사람만 대답해요 (답은 구독 Claude 접수함이 처리될 때 붙어요).
(() => {
  const R = { pend: [], ic: {}, msgs: [], mem: [], tags: new Set(ls.get("stk-room-tags", [])), poll: 0, busy: false };
  const SFACE = { macro: ["📊", "#dbeafe"], f13: ["🐳", "#e0f2fe"], sns: ["📱", "#fce7f3"] };
  const av = (id) => (SFACE[id] ? `<span class="rmAv" style="background:${SFACE[id][1]};display:grid;place-items:center;font-size:20px">${SFACE[id][0]}</span>` : `<span class="rmAv">${face(id)}</span>`);
  const nm = (id) => R.mem.find((m) => m.id === id)?.name || id;
  const hm = (t) => { const d = new Date(t + 9 * 36e5); const h = d.getUTCHours(); return `${h < 12 ? "오전" : "오후"} ${((h + 11) % 12) + 1}:${String(d.getUTCMinutes()).padStart(2, "0")}`; };
  const day = (t) => new Date(t + 9 * 36e5).toISOString().slice(0, 10);
  const link = (s) => esc(s).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>').replace(new RegExp("@(" + (R.mem.map((m) => m.name.replace(/[()]/g, "\\$&")).join("|") || "x^") + ")", "g"), '<b style="color:#1c64f2">@$1</b>').replace(/\n/g, "<br>");

  function css() {
    if (document.getElementById("rmCss")) return;
    const st = document.createElement("style"); st.id = "rmCss";
    st.textContent = `#roomWrap{display:grid;grid-template-rows:auto 1fr auto;height:calc(100vh - 170px);min-height:560px;border-radius:14px;overflow:hidden;background:#b2c7d9;border:1px solid #9fb3c4}
#rmTop{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 14px;background:#a9bdce;color:#111;font-weight:700}
#rmList{overflow-y:auto;padding:12px 12px 4px;display:flex;flex-direction:column;gap:6px}
.rmDay{align-self:center;background:#0002;color:#fff;font-size:12px;padding:3px 12px;border-radius:99px;margin:8px 0}
.rmRow{display:flex;gap:8px;align-items:flex-start;max-width:86%}.rmRow.me{align-self:flex-end;flex-direction:row-reverse}
.rmAv{width:40px;height:40px;border-radius:15px;overflow:hidden;flex:none;background:#fff}.rmAv svg{width:100%;height:100%}
.rmName{font-size:12px;color:#333;margin:0 0 3px 2px}.rmB{display:flex;align-items:flex-end;gap:5px}.rmRow.me .rmB{flex-direction:row-reverse}
.rmMsg{background:#fff;color:#111;padding:8px 11px;border-radius:4px 14px 14px 14px;font-size:14.5px;line-height:1.5;white-space:normal;word-break:break-word;box-shadow:0 1px 0 #0001}
.rmRow.me .rmMsg{background:#fee500;border-radius:14px 4px 14px 14px}.rmT{font-size:10.5px;color:#3b4a57;white-space:nowrap}
.rmWait{align-self:center;font-size:12.5px;background:#fff9;padding:4px 12px;border-radius:99px;color:#333}
#rmBot{background:#fff;padding:8px 10px;display:grid;gap:6px;border-top:1px solid #ddd}
#rmTags{display:flex;flex-wrap:wrap;gap:5px;padding-bottom:2px}#rmTags button{flex:none;display:flex;align-items:center;gap:4px;padding:3px 9px 3px 3px;border-radius:99px;border:1px solid #ddd;background:#f6f6f6;font-size:12.5px;cursor:pointer}
#rmTags button[aria-pressed=true]{background:#fee500;border-color:#e6cf00;font-weight:700}#rmTags .rmAv{width:24px;height:24px;border-radius:9px;font-size:14px!important}
#rmIn{display:flex;gap:6px;align-items:flex-end}#rmTxt{flex:1;resize:none;border:1px solid #ddd;border-radius:10px;padding:8px 10px;font:inherit;font-size:14.5px;max-height:140px;min-height:40px}
#rmPics{display:flex;gap:6px;flex-wrap:wrap}#rmPics:empty{display:none}#rmPics span{position:relative}#rmPics img{width:64px;height:64px;object-fit:cover;border-radius:8px;border:1px solid #ddd}#rmPics button{position:absolute;top:-6px;right:-6px;width:20px;height:20px;border-radius:50%;border:0;background:#333;color:#fff;font-size:11px;cursor:pointer;line-height:20px;padding:0}
#rmClip{background:#f1f1f1;border:0;border-radius:10px;padding:9px 11px;cursor:pointer;font-size:16px}.rmImgs{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:4px}.rmImgs img,.rmImgs i{width:150px;max-height:200px;object-fit:cover;border-radius:10px;cursor:zoom-in;display:block;background:#fff8}.rmImgs i{height:110px}.rmImgs.one img{width:auto;max-width:260px;max-height:320px}
#rmZoom{position:fixed;inset:0;background:#000c;display:grid;place-items:center;z-index:99;cursor:zoom-out}#rmZoom img{max-width:94vw;max-height:94vh}
#rmSend{background:#fee500;border:0;border-radius:10px;padding:9px 14px;font-weight:700;cursor:pointer}#rmSend:disabled{opacity:.5}`;
    document.head.appendChild(st);
  }
  function paint() {
    const L = $("rmList"); if (!L) return; const atBottom = L.scrollHeight - L.scrollTop - L.clientHeight < 80;
    let last = "", h = "";
    R.msgs.forEach((m) => {
      const d = day(m.at); if (d !== last) { h += `<div class="rmDay">${d.replace(/-/g, ".")}</div>`; last = d; }
      if (m.who === "me") h += `<div class="rmRow me"><div><div class="rmB">${m.img ? `<div style="display:flex;flex-direction:column;align-items:flex-end">${imgs(m)}` : ""}<div class="rmMsg"${m.img && !m.text ? ' style="display:none"' : ""}>${m.tags?.length ? `<small style="color:#6b5900">${m.tags.map((t) => "@" + esc(nm(t))).join(" ")}</small><br>` : ""}${link(m.text)}</div>${m.img ? "</div>" : ""}<span class="rmT">${hm(m.at)}</span></div></div></div>`;
      else h += `<div class="rmRow">${av(m.who)}<div><div class="rmName">${esc(nm(m.who))}</div><div class="rmB"><div class="rmMsg">${link(m.text)}</div><span class="rmT">${hm(m.at)}</span></div></div></div>`;
      if (m.who === "me" && m.wait) h += `<div class="rmWait">🕒 ${m.tags.map((t) => esc(nm(t))).join(", ")} 님이 답을 쓰는 중… ${R.fire ? "(내 Claude가 바로 처리 중 · 보통 2~4분)" : "(구독 Claude 접수함이 처리하면 와요)"}</div>`;
    });
    L.innerHTML = h || `<div class="rmWait">아래에서 대답할 사람을 고르고 말을 걸어 보세요. 뉴스 링크를 붙이면 읽고 이야기해요.</div>`;
    if (atBottom || !R.painted) L.scrollTop = L.scrollHeight; R.painted = true;
    L.querySelectorAll("i[data-ri]").forEach(async (el) => { const k = el.dataset.ri; if (R.ic[k] === undefined) { R.ic[k] = null; const [id, n] = k.split(":"); const j = await api(`op=roomimg&id=${id}&n=${n}`).catch(() => null); R.ic[k] = j?.data || ""; } if (R.ic[k]) { const im = new Image(); im.src = R.ic[k]; im.onload = () => { const keep = L.scrollHeight - L.scrollTop - L.clientHeight < 80; el.replaceWith(im); if (keep) L.scrollTop = L.scrollHeight; }; } });
    const w = R.msgs.some((m) => m.wait); clearTimeout(R.poll); if (w) R.poll = setTimeout(load, R.fire ? 20e3 : 60e3);
  }
  function imgs(m) { const a = Array.from({ length: m.img }, (_, n) => { const k = m.id + ":" + n, src = m.local?.[n] || R.ic[k]; return src ? `<img src="${src}" alt="사진">` : `<i data-ri="${k}"></i>`; }); return `<div class="rmImgs${m.img === 1 ? " one" : ""}">${a.join("")}</div>`; }
  function shrink(file) { return new Promise((ok) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { const k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); let q = 0.85, d = c.toDataURL("image/jpeg", q); while (d.length > 2.3e6 && q > 0.4) d = c.toDataURL("image/jpeg", (q -= 0.15)); ok(d); }; im.onerror = () => ok(null); im.src = u; }); }
  async function addFiles(fs) { for (const f of [...fs].filter((f) => /^image\//.test(f.type))) { if (R.pend.length >= 4) { alert("사진은 한 번에 4장까지예요"); break; } const d = await shrink(f); if (d) R.pend.push(d); } pics(); }
  function pics() { $("rmPics").innerHTML = R.pend.map((d, i) => `<span><img src="${d}" alt=""><button data-rmx="${i}" title="빼기">✕</button></span>`).join(""); }
  function tagsHtml() {
    const all = R.mem.every((m) => R.tags.has(m.id));
    return `<button data-rmall aria-pressed="${all}"><span class="rmAv" style="display:grid;place-items:center;background:#fee500">👥</span>모두</button>` + R.mem.map((m) => `<button data-rmtag="${m.id}" aria-pressed="${R.tags.has(m.id)}" title="${esc(m.style || "")}">${av(m.id)}${esc(m.name.replace(/ \(AI\)/, ""))}</button>`).join("");
  }
  function shell() {
    const box = $("room"); if (box.dataset.ok) return; box.dataset.ok = 1; css();
    box.innerHTML = `<div id="roomWrap"><div id="rmTop"><span>💬 주식 단톡방 <small style="font-weight:400" id="rmCnt"></small></span><span><button class="s" id="rmClear" style="font-size:12px">대화 비우기</button></span></div><div id="rmList"></div>
    <div id="rmBot"><div id="rmTags"></div><div id="rmPics"></div><div id="rmIn"><button id="rmClip" title="사진 넣기 (붙여넣기·끌어다 놓기도 돼요)">📎</button><input type="file" id="rmFile" accept="image/*" multiple hidden><textarea id="rmTxt" rows="1" placeholder="뉴스 링크·질문·사진(Ctrl+V)을 넣고, 위에서 대답할 사람을 골라요 (Enter 보내기 · Shift+Enter 줄바꿈)"></textarea><button id="rmSend">전송</button></div></div></div>`;
    box.addEventListener("click", async (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.rmtag) { const t = b.dataset.rmtag; R.tags.has(t) ? R.tags.delete(t) : R.tags.add(t); ls.set("stk-room-tags", [...R.tags]); $("rmTags").innerHTML = tagsHtml(); return; }
      if (b.dataset.rmall != null) { const all = R.mem.every((m) => R.tags.has(m.id)); R.tags = new Set(all ? [] : R.mem.map((m) => m.id)); ls.set("stk-room-tags", [...R.tags]); $("rmTags").innerHTML = tagsHtml(); return; }
      if (b.id === "rmSend") return send();
      if (b.id === "rmClip") return $("rmFile").click();
      if (b.dataset.rmx != null) { R.pend.splice(+b.dataset.rmx, 1); return pics(); }
      if (b.id === "rmClear") { if (!confirm("단톡방 대화를 모두 지울까요?")) return; R.msgs = (await api("", { op: "room", clear: 1 })).msgs; paint(); }
    });
    $("rmFile").addEventListener("change", (e) => { addFiles(e.target.files); e.target.value = ""; });
    $("rmTxt").addEventListener("paste", (e) => { const fs = [...(e.clipboardData?.items || [])].filter((x) => x.kind === "file" && /^image\//.test(x.type)).map((x) => x.getAsFile()).filter(Boolean); if (fs.length) { e.preventDefault(); addFiles(fs); } });
    const wrap = $("roomWrap"); wrap.addEventListener("dragover", (e) => e.preventDefault()); wrap.addEventListener("drop", (e) => { if (e.dataTransfer?.files?.length) { e.preventDefault(); addFiles(e.dataTransfer.files); } });
    box.addEventListener("click", (e) => { const im = e.target.closest(".rmImgs img"); if (im) { const z = document.createElement("div"); z.id = "rmZoom"; z.innerHTML = `<img src="${im.src}" alt="">`; z.onclick = () => z.remove(); document.body.appendChild(z); } });
    $("rmTxt").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
    $("rmTxt").addEventListener("input", (e) => { e.target.style.height = "auto"; e.target.style.height = Math.min(140, e.target.scrollHeight) + "px"; });
  }
  async function send() {
    const t = $("rmTxt"), text = t.value.trim(), P = R.pend.slice(); if (!text && !P.length) return;
    const tags = [...R.tags], id = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    R.msgs.push({ id, who: "me", text, tags, at: Date.now(), wait: tags.length > 0, ...(P.length ? { img: P.length, local: P } : {}) }); P.forEach((d, n) => (R.ic[id + ":" + n] = d));
    t.value = ""; t.style.height = "auto"; R.pend = []; pics(); R.painted = false; paint(); $("rmSend").disabled = true;
    try { for (let n = 0; n < P.length; n++) await api("", { op: "roomimg", id, n, data: P[n] }); }
    catch (e) { $("rmSend").disabled = false; R.msgs = R.msgs.filter((m) => m.id !== id); paint(); t.value = text; R.pend = P; pics(); return alert("사진을 올리지 못했어요: " + (e.msg || e.message)); }
    $("rmSend").disabled = false;
    api("", { op: "room", id, text, tags, img: P.length }).then((j) => { if (j?.msgs) { R.msgs = j.msgs; paint(); } }).catch((e) => { if (e.message !== "timeout") alert("보내지 못했어요: " + (e.msg || e.message)); });
    setTimeout(load, 2500);
  }
  async function load() {
    const j = await api("op=room").catch(() => null); if (!j) return;
    R.msgs = j.msgs || []; R.fire = !!j.fire; if (j.members) R.mem = j.members;
    $("rmTags").innerHTML = tagsHtml(); $("rmCnt").textContent = `(${R.mem.length + 1})`; paint();
  }
  window.loadRoom = () => { shell(); load(); };
})();
