// ホームの「種類」の台と一覧の点数を index.html に書き、見くらべる図などのデータ（data/plot.json・home.json）を作る。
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
// ホームで横に送れる種類（img/top/<key>.webp：運営者の商品画像から切り抜いたもの。幅・高さ・写っている商品）
const STAGE = [
  ["boots", 706, 490, "キャラバン グランドキング GK85"], ["pack", 339, 744, "マウンテンハードウェア スクランブラー35"], ["rain", 494, 571, "モンベル ストームクルーザー ジャケット"],
  ["down", 563, 672, "モンベル ライトアルパイン ダウンパーカ"], ["wear", 444, 579, "アークテリクス アトム フーディ"], ["gtx", 612, 801, "アークテリクス スペーロ SV ジャケット"],
];
const GO = '<span class="go" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8h10M8.500 3.500 13 8l-4.500 4.500"/></svg></span>';
const cnt = {};
for (const p of P) cnt[p.brand] = (cnt[p.brand] || 0) + 1;
const brands = Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([b, n]) => ({ key: b, label: b, n, href: `categories.html?b=${encodeURIComponent(b)}` }));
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
  h = h.replace(/<!--map-stage-->[\s\S]*?<!--\/map-stage-->/, `<!--map-stage-->${STAGE.map(([key, w, hh, alt], i) => { const k = kinds.find((x) => x.key === key); return `<a class="gear" data-key="${key}" href="${k.href}"><span class="gear-img"><img src="img/top/${key}.webp" alt="${esc(alt)}" width="${w}" height="${hh}"${i > 1 ? ' loading="lazy"' : ""}></span><span class="gear-t"><b>${esc(k.label)}</b><i>${k.n}点</i>${GO}</span></a>`; }).join("")}<!--/map-stage-->`)
    .replace(/<!--map-kinds-->[\s\S]*?<!--\/map-kinds-->/, `<!--map-kinds-->${kinds.map((k) => `<a class="kind" href="${k.href}">${esc(k.label)}<i>${k.n}</i></a>`).join("")}<!--/map-kinds-->`)
    .replace(/<!--total-->[\s\S]*?<!--\/total-->/g, `<!--total-->${P.length}<!--/total-->`)
    .replace(/<!--brand-total-->[\s\S]*?<!--\/brand-total-->/g, `<!--brand-total-->${Object.keys(cnt).length}<!--/brand-total-->`);
  fs.writeFileSync("index.html", h);
}
console.log(kinds.map((k) => k.label + k.n).join(" "), "/ ブランド", brands.length);
