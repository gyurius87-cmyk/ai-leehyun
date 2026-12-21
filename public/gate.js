// AI이현 전용 프로그램 문지기.
// 이 기기에 이현님 관리 키(ai-admin-key)가 있고 서버가 맞다고 해야 화면을 보여줘요.
// 이현님이 공유한 주소(data-share 에 적은 칸, 예: ?k= ?g= ?u=)로 들어온 사람은 그대로 통과해요.
// 화면만 가리는 장치예요. 실제 데이터는 각 API 가 관리 키·공유 열쇠로 따로 지켜요.
(function () {
  var s = document.currentScript || {};
  var ds = s.dataset || {};
  var q = new URLSearchParams(location.search);
  var share = (ds.share || "").split(",").filter(Boolean);
  // "mon+k" 처럼 + 로 묶으면 그 칸이 모두 있어야 통과해요.
  if (share.some(function (k) { return k.split("+").every(function (x) { return q.get(x); }); })) return;
  try { if (ds.store && localStorage.getItem(ds.store)) return; } catch (e) {}

  var root = document.documentElement;
  var key = "";
  try { key = localStorage.getItem("ai-admin-key") || ""; } catch (e) {}
  var st = document.createElement("style");
  st.textContent =
    "html.gate-wait body{visibility:hidden}" +
    "html.gate-lock body>*:not(#gate-box){display:none!important}" +
    "#gate-box{position:fixed;inset:0;display:grid;place-items:center;background:#f6f5f1;color:#1d1f1e;font:15px/1.6 system-ui,-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;z-index:2147483647;padding:16px}" +
    "#gate-box .c{max-width:340px;width:100%;background:#fff;border:1px solid #d9d7cf;border-radius:14px;padding:22px;display:grid;gap:10px;text-align:center}" +
    "#gate-box b{font-size:18px}#gate-box input{font:inherit;font-size:16px;padding:9px 12px;border:1px solid #c9c6bc;border-radius:8px;width:100%;box-sizing:border-box}" +
    "#gate-box button{font:inherit;padding:9px 12px;border-radius:8px;border:0;background:#1d1f1e;color:#fff;cursor:pointer}" +
    "#gate-box .e{color:#b3261e;font-size:13px;min-height:1.2em}#gate-box a{color:#555;font-size:13px}";
  (document.head || root).appendChild(st);

  var ok = false;
  try { ok = !!key && sessionStorage.getItem("gate-ok") === key.length + ":" + key.slice(-4); } catch (e) {}
  if (!ok) root.classList.add("gate-wait");

  function check(k) {
    return fetch("/api/track?whoami=1", { headers: { "x-admin-key": k }, cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : { admin: false, down: r.status >= 500 }; })
      .catch(function () { return { admin: false, down: true }; });
  }
  function pass(k) {
    try { sessionStorage.setItem("gate-ok", k.length + ":" + k.slice(-4)); } catch (e) {}
    root.classList.remove("gate-wait", "gate-lock");
    var b = document.getElementById("gate-box"); if (b) b.remove();
    // 폰에서 입력칸 때문에 확대된 화면을 원래 크기로 돌려놓기
    if (b) { var vp = document.querySelector('meta[name=viewport]'); if (vp) { var c0 = vp.content; vp.content = c0 + ", maximum-scale=1"; setTimeout(function () { vp.content = c0; }, 400); } }
  }
  function lock() {
    try { sessionStorage.removeItem("gate-ok"); } catch (e) {}
    var go = function () {
      root.classList.remove("gate-wait"); root.classList.add("gate-lock");
      if (document.getElementById("gate-box")) return;
      var box = document.createElement("div"); box.id = "gate-box";
      box.innerHTML = '<form class="c"><b>🔒 AI이현 전용이에요</b><span>이현님 관리 키가 있는 기기에서만 열려요.</span>' +
        '<input type="password" id="gate-key" placeholder="관리 키" autocomplete="current-password">' +
        '<button type="submit">열기</button><span class="e" id="gate-err"></span><a href="/">AI이현 홈으로</a></form>';
      document.body.appendChild(box);
      box.querySelector("form").onsubmit = function (e) {
        e.preventDefault();
        var k = box.querySelector("#gate-key").value.trim(); if (!k) return;
        box.querySelector("#gate-err").textContent = "확인하는 중…";
        check(k).then(function (j) {
          if (j.admin) { try { localStorage.setItem("ai-admin-key", k); } catch (e) {} pass(k); location.reload(); }
          else box.querySelector("#gate-err").textContent = j.down ? "서버에 닿지 못했어요. 잠시 뒤 다시 해 주세요." : "키가 맞지 않아요.";
        });
      };
    };
    if (document.body) go(); else document.addEventListener("DOMContentLoaded", go);
  }
  if (!key) { lock(); return; }
  check(key).then(function (j) {
    if (j.admin || (j.down && ok)) pass(key); else lock();
  });
})();
