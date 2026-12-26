// 使い方: node tools/build-products.mjs（画像も含めるなら PRODUCT_IMAGES=1 node tools/build-products.mjs）   data/master/*.json → data/products.json（サイトが読む形）
import { iconOf } from "./icon-of.mjs";
import fs from "node:fs";
const out = [];
// 一覧や商品ページの先頭に出す、防水の短い表示（公式の記載から。読み取れないときは空）
const wpOf = (p) => {
  const w = String(p.waterproof || ""), all = [p.name, w, p.material].join(" "), no = /防水では(ない|なく)|完全防水ではない/.test([w, ...((p.evaluation || {}).cons || [])].join(" "));
  if (no) return /撥水|はっ水|DWR/i.test(w) ? "撥水" : ""; // 公式に「防水ではない」とあるものは、防水と出さない
  if (/gore|ゴア|gtx/i.test(all)) return /wind ?stopper|ウインドストッパー|ウィンドストッパー/i.test(all) && !/防水/.test(w) ? "防風" : "ゴアテックス";
  const m = [w, ...((p.evaluation || {}).pros || [])].join(" ").match(/耐水圧[^\d]{0,6}([\d,]{4,})\s*mm/); if (m) return `耐水圧${Number(m[1].replace(/,/g, "")).toLocaleString()}mm`;
  if (/防水(?!性?(の|は).{0,4}(ない|なし))|アウトドライ|outdry|ドライテック|H2No|エバーブレス/i.test(w)) return "防水";
  return /撥水|はっ水|DWR/i.test(w) ? "撥水" : "";
};

// ヒマラヤ・アルペンの商品ページ直リンク（作成者がA8.netで作ったリンク）。data/offers-override.json: { "<商品id>": { "himaraya": {"url":"商品ページ","affiliate_url":"A8のリンク"}, "alpen": {…} } }
const OVR = "data/offers-override.json";
const ovr = fs.existsSync(OVR) ? JSON.parse(fs.readFileSync(OVR, "utf8")) : {};
// 購入ボタンを出さない店（店で検索しても0件の商品）。data/hide-shops.json
const HIDE = fs.existsSync("data/hide-shops.json") ? JSON.parse(fs.readFileSync("data/hide-shops.json", "utf8")) : {};
// 今週の7選で作った記事の写真（AIで作成）を、その商品の写真として使う。
// data/product-images.json に記録し、記事が入れ替わっても消さない（新しい写真が来たら差し替える）。
const REG = "data/product-images.json";
const reg = fs.existsSync(REG) ? JSON.parse(fs.readFileSync(REG, "utf8")) : {};
const autoArts = fs.existsSync("content/auto-articles.json") ? JSON.parse(fs.readFileSync("content/auto-articles.json", "utf8")) : [];
for (const a of [...autoArts].sort((x, y) => x.date.localeCompare(y.date))) {
  if (!a.image || !fs.existsSync(a.image)) continue;
  for (const id of a.products || []) if (!reg[id] || reg[id].date < a.date || (reg[id].date === a.date && reg[id].article === a.slug)) reg[id] = { image: a.image, w: a.image_w || 1280, h: a.image_h || 1600, article: a.slug, date: a.date, alt: a.image_alt || "" };
}
fs.writeFileSync(REG, JSON.stringify(reg, null, 1) + "\n");
// 楽天市場の販売ページの画像（tools/fetch-rakuten-images.mjs が探して記録）。AIの写真が無い商品に使う
const RK = fs.existsSync("data/rakuten-images.json") ? JSON.parse(fs.readFileSync("data/rakuten-images.json", "utf8")) : {};
for (const f of fs.readdirSync("data/master").filter((x) => x.endsWith(".json")).sort()) {
  for (const p of JSON.parse(fs.readFileSync(`data/master/${f}`, "utf8").replace(/\uFFFDu/g, "㎡")).products) {
    const e = p.evaluation;
    const aff = (shop) => (p.offers.find((o) => o.shop === shop) || {}).affiliate_url || "";
    const parts = [];
    if (p.waterproof) parts.push(p.waterproof);
    if (p.weight_g) parts.push(`${p.weight_g}g${p.weight_note ? "（" + p.weight_note + "）" : ""}`);
    const icon = iconOf({ ...p, spec: parts.join("／") });
    out.push({
      id: p.id, category: p.category, brand: p.brand, name: p.name, gender: p.gender,
      spec: parts.join("／") || e.summary,
      price: p.price, capacity_l: p.capacity_l ?? null, weight_g: p.weight_g, weight_note: p.weight_note || null, material: p.material, waterproof: p.waterproof, wp: wpOf(p),
      warmth: p.warmth, size_note: p.size_note,
      season: e.season, features: e.pros, cons: e.cons, for_whom: (e.good_for || []).join("・"), not_for: (e.not_for || []).join("・"),
      terrain: (e.uses || []).filter((u) => ["low", "mid", "hut", "tent"].includes(u)), uses: e.uses,
      concerns: e.concerns, reasons: e.concern_reasons || {}, default_reason: e.summary, fit: e.fit || null,
      image: process.env.PRODUCT_IMAGES === "1" && p.image && p.image.ok !== false ? p.image.url : (RK[p.id] && RK[p.id].image) || "", // 公式画像の直リンクは権利確認ができるまで出さない（出すときは PRODUCT_IMAGES=1）。それまでは楽天の販売ページの画像
      image_src: !(process.env.PRODUCT_IMAGES === "1" && p.image && p.image.ok !== false) && RK[p.id] && RK[p.id].image ? "rakuten" : "",
      rakuten_url: (RK[p.id] && RK[p.id].image && RK[p.id].url) || "",
      ai_image: reg[p.id] && fs.existsSync(reg[p.id].image) ? reg[p.id].image : "", ai_article: reg[p.id] ? reg[p.id].article : "",
      icon, // 写真が無いときのイラスト（img/icon/<icon>.svg）
      sources: p.sources,
      offers: [...p.offers.filter((o) => !(ovr[p.id] && ovr[p.id][o.shop])).map((o) => ({ shop: o.shop, url: o.url, affiliate_url: o.affiliate_url || "", in_stock: o.in_stock, checked_at: o.checked_at })),
        ...Object.entries(ovr[p.id] || {}).map(([shop, o]) => ({ shop, url: o.url, affiliate_url: o.affiliate_url || "", in_stock: null, checked_at: o.checked_at || "" }))],
      ...(HIDE[p.id] ? { hide_shops: HIDE[p.id].shops } : {}),
      related: [],
      affiliate: { amazon: aff("amazon"), rakuten: aff("rakuten"), yahoo: aff("yahoo") },
    });
  }
}
fs.writeFileSync("data/products.json", JSON.stringify({ _note: "tools/build-products.mjs が data/master から作る。直接編集しない。", products: out }, null, 1));
// 1商品ずつの小さいデータ（data/item/<id>.json）。記事・商品ページは全部入りの products.json を読まずに、これだけを読む（2026-12-22）
fs.mkdirSync("data/item", { recursive: true });
const items = new Set(out.map((p) => `${p.id}.json`));
for (const f of fs.readdirSync("data/item")) if (!items.has(f)) fs.unlinkSync(`data/item/${f}`);
for (const p of out) {
  const f = `data/item/${p.id}.json`, t = JSON.stringify(p) + "\n";
  if (!fs.existsSync(f) || fs.readFileSync(f, "utf8") !== t) fs.writeFileSync(f, t);
}
console.log(`products.json: ${out.length}件`);
