// メニュー：ブランド名から直接さがす（data/brands.json の一覧）＋サイト内リンク
const escM = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

document.addEventListener("DOMContentLoaded", async () => {
  const openers = [...document.querySelectorAll('button[aria-label="メニューを開く"]')];
  if (!openers.length) return;

  // 商品データ（大きい）は、メニューを開いたときに初めて読む
  let brands = [], products = [], loaded = null, a8b = {};
  const loadAll = () => (loaded ||= (async () => {
    try { brands = (await (await fetch(SITE_BASE + "data/brands.json", { cache: "no-cache" })).json()).brands; } catch {}
    try { products = (await (await fetch(SITE_BASE + "data/products.json", { cache: "no-cache" })).json()).products; } catch {}
    if (window.yfA8Brands) a8b = await window.yfA8Brands();
    show("list");
  })());
  const CAT_LABEL = { boots: "靴", pack: "ザック", wear: "ウェア", rain: "レインウェア", pants: "パンツ", poles: "ポール", tent: "テント" };
  const CAT_ORDER = ["boots", "pack", "wear", "rain", "pants", "poles", "tent"];

  const overlay = document.createElement("div");
  overlay.className = "menu-overlay";
  overlay.hidden = true;
  overlay.innerHTML = `<div class="menu-panel" role="dialog" aria-modal="true" aria-label="メニュー">
    <div class="menu-head"><span>メニュー</span>
      <button class="icon-btn" type="button" aria-label="メニューを閉じる"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    </div>
    <nav class="menu-body" aria-label="メニュー">
      <form class="search" action="${SITE_BASE}products.html" role="search" style="margin-top: 16px">
        <label for="menu-q" style="position:absolute; left:-9999px">キーワードで検索</label>
        <input class="input" id="menu-q" name="q" type="search" placeholder="商品名・ブランドで検索" autocomplete="off">
        <button type="submit" aria-label="検索"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg></button>
      </form>
      <a class="ig-follow" href="https://www.instagram.com/yama_fit2026/" target="_blank" rel="noopener"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg><span>Instagramをフォロー<small>@yama_fit2026</small></span></a>
      <div id="menu-brands"></div>
      <h2>カテゴリから探す</h2>
      <a href="${SITE_BASE}category.html?c=boots">登山靴</a><a href="${SITE_BASE}category.html?c=pack">ザック</a><a href="${SITE_BASE}category.html?c=poles">ポール</a><a href="${SITE_BASE}category.html?c=gtx">ゴアテックス</a><a href="${SITE_BASE}category.html?c=rain">レインウェア</a><a href="${SITE_BASE}category.html?c=down">ダウン</a><a href="${SITE_BASE}category.html?c=wear">ウェア</a><a href="${SITE_BASE}category.html?c=pants">パンツ</a><a href="${SITE_BASE}category.html?c=tent">テント泊</a>
      <h2>サイト</h2>
      <a href="${SITE_BASE}question.html">装備診断</a><a href="${SITE_BASE}categories.html">ブランド・カテゴリから探す</a><a href="${SITE_BASE}products.html">商品一覧</a><a href="${SITE_BASE}osusume.html">今週のおすすめ</a><a href="${SITE_BASE}articles.html">記事</a><a href="${SITE_BASE}weekly.html">今週の7選</a><a href="${SITE_BASE}articles.html?t=brand">ブランドの記事</a><a href="${SITE_BASE}tiktok.html">TikTokで紹介した商品</a><a href="${SITE_BASE}about.html">運営者情報</a><a href="${SITE_BASE}privacy.html">プライバシーポリシー</a><a href="${SITE_BASE}contact.html">お問い合わせ</a>
    </nav></div>`;
  document.body.appendChild(overlay);

  // ブランド → カテゴリ → 商品、と順に絞り込む。公式サイトは各画面の一番下
  const box = overlay.querySelector("#menu-brands");
  const arrow = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  const officialLink = (b) => b.site ? `<a class="menu-official" href="${escM(b.site)}" target="_blank" rel="noopener"><span>${escM(b.name)}の公式サイトへ</span>${arrow}</a>` : "";
  const back = (to, label, bi) => `<button class="menu-back" type="button" data-go="${to}"${bi === undefined ? "" : ` data-b="${bi}"`}>‹ ${escM(label)}</button>`;
  // 楽天市場でそのブランドを探すリンク（アフィリエイト。商品データがないカテゴリでも使える）
  const RAKUTEN_TERMS = [["登山靴", "靴"], ["ザック", "ザック"], ["レインウェア", "レインウェア"], ["ジャケット", "ウェア"], ["パンツ", "パンツ"]];
  const rakutenSearch = (b) => typeof SITE !== "undefined" && SITE.rakutenLink
    ? `<h2>楽天市場で探す <span class="pr-badge">PR</span></h2>` + RAKUTEN_TERMS.map(([w, label]) => {
        const dest = `https://search.rakuten.co.jp/search/mall/${encodeURIComponent(b.name + " " + w)}/`;
        const l = window.yfRakutenBrandLink ? window.yfRakutenBrandLink(a8b, dest) : { href: SITE.rakutenLink(dest), img: "", rel: "sponsored noopener" };
        return `<a class="menu-row" href="${escM(l.href)}" target="_blank" rel="${l.rel}" data-shop="rakuten" data-item="menu-${escM(b.name)}-${w}"><span>${escM(b.name)}の${label}</span>${arrow}</a>${window.yfPixel ? window.yfPixel(l.img) : ""}`;
      }).join("")
    : "";
  // ブランドはプルダウンで選ぶ（選ぶと、その下にカテゴリ→商品が出る）
  const brandSelect = (bi) => `<h2>ブランドから探す</h2><label class="sel menu-sel"><span class="sr">ブランド</span><select id="menu-brand-sel">
      <option value=""${bi === undefined ? " selected" : ""}>ブランドを選ぶ（${brands.length}社）</option>
      ${brands.map((x, i) => { const n = products.filter((p) => p.brand === x.name).length; return `<option value="${i}"${bi === i ? " selected" : ""}>${escM(x.name)}${n ? "（" + n + "件）" : ""}</option>`; }).join("")}
    </select></label>`;
  const show = (view, bi, cat) => {
    const b = brands[bi];
    if (view === "list") {
      box.innerHTML = brandSelect();
    } else if (view === "brand") {
      const mine = products.filter((p) => p.brand === b.name);
      const cats = CAT_ORDER.filter((c) => mine.some((p) => p.category === c));
      box.innerHTML = brandSelect(bi) + `<h3 class="menu-sub">${escM(b.name)}のカテゴリ</h3>` +
        (cats.length ? `<a class="menu-row" href="${SITE_BASE}categories.html?b=${encodeURIComponent(b.name)}"><span><b>すべての商品を写真つきで見る</b></span><small>${mine.length}件</small>${arrow}</a>` +
          cats.map((c) => `<a class="menu-row" href="${SITE_BASE}categories.html?b=${encodeURIComponent(b.name)}&c=${c}"><span>${CAT_LABEL[c]}</span><small>${mine.filter((p) => p.category === c).length}件</small>${arrow}</a>`).join("") : '<p class="menu-note">このブランドの商品は、まだ掲載していません。</p>') +
        rakutenSearch(b) +
        `<a class="menu-row" href="${SITE_BASE}articles.html?t=brand&q=${encodeURIComponent(b.name)}"><span>${escM(b.name)}の新しい記事</span>${arrow}</a>` + officialLink(b);
    } else {
      const mine = products.filter((p) => p.brand === b.name && p.category === cat);
      box.innerHTML = brandSelect(bi) + back("brand", b.name + "のカテゴリへ", bi) + `<h3 class="menu-sub">${escM(b.name)} ／ ${CAT_LABEL[cat]}</h3>` +
        mine.map((p) => `<a class="menu-item" href="#" data-product="${escM(p.id)}"><b>${escM(p.name)}</b><span>${escM(p.spec)}</span>${p.price ? `<small>¥${p.price.toLocaleString()}（税込）</small>` : ""}</a>`).join("") + officialLink(b);
    }
    const sel = box.querySelector("#menu-brand-sel");
    if (sel) sel.addEventListener("change", () => (sel.value === "" ? show("list") : show("brand", +sel.value)));
  };
  box.addEventListener("click", (e) => {
    const t = e.target.closest("[data-go]");
    if (!t) return;
    show(t.dataset.go, t.dataset.b === undefined ? undefined : +t.dataset.b, t.dataset.c);
  });
  // 商品をえらんだらメニューを閉じて、購入先のシートを出す（shop.js が処理する）
  box.addEventListener("click", (e) => { if (e.target.closest("[data-product]")) setTimeout(() => close(), 0); });

  let opener = null;
  const close = () => { overlay.hidden = true; document.body.style.overflow = ""; if (opener) opener.focus(); };
  openers.forEach((b) => b.addEventListener("click", () => {
    opener = b; overlay.hidden = false; document.body.style.overflow = "hidden"; loadAll();
    overlay.querySelector("#menu-q").focus();
  }));
  overlay.querySelector(".icon-btn").addEventListener("click", close);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !overlay.hidden) close(); });
});
