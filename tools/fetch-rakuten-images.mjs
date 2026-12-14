// 画像がまだない商品について、楽天市場（楽天ウェブサービスの商品検索API）から同じ商品を探し、商品画像と商品ページを記録する。
// 使い方: RAKUTEN_APP_ID=... [RAKUTEN_ACCESS_KEY=...] [LIMIT=300] node tools/fetch-rakuten-images.mjs
//   → data/rakuten-images.json（build-products.mjs が products.json の rakuten_image に入れる）
// 同じ商品だと確かめられたものだけを使う：型番が商品名に入っている、または「ブランド名＋商品名」がそろっていて、価格が近いもの。
// 見つからなかった商品は 14 日あけてから探し直す。
import fs from "node:fs";

const APP_ID = process.env.RAKUTEN_APP_ID;
const ACCESS_KEY = process.env.RAKUTEN_ACCESS_KEY || "";
if (!APP_ID) { console.log("RAKUTEN_APP_ID が未設定のため、楽天の画像は取得しません。"); process.exit(0); }
const LIMIT = Number(process.env.LIMIT || 300);
const RETRY_DAYS = 14;
const OUT = "data/rakuten-images.json";
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);

const products = JSON.parse(fs.readFileSync("data/products.json", "utf8")).products;
const brands = JSON.parse(fs.readFileSync("data/brands.json", "utf8")).brands;
const reg = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};

const norm = (s) => String(s || "").normalize("NFKC").toLowerCase().replace(/[\s・･\-_/'’"“”()（）［］\[\]【】.,、。:：]/g, "");
// 性別・サイズなどの言葉は、楽天の商品名で書き方がばらばらなので比べるときは外す
const STRIP = /(men's|mens|women's|womens|wmn|wmns|メンズ|ウィメンズ|レディース|ユニセックス|w's|m's)/gi;
const aliasesOf = (brand) => {
  const b = brands.find((x) => x.name === brand);
  return [brand, ...((b && b.aliases) || [])].map(norm).filter((a) => a.length >= 2);
};
// 商品id の後ろ側（例: montbell-1128724 → 1128724）が型番らしければ使う
const modelOf = (p) => {
  const code = p.id.split("-").slice(1).join("-");
  return /\d/.test(code) && !code.includes("-") && code.length >= 5 ? norm(code) : "";
};

const endpoint = ACCESS_KEY
  ? "https://openapi.rakuten.co.jp/ichibams/api/IchibaItem/Search/20220601"
  : "https://app.rakuten.co.jp/services/api/IchibaItem/Search/20220601";
const search = async (keyword) => {
  const u = new URL(endpoint);
  Object.entries({ applicationId: APP_ID, keyword, hits: 20, imageFlag: 1, availability: 0, format: "json", formatVersion: 2 })
    .forEach(([k, v]) => u.searchParams.set(k, v));
  if (ACCESS_KEY) u.searchParams.set("accessKey", ACCESS_KEY);
  for (let i = 0; i < 3; i++) {
    const r = await fetch(u, { headers: { Referer: "https://yamafit.github.io/", Origin: "https://yamafit.github.io" } });
    if (r.status === 429) { await new Promise((ok) => setTimeout(ok, 3000)); continue; }
    if (r.status === 404) return []; // 該当なし
    if (!r.ok) throw new Error(`楽天API ${r.status}: ${(await r.text()).slice(0, 200)}`);
    return (await r.json()).Items || [];
  }
  return [];
};

const pick = (p, items) => {
  const al = aliasesOf(p.brand), model = modelOf(p);
  const name = norm(p.name.replace(STRIP, ""));
  for (const it of items) {
    const t = norm(it.itemName.replace(STRIP, ""));
    if (/中古|used|ジャンク|レンタル/i.test(it.itemName)) continue;
    if (!(it.mediumImageUrls || []).length) continue;
    if (p.price && it.itemPrice && (it.itemPrice < p.price * 0.5 || it.itemPrice > p.price * 1.6)) continue; // 付属品・まとめ売りを外す
    const byModel = model && t.includes(model);
    const byName = name.length >= 3 && t.includes(name) && al.some((a) => t.includes(a));
    if (byModel || byName) return it;
  }
  return null;
};

const due = products.filter((p) => !p.ai_image && !(reg[p.id] && (reg[p.id].src || (Date.parse(today) - Date.parse(reg[p.id].checked)) / 864e5 < RETRY_DAYS)));
console.log(`画像がない商品のうち、今回探すもの: ${Math.min(due.length, LIMIT)}件（対象 ${due.length}件）`);
let found = 0, n = 0;
for (const p of due.slice(0, LIMIT)) {
  n++;
  try {
    let it = pick(p, await search(`${p.brand} ${p.name}`));
    await new Promise((ok) => setTimeout(ok, 1100)); // 1秒に1回まで
    const model = modelOf(p);
    if (!it && model) { it = pick(p, await search(`${p.brand} ${p.id.split("-").slice(1).join("-")}`)); await new Promise((ok) => setTimeout(ok, 1100)); }
    if (it) {
      const img = String(it.mediumImageUrls[0]).replace(/\?_ex=\d+x\d+/, "") + "?_ex=400x400";
      reg[p.id] = { src: img, url: it.itemUrl, shop: it.shopName, item: it.itemName.slice(0, 120), price: it.itemPrice, checked: today };
      found++;
    } else reg[p.id] = { checked: today };
  } catch (e) {
    console.log(`${p.id}: ${e.message}`);
    if (/\b(400|401|403)\b/.test(e.message)) break; // キーの設定ミスは続けても無駄
  }
  if (n % 50 === 0) { fs.writeFileSync(OUT, JSON.stringify(reg, null, 1) + "\n"); console.log(`${n}件 調べた（見つかった ${found}件）`); }
}
fs.writeFileSync(OUT, JSON.stringify(reg, null, 1) + "\n");
console.log(`楽天の画像: 今回 ${found}件 見つかった／${n}件 調べた。記録 ${Object.values(reg).filter((x) => x.src).length}件`);
