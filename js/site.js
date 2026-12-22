// 完成時に、ここだけ書き換えれば運営者情報などに反映されます。
const SITE_BASE = (document.currentScript && document.currentScript.src ? document.currentScript.src.replace(/js\/site\.js.*$/, "") : ""); // サイトのルート（記事ページでも相対パスが崩れないように）
const SITE = {
  url: "https://yamafit.github.io/", // サイトのURL（空のままなら「準備中」と表示）
  contactEmail: "", // 例: "info@example.com"（空のままなら表示しない）
  ga4Id: "G-F5GWW820XG",        // GA4の測定ID（例: "G-XXXXXXXXXX"）。空の間はアクセス解析を読み込まない
  formUrl: "",      // お問い合わせの送信先（Formspreeなど、POSTを受けるURL）
  // 楽天（A8.net経由）のアフィリエイトリンクを作る。移動先URLを渡すと、計測つきのURLを返す
  rakutenLink: (dest) => {
    const pc = encodeURIComponent(dest);
    const hb = "http://hb.afl.rakuten.co.jp/hgc/0ea62065.34400275.0ea62066.204f04c0/a26101169271_4BEE10_169SQA_2HOM_BW8O1?pc=" + pc + "&m=" + pc;
    return "https://rpx.a8.net/svt/ejp?a8mat=4BEE10+169SQA+2HOM+BW8O1&rakuten=y&a8ejpredirect=" + encodeURIComponent(hb);
  },
  // ヒマラヤ・アルペン（A8.net経由）。飛び先は各公式通販サイト内のページだけ（プログラムの規約）
  himarayaLink: (dest) => "https://px.a8.net/svt/ejp?a8mat=4BEE11+9E68DU+575I+BW8O2&a8ejpredirect=" + encodeURIComponent(dest),
  alpenLink: (dest) => "https://px.a8.net/svt/ejp?a8mat=4BEET5+EXMG1E+3OSK+BW8O2&a8ejpredirect=" + encodeURIComponent(dest),
  // A8の表示計測用の1px画像（作成者がA8で作ったタグの2行目・2026-12-08）。購入ボタンを出すときに一緒に読み込む
  a8Pixel: {
    himaraya: "https://www13.a8.net/0.gif?a8mat=4BEE11+9E68DU+575I+BW8O2",
    alpen: "https://www14.a8.net/0.gif?a8mat=4BEET5+EXMG1E+3OSK+BW8O2",
  },
  instagramUrl: "https://www.instagram.com/yama_fit2026/", // InstagramのアカウントURL（空の間は導線を出さない）
  contactFormEmbed: "https://docs.google.com/forms/d/e/1FAIpQLSfvFy4hSFQVu8UjpPLeIzHWq9-jfRqji3tfP2HuQbCtkdDalw/viewform?embedded=true", // Googleフォームの「埋め込み」URL（https://docs.google.com/forms/d/e/…/viewform?embedded=true）。どちらか一方でOK
};

// GA4（測定IDが入っているときだけ読み込む）
if (SITE.ga4Id) {
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { dataLayer.push(arguments); };
  const g = document.createElement("script");
  g.async = true;
  g.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(SITE.ga4Id);
  document.head.appendChild(g);
  gtag("js", new Date());
  gtag("config", SITE.ga4Id);
}

