// Instagram のプロフィールのリンク先ページ（ig.html）を作る（2026-12-19）
// data/ig-posts.json の朝（記事の slug）と昼（noon:<日付>:<商品ID>）の投稿を新しい順に並べ、
// 「さっき見た投稿」の商品へ1回で行けるようにする。投稿のたびに daily-image.yml / noon-post.yml が実行する。
//   node tools/build-ig-page.mjs
// プロフィールのリンク：https://yamafit.github.io/ig.html?utm_source=instagram&utm_medium=social&utm_campaign=bio
import fs from "node:fs";
import { header, footer, thumb, V } from "./shell.mjs";

const DAYS = 14; // 直近何日分を載せるか
const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const posts = readJSON("data/ig-posts.json", {});
const prodList = readJSON("data/products.json", { products: [] }).products || [];
const PROD = Object.fromEntries(prodList.map((p) => [p.id, p]));
const jst = (iso) => new Date(new Date(iso).getTime() + 9 * 3600e3);

const items = [];
for (const [key, v] of Object.entries(posts)) {
  if (!v || !v.posted_at || !v.image) continue;
  const d = jst(v.posted_at);
  const label = `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${d.getUTCHours() < 10 ? "朝" : "昼"}`;
  if (key.startsWith("noon:")) {
    const id = key.split(":")[2];
    const p = PROD[id];
    if (!p || !fs.existsSync(`products/${id}.html`)) continue;
    items.push({ key, at: v.posted_at, label, image: v.image, pid: id, brand: p.brand, name: p.name, href: `products/${id}.html`, linkText: "商品を見る" });
  } else if (/^\d{4}-\d{2}-\d{2}-/.test(key)) {
    const file = `articles/${key}.html`;
    if (!fs.existsSync(file)) continue;
    const html = fs.readFileSync(file, "utf8");
    const pid = ((html.match(/data-products="([^",]+)/) || [])[1]) || "";
    const p = PROD[pid];
    const title = ((html.match(/<meta property="og:title" content="([^"]*)"/) || [])[1] || "").trim();
    items.push({ key, at: v.posted_at, label, image: v.image, pid: p ? pid : "", brand: p ? p.brand : "", name: p ? p.name : title, href: file, linkText: "記事を読む" });
  }
}
items.sort((a, b) => (a.at < b.at ? 1 : -1));
const since = Date.now() - DAYS * 864e5;
const recent = items.filter((x, i) => i < 2 || new Date(x.at).getTime() >= since);
const [top, rest] = [recent.slice(0, 2), recent.slice(2)];

const tileAttrs = (x, pos) => `data-ig-key="${esc(x.key)}" data-ig-pos="${pos}"`;
const big = top.map((x, i) => `
    <article class="ig-card">
      <a class="ig-card-img" href="${esc(x.href)}" ${tileAttrs(x, i + 1)}><img src="${esc(thumb(x.image))}" alt="${esc(x.brand + " " + x.name)}（AIで作成したイメージ）" loading="eager"></a>
      <div class="ig-card-body">
        <span class="ig-when">${esc(x.label)}の投稿</span>
        <b>${x.brand ? `<span class="news-brand">${esc(x.brand)}</span> ` : ""}${esc(x.name)}</b>
        <div class="ig-actions">
          ${x.pid ? `<button class="btn" type="button" data-product="${esc(x.pid)}">購入先を見る</button>` : ""}
          <a class="ig-sub link-more" href="${esc(x.href)}" ${tileAttrs(x, i + 1)}>${esc(x.linkText)}</a>
        </div>
      </div>
    </article>`).join("");
const grid = rest.map((x, i) => `
      <a class="ig-tile" href="${esc(x.href)}" ${tileAttrs(x, i + 3)}><img src="${esc(thumb(x.image))}" alt="${esc(x.brand + " " + x.name)}（AIで作成したイメージ）" loading="lazy"><span class="ig-when">${esc(x.label)}</span><span class="ig-name">${esc(x.brand ? x.brand + " " : "")}${esc(x.name)}</span></a>`).join("");

const html = `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Instagramで紹介した商品｜ヤマフィット</title>
<meta name="description" content="ヤマフィットのInstagramで紹介した登山用品を、投稿の日付と「朝・昼」から探せます。">
<meta name="robots" content="noindex">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/img/apple-touch-icon.png">
<link rel="canonical" href="https://yamafit.github.io/ig.html">
<link rel="stylesheet" href="css/style.css?v=${V}">
<style>
.ig-pr { background: var(--mist); font-size: 12.5px; padding: 7px 20px; text-align: center; }
.ig-cards { display: grid; gap: 36px 24px; } @media (min-width: 760px) { .ig-cards { grid-template-columns: 1fr 1fr; } }
.ig-card { display: grid; grid-template-columns: 46% minmax(0, 1fr); gap: 18px; }
.ig-card-img img { width: 100%; aspect-ratio: 4 / 5; object-fit: cover; display: block; border-radius: 22px; background: var(--mist); }
.ig-card-body { overflow-wrap: anywhere; display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.ig-card-body > b { font-size: 17px; line-height: 1.5; } .ig-card-body .news-brand { display: block; font-size: 14px; color: var(--ink-sub); }
.ig-actions { display: flex; flex-direction: column; gap: 6px; margin-top: auto; } .ig-actions .btn { padding: 0 10px; }
.ig-card .ig-when { font-family: var(--disp); font-weight: 700; font-size: 20px; line-height: 1.2; }
.ig-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 22px 10px; } @media (min-width: 760px) { .ig-grid { grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 32px 18px; } }
.ig-tile { display: flex; flex-direction: column; gap: 4px; text-decoration: none; color: var(--ink); min-width: 0; } .ig-tile img { width: 100%; aspect-ratio: 4 / 5; object-fit: cover; display: block; border-radius: 16px; background: var(--mist); }
.ig-tile .ig-when { font-family: var(--disp); font-weight: 700; font-size: 14px; line-height: 1.4; margin-top: 2px; } .ig-name { font-size: 12.5px; line-height: 1.5; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
</style>
</head>
<body>
<div class="ig-pr">【PR】このページはアフィリエイト広告を含みます。画像はAIで作成したイメージです。</div>
<div class="page">
${header("")}

<main class="doc doc--wide">
  <div class="stack" style="gap: 6px">
    <h1>Instagramで紹介した商品</h1>
    <p class="doc-lead">投稿の日付と「朝・昼」から探せます。新しい投稿が上です。</p>
  </div>

  <section class="ig-cards" aria-label="最新の投稿">${big || '<div class="empty">まだ投稿がありません。</div>'}
  </section>

  ${grid ? `<section style="display:flex; flex-direction:column; gap:10px">
    <h2 class="h-section">これまでの投稿（${DAYS}日分）</h2>
    <div class="ig-grid">${grid}
    </div>
  </section>` : ""}

  <section style="display:flex; flex-direction:column; gap:8px">
    <a class="link-more" href="tiktok.html"><span>TikTokで見た商品を番号（T01など）から探す</span></a>
    <a class="link-more" href="osusume.html"><span>今週のおすすめを見る</span></a>
    <a class="link-more" href="articles.html"><span>記事をすべて見る</span></a>
  </section>
</main>
</div>
${footer("")}
<script src="js/site.js?v=${V}"></script>
<script src="js/app.js?v=${V}"></script>
<script src="js/menu.js?v=${V}"></script>
<script src="js/shop.js?v=${V}"></script>
</body>
</html>
`;
fs.writeFileSync("ig.html", html);
console.log(`ig.html を作りました（大きいカード ${top.length} 件・一覧 ${rest.length} 件）`);
