// 월례회 발표 모드 오른쪽 칸 자료: SAVE 마감 리포트 + 세이브티커 인기글 TOP3 (노션 ZERO → 주식). 지금은 견본 이틀치(11/20·11/23)
(() => {
  const S = {
    days: [
      { d: "2026-11-20", w: "금", head: "AI 투매, 나스닥100 -5.61%", mood: -1,
        sum: "AI 투자 지속성 불안이 본격 투매로. 엔비디아 호실적·앤트로픽 상장이 오히려 차익 실현 계기가 됐고, S&P500·다우도 고점 대비 10% 넘게 빠져 조정 진입. VIX는 2025년 4월 이후 최고.",
        idx: [["S&P500", -3.70, "6,910.39"], ["나스닥100", -5.61, "25,028.98"], ["다우", -1.93, "48,147.33"], ["러셀2000", -2.76, "2,581.79"]],
        stk: [["엔비디아", -14], ["필라델피아 반도체", -11], ["앤트로픽", -8.5]],
        mac: [["미 10년물", "5.050 → 4.950", -1], ["미 2년물", "4.768 → 4.649", -1], ["달러 인덱스", "103.928 → 103.840", -1], ["WTI", "83.16 → 83.62", 1]],
        eco: ["미시간대 소비자심리 51.5 (예상 51.6)", "미시간대 기대인플레 3.7% (예상 4.2%)"],
        q: [["앤 밀레티", "올스프링", 0, "AI뿐 아니라 금리·경기 전반에도 의구심, 모든 우려가 한꺼번에 맞물리고 있다"], ["조지프 데이비스", "뱅가드", 0, "AI가 혁신적이어도 지금의 주도주가 계속 최고의 투자처로 남는 건 아니다"], ["마크 해킷", "네이션와이드", 1, "본격 투매는 오히려 긍정적 전환점, 연말 더 지속 가능한 상승의 기반이 될 수 있다"]],
        top: { d: "11/21", list: [["(카더라) 미 SEC, 엔비디아 회계 문제 조사", 40383, "엔비디아"], ["📌 11월 4주 차 주요 일정", 25763, ""], ["트럼프 대통령 언론 브리핑 (요약)", 20933, ""]] } },
      { d: "2026-11-23", w: "월", head: "젠슨 황 복귀, 나스닥100 +6.86%", mood: 1,
        sum: "엔비디아 이사회가 사임 11일 만에 젠슨 황을 CEO로 복귀시키며 2025년 4월 이후 최대 랠리. 트럼프는 이사회를 직접 설득했다고 밝힘. 다만 조사·회계 우려는 남아 있고 12월 3일 상원 청문회 예정.",
        idx: [["S&P500", 4.73, "7,237.17"], ["나스닥100", 6.86, "26,746.10"], ["다우", 3.01, "49,595.31"], ["러셀2000", 3.40, "2,669.66"]],
        stk: [["엔비디아", 31], ["코어위브", 22], ["마이크론", 19], ["필라델피아 반도체", 14], ["AMD", 7], ["앤트로픽", -1.4]],
        mac: [["미 10년물", "4.950 → 4.942", -1], ["미 2년물", "4.649 → 4.692", 1], ["달러 인덱스", "103.840 → 104.354", 1], ["WTI", "83.62 → 80.25", -1], ["금", "3,515.9 → 3,634.0", 1]],
        eco: ["S&P글로벌 서비스업 PMI 54.7 (예상 55.5)", "엔비디아 하루 시총 +9,520억 달러 (역대 최대)"],
        q: [["호세 토레스", "인터랙티브 브로커스", 1, "황 복귀로 기술 산업 성장이 견조하게 이어질 거란 확신이 커진다"], ["스콧 래드너", "호라이즌", 0, "예상 못 한 복귀로 흐름 예측이 매우 어려워졌다, 오를 때도 순식간"], ["제프 부크바인더", "LPL 파이낸셜", 0, "S&P500이 7,000선 부근에서 안정되면 비중 확대 고려, 지금은 유지"], ["데니스 딕", "트리플 D 트레이딩", -1, "조사는 진행 중이고 회계 우려도 남았다, 패닉 바잉 같은 느낌"]],
        top: { d: "11/23", list: [["젠슨 황, 엔비디아 CEO 복귀… 이사회 만장일치", 51531, "엔비디아"], ["엔비디아, 황 CEO 복귀 공식 발표", 44185, "엔비디아"], ["트럼프, 이란 간접 협상… 합의 없으면 새해 이후 타격", 32077, ""]] } },
    ],
  };
  const pc = (v) => `${v > 0 ? "+" : ""}${v}%`, cl = (v) => (v > 0 ? "up" : v < 0 ? "down" : "");
  const bar = (v, mx) => `<i style="width:${Math.min(100, (Math.abs(v) / mx) * 100)}%"></i>`;
  const by = (d) => S.days.find((x) => x.d === d);
  // 발표 모드 오른쪽 칸들: 그날 SAVE 마감 리포트 · 인기글 TOP3 · 전문가 온도계 · 퀴즈
  const none = `<p class="note">이날 자료는 아직 없어요. (견본: 11/20·11/23)</p>`;
  const brief = (d) => { const x = by(d); if (!x) return none;
    return `<div class="mf-hd"><b class="${x.mood > 0 ? "up" : "down"}">${x.head}</b></div><p class="mf-sum">${x.sum}</p>
    <div class="mf-bars">${x.idx.map(([n, v, c]) => `<div><span>${n}</span><div class="mf-b ${cl(v)}">${bar(v, 8)}</div><b class="${cl(v)}">${pc(v)}</b><small>${c}</small></div>`).join("")}</div>
    <div class="mf-bars">${x.stk.map(([n, v]) => `<div><span>${n}</span><div class="mf-b ${cl(v)}">${bar(v, 32)}</div><b class="${cl(v)}">${pc(v)}</b><small></small></div>`).join("")}</div>
    <div class="mf-chips">${x.mac.map(([n, t, s]) => `<span class="chip">${n} <b class="${s > 0 ? "up" : "down"}">${s > 0 ? "▲" : "▼"}</b> <small>${t}</small></span>`).join("")}</div>
    <div class="mf-chips">${x.eco.map((t) => `<span class="chip">📊 ${t}</span>`).join("")}</div><p class="note" style="margin:6px 0 0">SAVE 마감 리포트 (세이브티커)</p>`; };
  const top = (d) => { const x = by(d); if (!x) return none; const mx = Math.max(...x.top.list.map((t) => t[1]));
    return `<p class="note" style="margin:0 0 6px">세이브티커 조회수 TOP 3 · ${x.top.d}</p><div class="mf-heat">${x.top.list.map(([t, v, s], i) => `<div class="mf-hr"><b class="mf-rk">${i + 1}</b><div class="mf-hb"><i style="width:${(v / mx) * 100}%"></i><span>${t}</span></div><b>${v.toLocaleString()}</b>${s ? `<span class="chip">${s}</span>` : ""}</div>`).join("")}</div>`; };
  const talk = (d) => { const x = by(d); if (!x) return none;
    return `<div class="mf-th">${[[1, "🙂 낙관"], [0, "😐 신중"], [-1, "😟 걱정"]].map(([k, lb]) => `<div><small>${lb}</small>${x.q.filter((y) => y[2] === k).map(([n, o, , t]) => `<p><b>${n}</b> <small>${o}</small><br>“${t}”</p>`).join("") || `<p class="note">-</p>`}</div>`).join("")}</div>`; };
  const QZ = { "2026-11-20": [["나스닥100은 하루에 얼마나 빠졌을까?", ["-2.1%", "-3.7%", "-5.61%"], 2], ["엔비디아는?", ["-4%", "-9%", "-14%"], 2], ["미 10년물 금리는?", ["올랐다", "내렸다"], 1]],
    "2026-11-23": [["엔비디아 하루 상승률은?", ["+9%", "+19%", "+31%"], 2], ["젠슨 황 복귀는 사임 며칠 만?", ["3일", "11일", "30일"], 1], ["같은 날 앤트로픽은?", ["올랐다", "내렸다"], 1]] };
  const quiz = (d) => { const L = QZ[d]; if (!L) return none;
    return `<div class="mf-qz">${L.map(([q, os, a], i) => `<div class="mf-q"><b>Q${i + 1}. ${q}</b><div>${os.map((o, k) => `<button type="button" class="pill" data-mfq="${k}|${a}">${o}</button>`).join("")}</div></div>`).join("")}</div>`; };
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-mfq]"); if (!b) return; const [k, a] = b.dataset.mfq.split("|").map(Number); b.parentElement.querySelectorAll("button").forEach((x, j) => { x.classList.toggle("ok", j === a); x.classList.toggle("no", j === k && k !== a); }); });
  window.MONFMT = { days: S.days.map((x) => x.d), has: (d) => !!by(d), brief, top, talk, quiz };
})();
