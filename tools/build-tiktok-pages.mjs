// TikTok の動画番号ごとのページ（t/t01.html など）を作る（2026-12-21）
// 「ヤマフィット T01」で検索した人が Google からたどり着けるように、番号と商品を HTML に直接書く
// （tiktok.html は JavaScript で表示するため、検索エンジンには番号が見えにくい）。
// あわせて tiktok.html とホームに番号ページへのリンクを書き、sitemap.xml に番号ページを足す。
//   node tools/build-tiktok-pages.mjs
// data/tiktok-videos.json が変わったとき（tiktok-pages.yml）と、毎日の更新のときに実行される。
// 投稿日（post_date、なければ date）が今日（日本時間）より先の動画は出さない。
import fs from "node:fs";

const SITE_URL = "https://yamafit.github.io/";
const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const todayJST = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);

const PROD = Object.fromEntries((readJSON("data/products.json", { products: [] }).products || []).map((p) => [p.id, p]));
const videos = (readJSON("data/tiktok-videos.json", { videos: [] }).videos || [])
  .filter((v) => /^T\d+$/.test(v.t || "") && (v.post_date || v.date || "9999") <= todayJST)
  .sort((a, b) => (b.post_date || b.date).localeCompare(a.post_date || a.date) || b.t.localeCompare(a.t, "en", { numeric: true }));
const slug = (t) => t.toLowerCase(); // T01 → t01
const feats = (p) => (p.features || []).map((f) => String(f).replace(/（公式記載）/g, "").replace(/と記載(されています)?/g, "").trim())
  .filter((f) => f && !/^不明/.test(f) && !/円|価格|手頃|抑えめ|コスパ|安い|高め|セール/.test(f)).slice(0, 3);
const prodNames = (v) => (v.products || []).map((id) => PROD[id]).filter(Boolean);
const summary = (v) => {
  const ps = prodNames(v);
  return ps.length ? ps.map((p) => `${p.brand} ${p.name}`).join("、") : "";
};

const head = (title, desc, canonical, robots = "") => `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${robots}<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="YAMAFIT">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/img/apple-touch-icon.png">
<link rel="canonical" href="${esc(canonical)}">
<link rel="stylesheet" href="/css/style.css?v=1797300000">
<style>
.tt-num{flex:none;background:#f0781e;color:#fff;font-weight:800;border-radius:10px;padding:4px 10px;font-size:15px}
.tt-head{display:flex;align-items:center;gap:10px}
.tt-items{margin:0;padding-left:1.2em;line-height:1.8;font-size:14px}
.tt-prod{display:grid;grid-template-columns:96px 1fr;gap:12px;border:1px solid var(--line,#ddd);border-radius:14px;padding:10px;background:var(--surface,#fff)}
.tt-prod img{width:96px;aspect-ratio:4/5;object-fit:cover;border-radius:8px;background:#f3f3f3;display:block}
.tt-prod-body{display:flex;flex-direction:column;gap:6px;min-width:0}
.tt-prod-body b{font-size:15px;line-height:1.5}
.tt-prod-body ul{margin:0;padding-left:1.1em;font-size:13px;line-height:1.7;color:var(--ink-sub)}
.tt-links{display:flex;gap:14px;flex-wrap:wrap;font-size:13px}
.tt-other{display:flex;flex-direction:column;gap:6px}
</style>
</head>
<body>
<div class="page">
<header class="header header--line" id="top">
  <a class="logo" href="/"><b>ヤマフィット</b><span>YAMAFIT</span></a>
  <button class="icon-btn" type="button" aria-label="メニューを開く"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
</header>
`;
const foot = `<footer class="footer">
  <div class="footer-inner">
    <nav aria-label="フッター"><a href="/products.html">商品一覧</a><a href="/articles.html">記事</a><a href="/tiktok.html">TikTokで紹介した商品</a><a href="/about.html">運営者情報</a><a href="/privacy.html">プライバシーポリシー</a><a href="/contact.html">お問い合わせ</a><a href="https://www.instagram.com/yama_fit2026/" target="_blank" rel="noopener">Instagram</a></nav>
    <div class="mono">YAMAFIT</div>
  </div>
</footer>
<script src="/js/site.js?v=1797300000"></script>
<script src="/js/app.js?v=1797300000"></script>
<script src="/js/menu.js?v=1797300000"></script>
<script src="/js/shop.js?v=1797300000"></script>
<script>
(() => { // 計測（どの番号のページから購入先を見たか）
  const t = document.body.dataset.t || "";
  const ga = (n, p) => { try { if (window.gtag) window.gtag("event", n, p); } catch {} };
  ga("tiktok_landing", { source: new URLSearchParams(location.search).get("utm_source") || (document.referrer ? "referral" : "direct"), t_number: t });
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-product]"); if (b) ga("tiktok_affiliate_click", { t_number: t, item_id: b.dataset.product, shop: "sheet" }); });
})();
</script>
</body>
</html>
`;

