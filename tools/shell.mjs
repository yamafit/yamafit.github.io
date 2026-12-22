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
const RIDGE = "M0 150V135L0 137L8 135L16 131L24 127L32 123L40 117L48 112L56 106L64 99L72 94L81 87L89 82L97 72L105 70L113 67L121 69L129 68L137 69L145 72L153 74L161 73L169 70L177 66L185 64L193 59L201 52L209 43L217 35L226 32L234 34L242 33L250 33L258 35L266 37L274 39L282 39L290 34L298 23L306 14L314 10L322 9L330 9L338 12L346 10L354 8L362 22L370 33L379 39L387 45L395 50L403 53L411 57L419 61L427 64L435 67L443 69L451 71L459 72L467 73L475 73L483 73L491 68L499 58L507 40L515 35L523 41L532 43L540 45L548 46L556 46L564 45L572 44L580 41L588 36L596 26L604 25L612 32L620 35L628 34L636 29L644 29L652 32L660 36L668 41L677 43L685 41L693 43L701 38L709 37L717 41L725 35L733 39L741 41L749 42L757 42L765 45L773 44L781 44L789 42L797 45L805 44L813 41L821 37L830 34L838 29L846 23L854 16L862 23L870 28L878 35L886 39L894 41L902 41L910 42L918 38L926 39L934 51L942 57L950 58L958 57L966 64L974 66L983 67L991 66L999 69L1007 75L1015 77L1023 84L1031 85L1039 89L1047 90L1055 94L1063 97L1071 102L1079 99L1087 101L1095 105L1103 108L1111 113L1119 115L1128 119L1136 123L1144 127L1152 131L1160 133L1168 135L1176 136L1184 137L1192 139L1200 140V150Z";
const LOGO = '<svg viewBox="0 0 34 24" aria-hidden="true"><path d="M0 24 12.5 5l6 8.5L22.5 8.5 34 24z" fill="currentColor"/><path d="M11.7 7V0h8l-2.300 2.300 2.300 2.300h-6.400V7z" fill="#FFC61A"/></svg>';
export const header = (rel) => `<header class="header" id="top">
  <a class="logo" href="${rel || "./"}${rel === "/" ? "" : "index.html"}" aria-label="ヤマフィット ホーム">${LOGO}<b>ヤマフィット</b></a>
  <nav class="gnav" aria-label="サイト"><a href="${rel}categories.html">種類・ブランド</a><a href="${rel}products.html">商品一覧</a><a href="${rel}articles.html">記事</a><a href="${rel}osusume.html">今週のおすすめ</a><a href="${rel}question.html">装備診断</a></nav>
  <div class="header-actions">
    <a class="icon-btn" href="${rel}products.html#pf" aria-label="商品を検索"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg></a>
    <button class="icon-btn" type="button" aria-label="メニューを開く"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M3.5 7h17M3.5 12h17M3.5 17h17"/></svg></button>
  </div>
</header>`;
export const footer = (rel) => `<svg class="foot-yama" viewBox="0 0 1200 150" preserveAspectRatio="none" aria-hidden="true"><path fill="currentColor" d="${RIDGE}"/></svg>
<footer class="footer">
  <div class="footer-inner">
    <div class="mono">ヤマフィット</div>
    <nav aria-label="フッター"><a href="${rel}categories.html">種類・ブランド</a><a href="${rel}products.html">商品一覧</a><a href="${rel}articles.html">記事</a><a href="${rel}weekly.html">今週の7選</a><a href="${rel}osusume.html">今週のおすすめ</a><a href="${rel}question.html">装備診断</a><a href="${rel}news.html">ブランドのニュース</a><a href="${rel}tiktok.html">TikTokで紹介した商品</a><a href="${rel}about.html">運営者情報</a><a href="${rel}privacy.html">プライバシーポリシー</a><a href="${rel}contact.html">お問い合わせ</a><a href="https://www.instagram.com/yama_fit2026/" target="_blank" rel="noopener">Instagram</a></nav>
    <p class="foot-pr">このサイトはアフィリエイト広告を利用しています。</p>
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
