// ページ共通の head / ヘッダー / フッター（記事・商品・特集・Instagram・TikTok のページの生成と、tools/apply-shell.mjs で共有）
import fs from "node:fs";
export const SITE_URL = (fs.readFileSync("js/site.js", "utf8").match(/url:\s*"([^"]+)"/) || [])[1] || "";
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const V = Date.now().toString().slice(0, 10);
// 一覧用の軽い写真（tools/make_thumbs.py が作る。無ければ元の写真）。crop=true は商品のところだけの 4:3
export const thumb = (path, crop) => {
  const m = String(path || "").match(/^img\/(articles|products)\/(.+)\.jpg$/);
  const t = m && `img/thumb/${m[1]}-${m[2]}${crop ? "-c" : ""}.webp`;
  return t && fs.existsSync(t) ? t : path || "";
};
export const head = (title, desc, path, extra = "") => `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}｜ヤマフィット</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="${path.startsWith("/articles/") ? "article" : "website"}">
<meta property="og:site_name" content="YAMAFIT">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/img/apple-touch-icon.png">
<meta name="theme-color" content="#ffffff">
${SITE_URL ? `<link rel="canonical" href="${SITE_URL.replace(/\/$/, "")}${path}">\n<meta property="og:url" content="${SITE_URL.replace(/\/$/, "")}${path}">` : ""}
<link rel="stylesheet" href="${path.split("/").length > 2 ? "../" : ""}css/style.css?v=${V}">
${extra}</head>`;
const LOGO = '<svg viewBox="0 0 34 24" aria-hidden="true"><path d="M3 21.200 12.300 8.600l5.800 7.400 4-4.600L31 21.200z" fill="currentColor" stroke="currentColor" stroke-width="4.600" stroke-linejoin="round"/><path d="M12.300 6V1.600h5.600L16.300 3.200l1.600 1.600h-5.600" fill="#FFC81F" stroke="#FFC81F" stroke-width="2.200" stroke-linejoin="round"/></svg>';
export const header = (rel) => `<header class="header" id="top">
  <a class="logo" href="${rel || "./"}${rel === "/" ? "" : "index.html"}" aria-label="ヤマフィット ホーム">${LOGO}<b>ヤマフィット</b></a>
  <nav class="gnav" aria-label="サイト"><a href="${rel}categories.html">種類・ブランド</a><a href="${rel}products.html">商品一覧</a><a href="${rel}articles.html">記事</a><a href="${rel}osusume.html">今週のおすすめ</a><a href="${rel}question.html">装備診断</a></nav>
  <div class="header-actions">
    <a class="icon-btn" href="${rel}products.html#pf" aria-label="商品を検索"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg></a>
    <button class="icon-btn" type="button" aria-label="メニューを開く"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M3.5 7h17M3.5 12h17M3.5 17h17"/></svg></button>
  </div>
</header>`;
export const footer = (rel) => `<footer class="footer">
  <div class="footer-inner">
    <div class="mono">ヤマフィット</div>
    <nav aria-label="フッター"><a href="${rel}categories.html">種類・ブランド</a><a href="${rel}products.html">商品一覧</a><a href="${rel}articles.html">記事</a><a href="${rel}weekly.html">今週の7選</a><a href="${rel}osusume.html">今週のおすすめ</a><a href="${rel}question.html">装備診断</a><a href="${rel}articles.html?t=brand">ブランドの記事</a><a href="${rel}tiktok.html">TikTokで紹介した商品</a><a href="${rel}about.html">運営者情報</a><a href="${rel}privacy.html">プライバシーポリシー</a><a href="${rel}contact.html">お問い合わせ</a><a href="https://www.instagram.com/yama_fit2026/" target="_blank" rel="noopener">Instagram</a></nav>
    <p class="foot-pr">このサイトはアフィリエイト広告を利用しています。商品の写真はAIで作成したイメージで、実際の商品とは細部が異なる場合があります。</p>
  </div>
</footer>`;
export const chrome = (rel) => ({
  top: `<body>
<div class="page">
${header(rel)}
`,
  bottom: `</div>
${footer(rel)}
<script src="${rel}js/site.js?v=${V}"></script>
<script src="${rel}js/app.js?v=${V}"></script>
<script src="${rel}js/menu.js?v=${V}"></script>
<script src="${rel}js/articles.js?v=${V}"></script>
<script src="${rel}js/shop.js?v=${V}"></script>
</body>
</html>
`,
});