fs.mkdirSync("t", { recursive: true });
const written = new Set();
for (const v of videos) {
  const ps = prodNames(v);
  const names = summary(v);
  const title = `ヤマフィット ${v.t}｜TikTokで紹介した${ps.length ? "商品" : "内容"}：${v.title || v.hook || ""}`;
  const desc = `ヤマフィットのTikTok動画「${v.t}」（${v.post_date || v.date}）で紹介した${names ? `商品：${names}。` : "内容です。"}仕様と購入先をまとめています。`;
  const canonical = `${SITE_URL}t/${slug(v.t)}.html`;
  const items = (v.items || []).length ? `<ul class="tt-items">${v.items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "";
  const prods = ps.map((p) => {
    const f = feats(p);
    const img = p.ai_image ? `<img src="/${esc(p.ai_image)}" alt="${esc(p.brand + " " + p.name)}（AIで作成したイメージ）" loading="lazy">` : "<span></span>";
    return `
    <article class="tt-prod">
      ${img}
      <div class="tt-prod-body">
        <b>${esc(p.brand)} ${esc(p.name)}</b>
        ${p.spec ? `<span class="sub">${esc(p.spec)}</span>` : ""}
        ${f.length ? `<ul>${f.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
        <button class="btn" type="button" data-product="${esc(p.id)}">購入先を見る</button>
        <div class="tt-links">${p.ai_article && fs.existsSync(`articles/${p.ai_article}.html`) ? `<a href="/articles/${esc(p.ai_article)}.html">紹介記事を読む →</a>` : ""}${fs.existsSync(`products/${p.id}.html`) ? `<a href="/products/${esc(p.id)}.html">詳しい情報を見る →</a>` : ""}</div>
      </div>
    </article>`;
  }).join("");
  const others = videos.filter((x) => x.t !== v.t).slice(0, 8).map((x) => `<a class="news-item" href="/t/${slug(x.t)}.html"><span class="news-meta"><span class="news-brand">${esc(x.t)}</span><span>${esc(x.post_date || x.date)}</span></span><span class="news-title">${esc(x.title || x.hook || "")}</span></a>`).join("");
  const html = head(title, desc, canonical).replace("<body>", `<body data-t="${esc(v.t)}">`) + `
<main class="doc" style="gap: 20px">
  <div class="stack" style="gap: 8px">
    <div class="crumb"><a href="/">ホーム</a> ／ <a href="/tiktok.html">TikTokで紹介した商品</a> ／ ${esc(v.t)}</div>
    <div class="tt-head"><span class="tt-num">${esc(v.t)}</span><h1 style="margin:0">ヤマフィット ${esc(v.t)}：${esc(v.title || v.hook || "")}</h1></div>
    <p class="doc-lead">TikTok（@yamafit_jp）の動画 ${esc(v.t)}（${esc(v.post_date || v.date)}）で紹介した${ps.length ? "商品です" : "内容です"}。</p>
    <p class="news-note"><span class="pr-badge">PR</span> このページはアフィリエイトリンクを含みます。動画と商品の画像はAIで作成したイメージで、実物と細部が異なる場合があります。仕様は各メーカー公式の記載にもとづきます。</p>
  </div>
  ${items ? `<section class="stack" style="gap:8px"><h2 class="h-section">動画の内容</h2>${items}</section>` : ""}
  ${prods ? `<section class="stack" style="gap:12px"><h2 class="h-section">紹介した商品</h2>${prods}
  </section>` : ""}
  <section class="tt-other">
    <h2 class="h-section">ほかの動画の番号</h2>
    <a class="link-more" href="/tiktok.html"><span>番号から探す（すべての動画）</span></a>
    ${others ? `<div class="news">${others}</div>` : ""}
  </section>
</main>
</div>
` + foot;
  fs.writeFileSync(`t/${slug(v.t)}.html`, html);
  written.add(`t/${slug(v.t)}.html`);
}
// 出さなくなった番号のページは消す（投稿日前に作ってしまった場合など）
for (const f of fs.readdirSync("t")) if (f.endsWith(".html") && !written.has(`t/${f}`)) fs.rmSync(`t/${f}`);