// Instagram から来た人の目印（2026-12-19）。プロフィールのリンク（utm_source=instagram）か、Instagram アプリ内ブラウザから来たら
// このタブの間だけ覚えて、購入先クリック（affiliate_click）などのイベントに entry=ig を付ける
try {
  const q = new URLSearchParams(location.search);
  if ((q.get("utm_source") || "").toLowerCase() === "instagram" || /instagram/i.test(document.referrer) || / Instagram /.test(navigator.userAgent)) sessionStorage.setItem("yf-entry", "ig");
} catch {}
// 一覧用の軽い写真（tools/make_thumbs.py）。crop=true は商品のところだけの 4:3。無いときは onerror で元の写真に戻す
const thumbOf = (path, crop) => { const m = String(path || "").match(/^img\/(articles|products)\/(.+)\.jpg$/); return m ? `img/thumb/${m[1]}-${m[2]}${crop ? "-c" : ""}.webp` : path || ""; };
// 写真が無い商品には、種類の絵を出す
const CAT_ICON = {
  boots: '<path d="M6 3.5h6v7l6.5 3.2c1.6.8 2.5 2 2.5 3.6v1.2H4.5V9z"/><path d="M4.5 18.5V21H21v-2.5M12 6h-2.5M12 8.5h-2.5"/>',
  pack: '<path d="M6 21V9.5C6 6.5 8.5 5 12 5s6 1.5 6 4.5V21z"/><path d="M9.5 5V3h5v2M9 21v-6.5h6V21M6 11.5h12"/>',
  wear: '<path d="M9 3l3 2 3-2 5 3.5-2 5-1.5-.8V21h-9V10.7L6 11.5l-2-5z"/><path d="M12 5v16"/>',
  rain: '<path d="M9 3.5C9 2.7 10 2 12 2s3 .7 3 1.5L20 7l-2 5-1.5-.8V21h-9v-9.8L6 12 4 7z"/><path d="M12 6v15M9 3.5c0 1.5 1.2 2.5 3 2.5s3-1 3-2.5"/>',
  pants: '<path d="M7.5 3h9l1.5 18h-4.5L12 10l-1.5 11H6z"/><path d="M7.2 6h9.6"/>',
  poles: '<path d="M8 3l2 15.5M16 3l-2 15.5M6.5 3h3M14.5 3h3M8.8 17h2.6M12.6 17h2.6"/><path d="M10 18.5l.3 2.5M14 18.5l-.3 2.5"/>',
  tent: '<path d="M12 4.5L2.5 20h19z"/><path d="M12 4.5V20M8.5 20l3.5-7 3.5 7"/>',
};
const catIcon = (c) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${CAT_ICON[c] || CAT_ICON.wear}</svg>`;
// 一覧に出す仕様の文：同じ重さの繰り返しや「公式記載」を省いて短くする
const tidySpec = (s) => String(s || "").replace(/(\d[\d,.]*g)（約?\1（([^（）]*)）*）/g, "$1（$2）").replace(/。?公式記載(（サイズの記載なし）)?/g, "").replace(/。?片足かペアかの記載なし/g, "").replace(/（公式の記載）|（）|[（(]平均重量[）)]|（本体重量）/g, "").replace(/重量\s*（/g, "（").replace(/片足標準/g, "片足").replace(/（（([^（）]*)））/g, "（$1）");
window.yfEntry = () => { try { return sessionStorage.getItem("yf-entry") || "other"; } catch { return "other"; } };
// ig.html の投稿タイルのクリック
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-ig-key]");
  if (t && window.gtag) try { gtag("event", "ig_tile_click", { post_key: t.dataset.igKey, position: Number(t.dataset.igPos) || 0, entry: window.yfEntry() }); } catch {}
});

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll("[data-site=url]").forEach((el) => {
    if (SITE.url) { el.innerHTML = ""; const a = document.createElement("a"); a.href = SITE.url; a.textContent = SITE.url; el.appendChild(a); }
  });
  document.querySelectorAll("[data-site=email-row]").forEach((row) => {
    if (!SITE.contactEmail) return;
    row.hidden = false;
    row.querySelector("dd").textContent = SITE.contactEmail;
  });
  const form = document.getElementById("contact-form");
  if (!form) return;
  const msg = document.getElementById("form-msg");
  const say = (t, ok) => { msg.textContent = t; msg.className = "thanks" + (ok ? "" : " thanks--err"); msg.hidden = false; };
  if (SITE.contactFormEmbed) {
    const f = document.createElement("iframe");
    f.src = SITE.contactFormEmbed; f.title = "お問い合わせフォーム"; f.loading = "lazy";
    f.style.cssText = "width:100%;height:760px;border:0";
    form.replaceWith(f);
    return;
  }
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!SITE.formUrl) { say("現在、フォームの受付を準備しています。しばらくしてからもう一度お試しください。", false); return; }
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      const r = await fetch(SITE.formUrl, { method: "POST", headers: { Accept: "application/json" }, body: new FormData(form) });
      if (!r.ok) throw new Error(r.status);
      form.reset();
      say("送信ありがとうございました。内容を確認のうえ、3営業日以内にご返信します。", true);
    } catch (err) {
      say("送信できませんでした。時間をおいて、もう一度お試しください。", false);
    } finally { btn.disabled = false; }
  });
});

// ── 下のバー（ホーム・記事・今週のおすすめ・カテゴリ）。全ページの site.js から出す ──
(() => {
  const P = location.pathname;
  const at = (re) => re.test(P);
  const cur = at(/\/articles(\.html|\/)/) ? "articles"
    : at(/\/(osusume|weekly)\.html/) ? "osusume"
    : at(/\/(categories|category|products)\.html|\/products\/|\/tokushu\//) ? "cats"
    : at(/\/(index\.html)?$/) ? "home" : "";
  const ico = {
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    articles: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',
    osusume: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
    cats: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  };
  const tabs = [["home", "ホーム", "index.html"], ["articles", "記事", "articles.html"], ["osusume", "今週のおすすめ", "osusume.html"], ["cats", "カテゴリ", "categories.html"]];
  const put = () => {
    if (document.querySelector(".tabbar")) return;
    const nav = document.createElement("nav");
    nav.className = "tabbar";
    nav.setAttribute("aria-label", "メインメニュー");
    nav.innerHTML = tabs.map(([k, label, href]) => `<a href="${SITE_BASE}${href}"${k === cur ? ' aria-current="page"' : ""}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ico[k]}</svg><span>${label}</span></a>`).join("");
    document.body.appendChild(nav);
    document.body.classList.add("has-tabbar");
    // 楽天ウェブサービスの画像・情報を使うときの表示（規約）
    document.querySelectorAll(".gnav a").forEach((a) => { const n = a.pathname.split("/").pop(); if (P.endsWith("/" + n) || (n === "articles.html" && cur === "articles") || (n === "categories.html" && cur === "cats" && !P.endsWith("products.html"))) a.setAttribute("aria-current", "page"); });
    const f = document.querySelector(".footer-inner");
    if (f && !f.querySelector(".rws-credit")) {
      const c = document.createElement("div");
      c.className = "rws-credit";
      c.innerHTML = '一部の商品画像は楽天市場の販売ページのものです。<a href="https://developers.rakuten.com/" target="_blank" rel="noopener">Supported by Rakuten Developers</a>';
      f.appendChild(c);
    }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", put); else put();
})();

// ── 商品リストの見え方（写真つきリスト／写真の並び／文字だけ）。選んだものは次のページでも使う ──
const VIEW = {
  modes: [["list", "リスト"], ["grid", "写真"], ["text", "文字だけ"]],
  get() { try { const v = localStorage.getItem("yf-view"); if (v && VIEW.modes.some((m) => m[0] === v)) return v; } catch {} return "list"; },
  set(v) { try { localStorage.setItem("yf-view", v); } catch {} },
  // el: 商品を並べる要素。bar: 切り替えボタンを入れる要素
  attach(el, bar) {
    const icon = {
      list: '<rect x="3" y="4" width="6" height="6" rx="1"/><path d="M12 6h9M12 9h6"/><rect x="3" y="14" width="6" height="6" rx="1"/><path d="M12 16h9M12 19h6"/>',
      grid: '<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/>',
      text: '<path d="M4 6h16M4 10h16M4 14h16M4 18h16"/>',
    };
    const apply = (v) => {
      VIEW.modes.forEach(([m]) => el.classList.toggle("vlist--" + m, m === v));
      el.classList.add("vlist");
      bar.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === v)));
    };
    bar.classList.add("viewsw");
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", "表示の切り替え");
    bar.innerHTML = VIEW.modes.map(([m, l]) => `<button type="button" data-v="${m}" aria-pressed="false"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true">${icon[m]}</svg><span>${l}</span></button>`).join("");
    bar.addEventListener("click", (e) => { const b = e.target.closest("button[data-v]"); if (!b) return; VIEW.set(b.dataset.v); apply(b.dataset.v); });
    apply(VIEW.get());
  },
};
