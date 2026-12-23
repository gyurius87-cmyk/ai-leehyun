// 모의투자 개인 링크 미리보기 그림(1200×630) 만들기
// 쓰는 법: node tools/paper-og.cjs <op=paper 결과 json>  → public/programs/stock/paper/og/<id>.jpg + og.jpg
const fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const root = path.join(__dirname, ".."), html = fs.readFileSync(path.join(root, "public/programs/stock/paper/index.html"), "utf8");
const grab = (name) => { const i = html.indexOf(name); let j = html.indexOf("\n}", i); if (name.startsWith("const")) j = html.indexOf("};", i) + 2; else j += 2; return html.slice(i, j); };
const code = [grab("const PXB"), grab("const PXS"), grab("function pix(")].join("\n");
const list = JSON.parse(fs.readFileSync(process.argv[2], "utf8")).list.filter((p) => !p.bot);
const out = path.join(root, "public/programs/stock/paper/og");
const card = (name, sex, sub) => `<html><head><style>
@font-face{font-family:K,"DejaVu Sans",sans-serif;src:url(file://${root}/fonts/ko-700.ttf)} @font-face{font-family:K4;src:url(file://${root}/fonts/ko-400.ttf)}
body{margin:0;width:1200px;height:630px;background:linear-gradient(135deg,#fff8e1,#ffe8cc 60%,#ffd8a8);font-family:K,"DejaVu Sans",sans-serif;display:flex;align-items:center;gap:56px;padding:0 90px;box-sizing:border-box;overflow:hidden;position:relative}
.ch{flex:none;background:#fff;border-radius:40px;box-shadow:0 12px 0 #e8590c22;padding:26px 34px}
h1{font-size:${name.length > 5 ? 70 : 84}px;margin:0 0 6px;color:#1c2027;letter-spacing:-2px} h1 small{display:block;font-size:46px;color:#e8590c;letter-spacing:-1px;margin-top:6px}
p{font-family:K4,"DejaVu Sans",sans-serif;font-size:32px;color:#4b5360;margin:22px 0 0}
.bars{position:absolute;right:60px;bottom:0;display:flex;gap:14px;align-items:flex-end;opacity:.28}.bars i{width:34px;background:#e03131;border-radius:6px 6px 0 0}.bars i:nth-child(3n){background:#1c7ed6}
</style></head><body><div class="bars">${[60, 95, 70, 130, 110, 170, 150, 210].map((h) => `<i style="height:${h}px"></i>`).join("")}</div>
<div class="ch">${pix(sex, "bal", 210)}</div><div><h1>${name}<small>📈 모의투자</small></h1><p>${sub}</p></div></body></html>`;
const money = (v) => v >= 1e8 ? (v / 1e8).toLocaleString() + "억원" : Math.round(v / 1e4).toLocaleString() + "만원";
eval(code.replace("const PXB", "var PXB").replace("const PXS", "var PXS")); // pix() 그대로 가져와 같은 캐릭터
(async () => {
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1200, height: 630 } });
  const shot = async (h, f) => { await pg.setContent(h); await pg.waitForTimeout(150); await pg.screenshot({ path: path.join(out, f), type: "jpeg", quality: 86 }); };
  for (const p of list) await shot(card(p.name + "님의", p.sex, `가상의 돈 ${money(p.cash || 1e7)} · 진짜 주가로 투자`), p.id + ".jpg");
  await shot(card("우리끼리", "f", "가상의 돈 · 진짜 주가로 투자"), "og.jpg");
  await b.close(); console.log(list.length + 1, "장");
})();