// tiktok.html とホームに、番号ページへのリンクを HTML で書く（検索エンジンがたどれるように）
const links = (n) => videos.slice(0, n).map((v) => `<a class="news-item" href="/t/${slug(v.t)}.html"><span class="news-meta"><span class="news-brand">${esc(v.t)}</span><span>${esc(v.post_date || v.date)}</span></span><span class="news-title">ヤマフィット ${esc(v.t)}：${esc(v.title || v.hook || "")}</span></a>`).join("");
const put = (file, start, end, inner) => {
  if (!fs.existsSync(file)) return;
  const h = fs.readFileSync(file, "utf8");
  const re = new RegExp(`${start}[\\s\\S]*?${end}`);
  if (!re.test(h)) { console.log(`${file} に目印がないので書きませんでした`); return; }
  fs.writeFileSync(file, h.replace(re, `${start}${inner}${end}`));
};
put("tiktok.html", "<!--tt-static-->", "<!--/tt-static-->", videos.length ? `
  <section class="stack" style="gap:8px">
    <h2 class="h-section">動画の番号ごとのページ</h2>
    <div class="news">${links(60)}</div>
  </section>
  ` : "");
put("index.html", "<!--tt-home-->", "<!--/tt-home-->", `
<section class="section" style="gap: 10px">
  <div class="row-between">
    <h2 class="h-section">TikTokで紹介した商品</h2>
    <a class="link-more" href="tiktok.html"><span>番号から探す</span></a>
  </div>
  ${videos.length ? `<div class="news">${links(3)}</div>` : '<p class="sub">動画の最後に出る番号（T01 など）から、紹介した商品を探せます。</p>'}
</section>
`);

// sitemap.xml に番号ページを足す（build-articles.mjs も t/ を含めて作り直す）
if (fs.existsSync("sitemap.xml")) {
  let sm = fs.readFileSync("sitemap.xml", "utf8").replace(/\s*<url><loc>https:\/\/yamafit\.github\.io\/t\/[^<]+<\/loc>(<lastmod>[^<]*<\/lastmod>)?<\/url>/g, "");
  const add = videos.map((v) => `  <url><loc>${SITE_URL}t/${slug(v.t)}.html</loc><lastmod>${v.post_date || v.date}</lastmod></url>`).join("\n");
  if (add) sm = sm.replace("</urlset>", `${add}\n</urlset>`);
  fs.writeFileSync("sitemap.xml", sm);
}
console.log(`番号ページ ${written.size} 件（${[...written].join(", ") || "なし"}）`);
