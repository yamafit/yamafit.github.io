// 使い方: RAKUTEN_APP_ID=… RAKUTEN_ACCESS_KEY=… node tools/fetch-rakuten-images.mjs [最大件数]
// 写真の無い商品（AIの写真が無いもの）を、楽天市場の商品検索APIで探し、販売ページの画像とURLを data/rakuten-images.json に記録する。
// build-products.mjs がこれを読み、products.json の image（画像）と rakuten_url（楽天の商品ページ）に入れる。
// ・型番（商品IDの数字部分）が商品名に入っている販売ページを最優先。無ければ「ブランド名＋商品名の言葉の大半が一致」するものだけを使う（違う商品の写真を出さないため）。
// ・見つからなかった商品も記録し、14日たつまで探し直さない。見つかった商品は60日ごとに探し直す（売り切れ・ページ削除に備える）。
// ・楽天ウェブサービスの新API（2026年〜）：openapi.rakuten.co.jp、applicationId と accessKey が必要。アプリに登録したサイトURLを Referer で送る。
import fs from "node:fs";

const APP = process.env.RAKUTEN_APP_ID, KEY = process.env.RAKUTEN_ACCESS_KEY;
const REFERER = process.env.RAKUTEN_REFERER || "https://yamafit.github.io/";
if (!APP || !KEY) { console.log("RAKUTEN_APP_ID と RAKUTEN_ACCESS_KEY が未設定のため、何もしません。"); process.exit(0); }
const MAX = Number(process.argv[2] || 400);
const API = "https://openapi.rakuten.co.jp/ichibams/api/IchibaItem/Search/20260701";
const REG = "data/rakuten-images.json";
const reg = fs.existsSync(REG) ? JSON.parse(fs.readFileSync(REG, "utf8")) : {};
const products = JSON.parse(fs.readFileSync("data/products.json", "utf8")).products;
const brands = fs.existsSync("data/brands.json") ? JSON.parse(fs.readFileSync("data/brands.json", "utf8")).brands : [];
const aliases = Object.fromEntries(brands.map((b) => [b.name, [b.name, ...(b.aliases || [])]]));
// brands.json に無い／表記ゆれの多いブランドの補い
const EXTRA = { "アークテリクス": ["ARC'TERYX", "ARCTERYX", "アークテリクス"], "ミレー": ["MILLET", "ミレー"], "ザ・ノース・フェイス": ["THE NORTH FACE", "ノースフェイス"], "エルエルビーン": ["L.L.Bean", "LLBean", "エルエルビーン"], "ヘリーハンセン": ["HELLY HANSEN", "ヘリーハンセン"], "マウンテンハードウェア": ["Mountain Hardwear", "マウンテンハードウェア"], "ワイルドシングス": ["WILD THINGS", "ワイルドシングス"], "スノーピーク": ["snow peak", "スノーピーク"] };
for (const [k, v] of Object.entries(EXTRA)) aliases[k] = [...new Set([...(aliases[k] || [k]), ...v])];

const norm = (s) => String(s || "").normalize("NFKC").toLowerCase().replace(/[\s・\-ー_'’.／/()（）【】\[\]「」]/g, "");
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const days = (d) => (Date.parse(today) - Date.parse(d)) / 864e5;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const GENDER_WORDS = /(メンズ|ウィメンズ|レディース|ユニセックス|Men's|Women's|M|W)$/i;

// 型番：商品IDのブランド名より後ろ（例 millet-mis01334 → MIS01334、montbell-1101659 → 1101659）。数字4桁以上を含むものだけ
const codeOf = (p) => { const c = p.id.split("-").slice(1).join(""); return /\d{4,}/.test(c) ? c : ""; };
const nameWords = (p) => p.name.normalize("NFKC").replace(/[（(][^）)]*[）)]/g, " ").split(/[\s　・／/]+/).map((w) => w.replace(GENDER_WORDS, "")).filter((w) => w.length >= 2);
const hasBrand = (p, title) => (aliases[p.brand] || [p.brand]).some((a) => norm(title).includes(norm(a)));
const wrongGender = (p, title) => {
  const w = /ウィメンズ|レディース|women'?s/i.test(title);
  const m = /メンズ|men'?s|ユニセックス|男女兼用/i.test(title.replace(/ウィメンズ|women'?s/gi, ""));
  return (p.gender === "mens" && w && !m) || (p.gender === "womens" && m && !w);
};

