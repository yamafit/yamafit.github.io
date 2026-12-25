// 使い方: node tools/build-a8-issued.mjs 発行済みのファイル.jsonl（または tools/a8-issue の report が出す 発行済み.csv）
// A8の画面で発行したコード（tools/a8-issue が保存した issued.jsonl）から、サイトで使うリンクを data/a8-issued.json に書き出す。
// コードの href と計測画像の src は、発行されたものを1文字も変えずに取り出す。
// 入れるのは「今のサイトの同じ商品・同じ飛び先」と合うものだけ。合わないものは入れずに理由を出す。
import fs from "node:fs";
import { verify, buildQueue, expectedA8mat } from "./a8-issue/a8-issue.mjs";

const file = process.argv[2];
if (!file) { console.log("使い方: node tools/build-a8-issued.mjs 発行済みのファイル.jsonl"); process.exit(1); }
const exp = expectedA8mat();
const queue = new Map(buildQueue().map((it) => [`${it.shop}|${it.dest}`, it]));
// 今のサイトの組み立て（js/site.js）。発行されたリンクと同じかを見る
const src = fs.readFileSync("js/site.js", "utf8");
const pick = (re) => { const m = src.match(re); return m ? (0, eval)(m[1]) : null; };
const siteLink = {
  rakuten: pick(/rakutenLink:\s*(\(dest\)\s*=>\s*\{[\s\S]*?\n\s*\}),/),
  himaraya: pick(/himarayaLink:\s*(\(dest\)\s*=>\s*"[^\n]*?),\n/),
  alpen: pick(/alpenLink:\s*(\(dest\)\s*=>\s*"[^\n]*?),\n/),
};
// 発行済み.csv（report が出すもの）も読めるようにする
function parseCSV(text) {
  const rows = []; let row = [], cell = "", q = false;
  text = text.replace(/^\ufeff/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
const SHOP_OF = { ヒマラヤ: "himaraya", アルペン: "alpen", 楽天: "rakuten" };
function records(f) {
  const text = fs.readFileSync(f, "utf8");
  if (!/\.csv$/i.test(f)) return text.split("\n").filter(Boolean).map((l) => JSON.parse(l));
  const [head, ...rows] = parseCSV(text);
  const col = (n) => head.indexOf(n);
  return rows.filter((r) => r.length > 1).map((r) => ({ shop: SHOP_OF[r[col("店")]] || r[col("店")], kind: r[col("種類")], ids: (r[col("商品ID")] || "").split(" ").filter(Boolean), text: r[col("表示テキスト")], dest: r[col("サイトの飛び先")], code: r[col("コード")], at: r[col("発行日時")] }));
}
const out = {}; const left = []; let same = 0;
for (const r of records(file)) {
  const it = queue.get(`${r.shop}|${r.dest}`);
  if (!it) { left.push(["今のサイトにこの飛び先が無い", r]); continue; }
  if (!(r.ids || []).every((id) => it.ids.includes(id))) { left.push(["商品が変わった", r]); continue; }
  const bad = verify(it, r.code, exp);
  if (bad) { left.push([bad, r]); continue; }
  const href = r.code.match(/<a\b[^>]*\bhref="([^"]*)"/i)[1];
  const img = (r.code.match(/<img\b[^>]*\bsrc="([^"]*)"/i) || [])[1] || "";
  if (/&amp;|&lt;|&quot;/.test(href + img)) { left.push(["コードの中に文字の置き換えがある", r]); continue; }
  if (siteLink[r.shop] && siteLink[r.shop](r.dest) === href) same++;
  out[`${r.shop}|${r.dest}`] = { href, img, ids: it.ids, at: r.at || r.issued_at || "" };
}
const keys = Object.keys(out).sort();
fs.writeFileSync("data/a8-issued.json", JSON.stringify({
  _note: "A8.netの画面で発行したリンク（tools/build-a8-issued.mjs が作る。直接編集しない）。キーは「店|飛び先」。href と img は発行されたコードのまま。js/shop.js が、同じ店・同じ飛び先のボタンにこれを使う。",
  links: Object.fromEntries(keys.map((k) => [k, out[k]])),
}, null, 0) + "\n");
console.log(`入れた ${keys.length}件（うち今の組み立てと同じURL ${same}件）、入れなかった ${left.length}件`);
for (const [why, r] of left) console.log(`  ${why}｜${r.shop}｜${r.text}`);
