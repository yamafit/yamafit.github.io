// 診断画面と結果画面の小さな動き（選択・タグ・アコーディオン）
document.addEventListener("DOMContentLoaded", () => {
  // 選択式：1つだけ選べる
  document.querySelectorAll(".options").forEach((group) => {
    group.addEventListener("click", (e) => {
      const btn = e.target.closest(".option");
      if (!btn) return;
      group.querySelectorAll(".option").forEach((o) => o.setAttribute("aria-pressed", "false"));
      btn.setAttribute("aria-pressed", "true");
    });
  });

  // 悩みタグ：複数選択可
  document.querySelectorAll(".chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const on = chip.getAttribute("aria-pressed") === "true";
      chip.setAttribute("aria-pressed", String(!on));
    });
  });

  // アコーディオン
  document.querySelectorAll(".acc-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const open = btn.getAttribute("aria-expanded") === "true";
      btn.setAttribute("aria-expanded", String(!open));
      btn.nextElementSibling.hidden = open;
    });
  });
});

// 画面下のナビ（ホーム・記事・今週のおすすめ・カテゴリ）。カテゴリはシートを開き、アイテムやブランドから商品一覧へ進む
document.addEventListener("DOMContentLoaded", () => {
  const BASE = typeof SITE_BASE !== "undefined" ? SITE_BASE : "";
  const escN = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // 楽天の商品ページへのリンク（data-rakuten）は、計測つきのリンクに置き換える
  if (typeof SITE !== "undefined" && SITE.rakutenLink) document.querySelectorAll("a[data-rakuten]").forEach((a) => { a.href = SITE.rakutenLink(a.href); a.dataset.shop = "rakuten"; });

  const path = location.pathname.replace(/\/+$/, "/");
  const here = /\/(index\.html)?$/.test(path) ? "home" : /\/articles(\.html|\/)/.test(path) ? "articles" : /\/weekly\.html$/.test(path) ? "weekly" : /\/(products|category)(\.html|\/)/.test(path) ? "cat" : "";
  const ICON = {
    home: '<path d="M4 11l8-7 8 7v8.5a.5.5 0 0 1-.5.5H15v-6H9v6H4.5a.5.5 0 0 1-.5-.5z"/>',
    articles: '<path d="M6 3.5h9l4 4v13H6z"/><path d="M14.5 3.5v4.5H19M9 12h7M9 15.5h7"/>',
    weekly: '<path d="M12 3.5l2.6 5.3 5.9.9-4.25 4.1 1 5.8L12 16.9l-5.25 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
    cat: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  };
  const item = (id, label, href) => `<${href ? `a href="${href}"` : 'button type="button" aria-haspopup="dialog"'} class="bnav-item" data-nav="${id}"${here === id ? ' aria-current="page"' : ""}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${ICON[id]}</svg><span>${label}</span></${href ? "a" : "button"}>`;
  const nav = document.createElement("nav");
  nav.className = "bnav";
  nav.setAttribute("aria-label", "メインナビ");
  nav.innerHTML = item("home", "ホーム", BASE + "index.html") + item("articles", "記事", BASE + "articles.html") + item("weekly", "今週のおすすめ", BASE + "weekly.html") + item("cat", "カテゴリ");
  document.body.appendChild(nav);
  document.body.classList.add("has-bnav");

  // カテゴリのシート
  const CATS = [
    ["rain", "レインウェア", "products.html?g=rain"], ["wear", "ウェア", "products.html?g=wear"], ["down", "ダウン", "category.html?c=down"],
    ["pants", "パンツ", "products.html?g=pants"], ["boots", "登山靴", "products.html?g=boots"], ["pack", "ザック", "products.html?g=pack"],
    ["gtx", "ゴアテックス", "category.html?c=gtx"], ["poles", "ポール", "products.html?g=poles"], ["tent", "テント泊", "products.html?g=tent"],
  ];
  const BCAT = [["rain", "レインウェア"], ["wear", "ウェア"], ["pants", "パンツ"], ["boots", "登山靴"], ["pack", "ザック"], ["poles", "ポール"], ["tent", "テント"]];
  const arrow = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  const ov = document.createElement("div");
  ov.className = "sheet-overlay cat-sheet";
  ov.hidden = true;
  ov.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="カテゴリ">
    <div class="sheet-head"><span>カテゴリ</span><button class="icon-btn" type="button" data-close aria-label="閉じる"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="cs-tabs" role="tablist"><button type="button" role="tab" data-tab="item" aria-selected="true">アイテムから探す</button><button type="button" role="tab" data-tab="brand" aria-selected="false">ブランドから探す</button></div>
    <div class="cs-pane" data-pane="item">
      <div class="cs-grid">${CATS.map(([id, label, href]) => `<a class="cs-tile" href="${BASE}${href}"><b>${label}</b><small data-count="${id}"></small></a>`).join("")}</div>
      <a class="cs-row" href="${BASE}products.html"><span>すべての商品を見る</span><small data-count="all"></small>${arrow}</a>
      <a class="cs-row" href="${BASE}question.html"><span>装備診断で選ぶ（行き先と悩みから）</span>${arrow}</a>
    </div>
    <div class="cs-pane" data-pane="brand" hidden><p class="cs-note">読み込み中…</p></div>
  </div>`;
  document.body.appendChild(ov);
  const panes = ov.querySelectorAll(".cs-pane"), tabs = ov.querySelectorAll("[data-tab]");
  const setTab = (t) => { tabs.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === t))); panes.forEach((p) => (p.hidden = p.dataset.pane !== t)); try { sessionStorage.setItem("cs-tab", t); } catch {} };
  tabs.forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));

  let loaded = null;
  const load = () => loaded || (loaded = fetch(BASE + "data/products.json").then((r) => r.json()).then((d) => {
    const ps = d.products || [];
    const cnt = { all: ps.length };
    ps.forEach((p) => { cnt[p.category] = (cnt[p.category] || 0) + 1; });
    ov.querySelectorAll("[data-count]").forEach((el) => { const n = cnt[el.dataset.count]; if (n) el.textContent = `${n}件`; });
    const by = new Map();
    ps.forEach((p) => { if (!by.has(p.brand)) by.set(p.brand, {}); const m = by.get(p.brand); m[p.category] = (m[p.category] || 0) + 1; });
    const list = [...by.entries()].map(([b, m]) => [b, m, Object.values(m).reduce((a, x) => a + x, 0)]).sort((a, b) => b[2] - a[2]);
    ov.querySelector('[data-pane="brand"]').innerHTML = `<p class="cs-note">ブランドを選ぶと、そのブランドのカテゴリが出ます。</p>` + list.map(([b, m, n]) => `<details class="cs-brand"><summary><span>${escN(b)}</span><small>${n}件</small></summary>
      <div class="cs-bcats"><a href="${BASE}products.html?brand=${encodeURIComponent(b)}"><span>すべて</span><small>${n}件</small></a>${BCAT.filter(([c]) => m[c]).map(([c, label]) => `<a href="${BASE}products.html?brand=${encodeURIComponent(b)}&amp;g=${c}"><span>${label}</span><small>${m[c]}件</small></a>`).join("")}</div></details>`).join("");
  }).catch(() => { ov.querySelector('[data-pane="brand"]').innerHTML = '<p class="cs-note">読み込めませんでした。<a href="' + BASE + 'products.html">商品一覧</a>から探せます。</p>'; }));

  const btn = nav.querySelector('[data-nav="cat"]');
  const close = () => { ov.hidden = true; document.body.style.overflow = ""; btn.focus(); };
  btn.addEventListener("click", () => {
    let t = "item"; try { t = sessionStorage.getItem("cs-tab") || "item"; } catch {}
    setTab(t); ov.hidden = false; document.body.style.overflow = "hidden"; load();
    ov.querySelector("[data-close]").focus();
  });
  ov.addEventListener("click", (e) => { if (e.target === ov || e.target.closest("[data-close]")) close(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !ov.hidden) close(); });
});