async function search(keyword) {
  const u = new URL(API);
  Object.entries({ applicationId: APP, accessKey: KEY, keyword, hits: "15", imageFlag: "1", availability: "1", format: "json", formatVersion: "2" }).forEach(([k, v]) => u.searchParams.set(k, v));
  for (let i = 0; i < 3; i++) {
    const r = await fetch(u, { headers: { Referer: REFERER, Origin: REFERER.replace(/\/$/, ""), accessKey: KEY } });
    if (r.status === 429) { await sleep(3000 * (i + 1)); continue; }
    if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
    return (await r.json()).items || [];
  }
  return [];
}
const bigImg = (u) => String(u || "").replace(/\?_ex=\d+x\d+/, "?_ex=400x400");

function pick(p, items, how) {
  const code = norm(codeOf(p));
  const words = nameWords(p).map(norm);
  let best = null;
  for (const it of items) {
    const t = it.itemName || "";
    if (!(it.mediumImageUrls || []).length) continue;
    if (!hasBrand(p, t) || wrongGender(p, t)) continue;
    const nt = norm(t);
    if (code && nt.includes(code)) return { it, match: "code" };
    if (how !== "name" || !words.length) continue;
    // 同じシリーズの別モデル（SL・SV・LT など）を避ける：商品名に無い型式の記号が販売ページ名にあれば使わない
    const pn = p.name.normalize("NFKC").toUpperCase();
    const extra = (t.normalize("NFKC").toUpperCase().match(/(?<![A-Z])(SL|SV|LT|MX|AR|FL|LW|UL|XT|PRO|DX|EX|ST)(?![A-Z])/g) || []).filter((x) => !pn.includes(x));
    if (extra.length) continue;
    const hit = words.filter((w) => nt.includes(w)).length / words.length;
    if (hit >= 0.75 && (!best || hit > best.hit)) best = { it, match: "name", hit };
  }
  return best;
}

let tried = 0, found = 0, errors = 0;
const targets = products.filter((p) => !p.ai_image).filter((p) => {
  const r = reg[p.id];
  return !r || (r.image ? days(r.checked) >= 60 : days(r.checked) >= 14);
}).sort((a, b) => (reg[a.id] ? 1 : 0) - (reg[b.id] ? 1 : 0));
console.log(`対象 ${targets.length}件（今回は最大 ${MAX}件）`);
for (const p of targets.slice(0, MAX)) {
  tried++;
  const brandWord = (aliases[p.brand] || [p.brand])[0];
  const base = p.name.normalize("NFKC").replace(/[（(][^）)]*[）)]/g, " ").replace(/\s+/g, " ").trim();
  try {
    let got = null;
    const code = codeOf(p);
    if (code) { got = pick(p, await search(`${brandWord} ${code}`), "code"); await sleep(1100); }
    if (!got) { got = pick(p, await search(`${brandWord} ${base}`.slice(0, 120)), "name"); await sleep(1100); }
    if (got) {
      found++;
      reg[p.id] = { image: bigImg(got.it.mediumImageUrls[0]), url: got.it.itemUrl, title: got.it.itemName.slice(0, 120), shop: got.it.shopName, price: got.it.itemPrice, match: got.match, checked: today };
    } else reg[p.id] = { image: "", checked: today };
  } catch (e) {
    errors++;
    console.log(`× ${p.id}: ${e.message}`);
    if (errors >= 5 && found === 0) { console.log("エラーが続くので止めます（キー・登録したサイトURLを確認してください）"); break; }
    await sleep(2000);
  }
  if (tried % 25 === 0) { fs.writeFileSync(REG, JSON.stringify(reg, null, 1) + "\n"); console.log(`… ${tried}件 見つかった ${found}件`); }
}
fs.writeFileSync(REG, JSON.stringify(reg, null, 1) + "\n");
console.log(`探した ${tried}件／見つかった ${found}件／エラー ${errors}件。写真のある商品（楽天）: ${Object.values(reg).filter((r) => r.image).length}件`);
