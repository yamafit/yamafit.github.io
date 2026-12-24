// 使い方: node tools/photo-ref.mjs <商品id> <商品id> …
// 4商品まとめて写真を作るときの見本に、メーカー公式の商品画像を集めて out/photo-ref/ に置く（サイトには載せない。2026-12-24 作成者が許可）
// 行き先は、作成者が許可した4メーカーの公式サイトだけ（ザ・ノース・フェイスとヘリーハンセン＝goldwin.co.jp、マウンテンハードウェア、カリマー）
import fs from "node:fs";
const OK = ["goldwin.co.jp", "mountainhardwear.jp", "karrimor.jp"];
const allowed = (u) => { try { const h = new URL(u).hostname; return OK.some((d) => h === d || h.endsWith("." + d)); } catch { return false; } };
const ids = process.argv.slice(2).flatMap((x) => x.split(/[\s,]+/)).filter(Boolean);
const P = Object.fromEntries(JSON.parse(fs.readFileSync("data/products.json", "utf8")).products.map((p) => [p.id, p]));
const M = {};
for (const f of fs.readdirSync("data/master").filter((f) => f.endsWith(".json"))) {
  const d = JSON.parse(fs.readFileSync(`data/master/${f}`, "utf8"));
  for (const p of Array.isArray(d) ? d : d.products || []) M[p.id] = p;
}
const D = "out/photo-ref"; fs.mkdirSync(D, { recursive: true });
const info = {};
for (const id of ids) {
  const p = P[id], m = M[id] || {};
  if (!p) { console.log("商品がありません:", id); continue; }
  const page = ((m.sources || p.sources || [])[0] || {}).url, url = (m.image && m.image.url) || "";
  info[id] = { brand: p.brand, name: p.name, gender: p.gender, category: p.category, page, url, file: "" };
  if (!allowed(url)) { console.log("許可した行き先ではないので取りません:", id); continue; }
  try {
    const r = await fetch(url, { headers: { accept: "image/webp,image/*,*/*;q=0.8", "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36", ...(page ? { referer: page } : {}) } });
    const type = r.headers.get("content-type") || "";
    if (!r.ok || !type.startsWith("image/")) throw new Error(`${r.status} ${type}`);
    const ext = /webp/.test(type) ? "webp" : /png/.test(type) ? "png" : "jpg";
    info[id].file = `${id}.${ext}`; fs.writeFileSync(`${D}/${id}.${ext}`, Buffer.from(await r.arrayBuffer())); console.log("○", id);
  } catch (e) { console.log("×", id, e.message); }
  await new Promise((r) => setTimeout(r, 1000));
}
fs.writeFileSync(`${D}/info.json`, JSON.stringify(info, null, 1) + "\n");
