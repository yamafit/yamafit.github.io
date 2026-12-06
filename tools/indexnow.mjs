// 使い方: node tools/indexnow.mjs [--all] [--dry]
// sitemap.xml のURLのうち、まだ知らせていないもの（または lastmod が変わったもの）を IndexNow（Bing など）に知らせる。
// 知らせた記録は data/indexnow-sent.json。鍵のファイルはサイトの直下（9a94b3ee7fb051e7518ce5ba43c33984.txt）。2026-12-06 追加
import fs from "node:fs";
const KEY = "9a94b3ee7fb051e7518ce5ba43c33984";
const HOST = "yamafit.github.io";
const SENT = "data/indexnow-sent.json";
const all = process.argv.includes("--all"), dry = process.argv.includes("--dry");
const xml = fs.readFileSync("sitemap.xml", "utf8");
const items = [...xml.matchAll(/<url><loc>([^<]+)<\/loc>(?:<lastmod>([^<]+)<\/lastmod>)?<\/url>/g)].map((m) => ({ url: m[1], mod: m[2] || "" }));
const sent = fs.existsSync(SENT) ? JSON.parse(fs.readFileSync(SENT, "utf8")) : {};
const todo = items.filter((x) => all || !(x.url in sent) || (x.mod && sent[x.url] !== x.mod)).map((x) => x.url);
console.log(`サイトマップ ${items.length}件／知らせる ${todo.length}件`);
if (!todo.length || dry) process.exit(0);
for (let i = 0; i < todo.length; i += 9000) {
  const urlList = todo.slice(i, i + 9000);
  const r = await fetch("https://api.indexnow.org/indexnow", { method: "POST", headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList }) });
  console.log(`IndexNow: ${r.status} ${(await r.text()).slice(0, 200)}`);
  if (![200, 202].includes(r.status)) process.exit(1);
}
const now = Object.fromEntries(items.map((x) => [x.url, x.mod || sent[x.url] || "sent"]));
for (const u of todo) now[u] = items.find((x) => x.url === u).mod || "sent";
fs.writeFileSync(SENT, JSON.stringify(now, null, 1));
