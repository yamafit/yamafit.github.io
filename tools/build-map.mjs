// ホームの鳥瞰図の札（カテゴリとブランドの点数）を data/map.json に書き、index.html の札と点数も書きかえる。
//   node tools/build-map.mjs   ← products-daily.yml が毎日実行する
import fs from "node:fs";
const P = JSON.parse(fs.readFileSync("data/products.json", "utf8")).products;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
// カテゴリの数え方は js/find.js の TILES と同じ
const KINDS = [
  ["boots", "登山靴", (p) => p.category === "boots"],
  ["pack", "ザック", (p) => p.category === "pack"],
  ["wear", "ウェア", (p) => p.category === "wear"],
  ["down", "ダウン", (p) => ["wear", "rain"].includes(p.category) && /ダウン|\d{3,4}\s?FP/i.test(p.name) && !/パンツ|スカート|ボタンダウン/.test(p.name)],
  ["rain", "レインウェア", (p) => p.category === "rain"],
  ["gtx", "ゴアテックス", (p) => /gore|ゴア|gtx/i.test([p.name, p.waterproof, p.material].join(" "))],
  ["pants", "パンツ", (p) => p.category === "pants"],
  ["tent", "テント泊", (p) => p.category === "tent"],
  ["poles", "ポール", (p) => p.category === "poles"],
];
const kinds = KINDS.map(([key, label, f]) => ({ key, label, n: P.filter(f).length, href: `category.html?c=${key}` }));
const cnt = {};
for (const p of P) cnt[p.brand] = (cnt[p.brand] || 0) + 1;
// ブランドは地形を作ったときの並び（data/map-peaks.json）を守る。初回は点数の多い10社を、高い山が真ん中に来るように並べる
const peaks = fs.existsSync("data/map-peaks.json") ? JSON.parse(fs.readFileSync("data/map-peaks.json", "utf8")) : null;
let names = peaks ? peaks.brands.map((b) => b.key) : null;
if (!names) {
  const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([b]) => b);
  names = [];
  top.forEach((b, i) => (i % 2 ? names.push(b) : names.unshift(b)));
}
const brands = names.filter((b) => cnt[b]).map((b) => ({ key: b, label: b, n: cnt[b], href: `categories.html?b=${encodeURIComponent(b)}` }));
const map = { total: P.length, brandTotal: Object.keys(cnt).length, kinds, brands };
fs.writeFileSync("data/map.json", JSON.stringify(map, null, 1) + "\n");
// 「軽さと値段で見くらべる」の図：重さと価格の両方がわかる商品だけ
const plot = {};
for (const p of P) if (p.weight_g && p.price && p.category !== "poles") (plot[p.category] ||= []).push([p.id, p.brand, p.name, p.weight_g, p.price, p.ai_image || ""]);
fs.writeFileSync("data/plot.json", JSON.stringify(plot) + "\n");
// ホームの「今週のおすすめ」「きょうの2点」で使う商品だけ（products.json 全部を読まなくて済むように）
const want = new Set();
const feat = JSON.parse(fs.readFileSync("data/featured.json", "utf8")); (feat.weeks || []).slice(-4).forEach((w) => w.items.forEach((x) => want.add(x.id)));
const noon = JSON.parse(fs.readFileSync("data/noon-picks.json", "utf8")); Object.keys(noon).sort().slice(-5).forEach((d) => want.add(noon[d].id));
const pickF = (p) => ({ id: p.id, brand: p.brand, name: p.name, spec: p.spec, price: p.price, category: p.category, ai_image: p.ai_image, image: p.image, default_reason: p.default_reason });
fs.writeFileSync("data/home.json", JSON.stringify({ products: Object.fromEntries(P.filter((p) => want.has(p.id)).map((p) => [p.id, pickF(p)])) }) + "\n");
if (fs.existsSync("index.html")) {
  let h = fs.readFileSync("index.html", "utf8");
  h = h.replace(/<!--map-kinds-->[\s\S]*?<!--\/map-kinds-->/, `<!--map-kinds-->${kinds.map((k) => `<a class="fuda" data-key="${k.key}" href="${k.href}"><b>${esc(k.label)}</b><i>${k.n}</i></a>`).join("")}<!--/map-kinds-->`)
    .replace(/<!--map-brands-->[\s\S]*?<!--\/map-brands-->/, `<!--map-brands-->${brands.map((k) => `<a class="fuda" data-key="${esc(k.key)}" href="${esc(k.href)}"><b>${esc(k.label)}</b><i>${k.n}</i></a>`).join("")}<!--/map-brands-->`)
    .replace(/<!--total-->[\s\S]*?<!--\/total-->/g, `<!--total-->${P.length}<!--/total-->`)
    .replace(/<!--brand-total-->[\s\S]*?<!--\/brand-total-->/g, `<!--brand-total-->${Object.keys(cnt).length}<!--/brand-total-->`);
  fs.writeFileSync("index.html", h);
}
console.log(kinds.map((k) => k.label + k.n).join(" "), "/", brands.map((k) => k.label + k.n).join(" "));
