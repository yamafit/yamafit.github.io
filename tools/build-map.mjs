// ホームの「種類」の台と一覧の点数を index.html に書き、軽いデータ（data/list/・find.json・home.json）を作る。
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
// ── 種類ごとの軽い一覧（data/list/<種類>.json）。category.html はこれだけを読む（全部入りの products.json は重いので読まない）
const isGtx = (p) => /gore|ゴア|gtx/i.test([p.name, p.waterproof, p.material].join(" "));
const DOWN_FILL = /CLEAN ?DOWN|ダウン\d+％|ダウン（|フィルパワー|\d{3,4}\s?FP|ダックダウン|グースダウン|EXダウン/i;
const isDown = (p) => ["wear", "rain"].includes(p.category) && !/パンツ|スカート|スリーピング|シュラフ|ブーティ|ソックス|インナーシーツ|ボタンダウン/i.test(p.name)
  && (/ダウン|\bdown\b|\d{3,4}\s?FP/i.test(p.name) || DOWN_FILL.test([p.warmth, p.material].join(" ")));
const byId = Object.fromEntries(P.map((p) => [p.id, p]));
const out = (p) => { const k = (p.offers || []).filter((o) => o.in_stock !== null && o.in_stock !== undefined); return k.length > 0 && k.every((o) => o.in_stock === false); };
const slim = (p) => ({ id: p.id, category: p.category, brand: p.brand, name: p.name, gender: p.gender, price: p.price, weight_g: p.weight_g, capacity_l: p.capacity_l, wp: p.wp, icon: p.icon, ai_image: p.ai_image, image: p.image, ...(out(p) ? { out: 1 } : {}) });
// 「迷ったら、この3つ」（data/picks.json）。在庫なし・掲載終了なら次の候補にする
const PK = JSON.parse(fs.readFileSync("data/picks.json", "utf8")), picks = {};
for (const [k, v] of Object.entries(PK)) if (typeof v === "object") {
  picks[k] = {};
  for (const g of ["m", "w"]) picks[k][g] = (v[g] || []).map((s) => { const i = s.ids.findIndex((id) => byId[id] && byId[id].price && !out(byId[id])); if (i < 0) console.log(`！picks ${k}/${g}「${s.label}」に出せる商品がありません（data/picks.json を直す）`); return i < 0 ? null : { label: s.label, why: s.why[i], p: slim(byId[s.ids[i]]) }; }).filter(Boolean);
}
const REC = fs.existsSync("data/recommendations.json") ? JSON.parse(fs.readFileSync("data/recommendations.json", "utf8")).categories || {} : {};
const rec = {}; Object.values(REC).flat().forEach((x, i) => { rec[x.id] ??= i; });
const shot = fs.existsSync("data/product-images.json") ? JSON.parse(fs.readFileSync("data/product-images.json", "utf8")) : {};
const LISTS = { boots: (p) => p.category === "boots", pack: (p) => p.category === "pack", wear: (p) => p.category === "wear", rain: (p) => p.category === "rain", pants: (p) => p.category === "pants", tent: (p) => p.category === "tent", poles: (p) => p.category === "poles", down: isDown, gtx: isGtx };
fs.mkdirSync("data/list", { recursive: true });
for (const [k, f] of Object.entries(LISTS)) {
  const pickIds = Object.values(picks[k] || {}).flat().map((x) => x.p.id);
  const brandRank = (p) => (p.brand === "ザ・ノース・フェイス" ? 0 : p.brand === "モンベル" ? 1 : 2); // ダウンはノース・フェイス→モンベルを先に
  const key = (p) => [out(p) ? 1 : 0, k === "down" ? brandRank(p) : 0, pickIds.includes(p.id) ? 0 : 1, rec[p.id] ?? 1e6];
  const items = P.filter(f).sort((a, b) => { const x = key(a), y = key(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i]; return ((shot[b.id] || {}).date || "").localeCompare((shot[a.id] || {}).date || ""); });
  fs.writeFileSync(`data/list/${k}.json`, JSON.stringify({ picks: picks[k] || null, items: items.map(slim) }) + "\n");
}
// 検索用の軽いデータ（ホームの検索。js/items.js）
fs.writeFileSync("data/find.json", JSON.stringify(P.map((p) => ({ ...slim(p), t: [p.spec, p.for_whom, ...(p.features || [])].join(" ").replace(/（公式記載）/g, "").slice(0, 160) }))) + "\n");
if (fs.existsSync("data/plot.json")) fs.unlinkSync("data/plot.json");
// ホームの「今週のおすすめ」「きょうの2点」で使う商品だけ（products.json 全部を読まなくて済むように）
const want = new Set();
const feat = JSON.parse(fs.readFileSync("data/featured.json", "utf8")); (feat.weeks || []).slice(-4).forEach((w) => w.items.forEach((x) => want.add(x.id)));
const noon = JSON.parse(fs.readFileSync("data/noon-picks.json", "utf8")); Object.keys(noon).sort().slice(-5).forEach((d) => want.add(noon[d].id));
JSON.parse(fs.readFileSync("data/articles.json", "utf8")).filter((a) => a.week && a.pid).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12).forEach((a) => want.add(a.pid));
const pickF = (p) => ({ id: p.id, brand: p.brand, name: p.name, spec: p.spec, price: p.price, category: p.category, icon: p.icon, weight_g: p.weight_g, capacity_l: p.capacity_l, wp: p.wp, ai_image: p.ai_image, image: p.image, default_reason: p.default_reason });
fs.writeFileSync("data/home.json", JSON.stringify({ picks: Object.fromEntries(["boots", "pack", "rain", "down"].map((k) => [k, picks[k]])), products: Object.fromEntries(P.filter((p) => want.has(p.id)).map((p) => [p.id, pickF(p)])) }) + "\n");
if (fs.existsSync("index.html")) {
  let h = fs.readFileSync("index.html", "utf8");
  h = h.replace(/<!--map-stage-->[\s\S]*?<!--\/map-stage-->/, `<!--map-stage-->${STAGE.map(([key, w, hh, alt], i) => { const k = kinds.find((x) => x.key === key); return `<a class="gear" data-key="${key}" href="${k.href}"><span class="gear-img"><img src="img/top/${key}.webp" alt="${esc(alt)}" width="${w}" height="${hh}"${i > 1 ? ' loading="lazy"' : ""}></span><span class="gear-t"><b>${esc(k.label)}を見る</b>${GO}</span></a>`; }).join("")}<!--/map-stage-->`)
    .replace(/<!--map-kinds-->[\s\S]*?<!--\/map-kinds-->/, `<!--map-kinds-->${kinds.map((k) => `<a class="kind" href="${k.href}">${esc(k.label)}</a>`).join("")}<!--/map-kinds-->`)
    .replace(/<!--total-->[\s\S]*?<!--\/total-->/g, `<!--total-->${P.length}<!--/total-->`)
    .replace(/<!--brand-total-->[\s\S]*?<!--\/brand-total-->/g, `<!--brand-total-->${Object.keys(cnt).length}<!--/brand-total-->`);
  fs.writeFileSync("index.html", h);
}
console.log(kinds.map((k) => k.label + k.n).join(" "), "/ ブランド", brands.length);
