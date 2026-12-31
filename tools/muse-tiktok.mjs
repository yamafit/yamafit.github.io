// MUSE が Instagram に出したリールを、TikTok 用に作り直して、TikTok アプリの受信箱へ下書きとして送る（.github/workflows/muse-tiktok.yml）
//
//   node tools/muse-tiktok.mjs          直近3日の MUSE のリールのうち、まだ送っていない一番古い1本を送る
//   DRY_RUN=1 node tools/muse-tiktok.mjs  作り直すところまで（送らない）
//   MUSE_FILE=<mp4> MUSE_CAPTION="..." DRY_RUN=1 node tools/muse-tiktok.mjs   手元の動画で試す
//
// MUSE のリールの見分け方：Instagram の動画（VIDEO）のうち、自動投稿の記録（data/ig-posts.json）に無いもの。
// 公開・音源・広告の開示・AIラベルは作成者が TikTok のアプリで行う。data/tiktok-settings.json の muse_drafts が true のときだけ動く。
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const env = process.env;
const DRY = env.DRY_RUN === "1";
const log = (...a) => console.log("・", ...a);
const readJSON = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : d);
const TT = "data/tiktok-videos.json";
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);

if (!readJSON("data/tiktok-settings.json", {}).muse_drafts && !DRY) { log("MUSE の TikTok 下書きは止めています（data/tiktok-settings.json の muse_drafts）"); process.exit(0); }

const db = readJSON(TT, { videos: [] });
const done = new Set(db.videos.map((v) => v.ig_media).filter(Boolean));
const own = new Set(Object.values(readJSON("data/ig-posts.json", {})).map((v) => v && String(v.media_id || "")).filter(Boolean));
const products = readJSON("data/products.json", { products: [] }).products;

async function ig(path, params) {
  const u = `https://graph.instagram.com/${env.IG_API_VERSION || "v23.0"}${path}?${new URLSearchParams({ ...params, access_token: env.INSTAGRAM_ACCESS_TOKEN })}`;
  const r = await fetch(u);
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(`Instagram API ${path}: ${(j.error && j.error.message) || r.status}`);
  return j;
}

// 投稿文から、紹介している商品をサイトの商品と突き合わせる（ブランド名と商品名の両方が入っているものだけ）
const norm = (s) => String(s || "").normalize("NFKC").replace(/\s|・|　/g, "").toLowerCase();
function matchProducts(text) {
  const t = norm(text);
  const nameOf = (p) => norm(p.name.replace(/(Men's|Women's|メンズ|レディース|ウィメンズ|ユニセックス|MEN'S|WOMEN'S)\s*・?/gi, ""));
  return products.filter((p) => { const n = nameOf(p); return n.length >= 5 && t.includes(n) && t.includes(norm(p.brand)); }).map((p) => p.id).slice(0, 3);
}

// つかみの一文：MUSE の投稿文の最初の行（#PR と絵文字を外す）
const clean = (s) => String(s || "").replace(/#PR\s*/g, "").replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu, "").trim();
function hookOf(cap) {
  const first = (cap.split("\n").map((l) => clean(l)).find((l) => l && !l.startsWith("#")) || "");
  return first.length > 30 ? first.slice(0, 29) + "…" : first;
}
function captionOf(cap, t) {
  const lines = cap.split("\n").map((l) => clean(l)).filter((l) => l && !l.startsWith("#") && !/プロフィールのリンク|プロフのリンク|リンクから/.test(l));
  const body = lines.slice(0, 4);
  const tags = ["#PR", "#ヤマフィット", "#登山初心者", "#登山ウェア", today.slice(5, 7) <= "02" || today.slice(5, 7) === "12" ? "#冬山登山" : "#アウトドアファッション"];
  return [
    `【PR】${body[0] || ""}`,
    ...body.slice(1),
    "",
    ...(t ? [`紹介した商品の仕様は「ヤマフィット ${t}」で検索。`, `サイトで直接：yamafit.github.io/${t.toLowerCase()}`] : []), // 2026-12-21 検索に載るまでの直通の道
    "※AIで作成した映像を含みます。",
    "",
    tags.join(" "),
  ].join("\n").slice(0, 2200);
}

async function pick() {
  if (env.MUSE_FILE) return { id: "local-" + Date.now(), caption: env.MUSE_CAPTION || "", file: env.MUSE_FILE, timestamp: new Date().toISOString() };
  if (!env.INSTAGRAM_ACCESS_TOKEN) throw new Error("INSTAGRAM_ACCESS_TOKEN が未設定です");
  const list = (await ig("/me/media", { fields: "id,timestamp,media_type,media_product_type,caption,media_url", limit: "25" })).data || [];
  const since = Date.now() - 3 * 864e5;
  const cand = list.filter((m) => m.media_type === "VIDEO" && !own.has(String(m.id)) && !done.has(String(m.id)) && Date.parse(m.timestamp) >= since && m.media_url)
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  return cand[0] || null;
}

const m = await pick();
if (!m) { log("新しい MUSE のリールはありません"); process.exit(0); }
fs.mkdirSync("out/muse", { recursive: true });
let src = m.file;
if (!src) {
  src = `out/muse/${m.id}-src.mp4`;
  const r = await fetch(m.media_url);
  if (!r.ok) throw new Error("動画を取得できませんでした: HTTP " + r.status);
  fs.writeFileSync(src, Buffer.from(await r.arrayBuffer()));
}
const prods = matchProducts(m.caption);
let t = "";
if (prods.length) {
  const n = Math.max(0, ...db.videos.map((v) => parseInt(String(v.t || "").replace(/\D/g, ""), 10) || 0));
  t = "T" + String(n + 1).padStart(2, "0");
}
const hook = hookOf(m.caption);
const out = `out/muse/tiktok-${m.id}.mp4`, capFile = `out/muse/${m.id}.txt`;
execFileSync("python3", ["tools/muse-tiktok.py", src, out, "--hook", hook, ...(t ? ["--num", t] : [])], { stdio: "inherit" });
const caption = captionOf(m.caption, t);
fs.writeFileSync(capFile, caption + "\n");
const rec = { t, date: today, kind: "muse", ig_media: String(m.id), title: hook, hook, products: prods, caption };
if (DRY) { log(`DRY_RUN: 送りません（${t || "番号なし"} ${out}）\n` + caption); process.exit(0); }
execFileSync("node", ["tools/tiktok.mjs"], { stdio: "inherit", env: { ...env, TIKTOK_FILE: out, TIKTOK_CAPTION_FILE: capFile, TIKTOK_MODE: "inbox" } });
rec.sent_at = new Date().toISOString();
db.videos.push(rec);
fs.writeFileSync(TT, JSON.stringify(db, null, 1) + "\n");
log(`MUSE のリールを TikTok の受信箱へ送りました（${t || "番号なし"}）`);
