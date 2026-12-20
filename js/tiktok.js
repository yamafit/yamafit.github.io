// TikTok から来た人向けのページ（tiktok.html）と、投稿文の控え（tiktok-kit.html）
// data/tiktok-videos.json の動画番号（T〇〇）ごとに、紹介した商品と購入先ボタンを出す。日付が今日より先のものは出さない。
(() => {
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const todayJST = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const ga = (name, params) => { try { if (window.gtag) window.gtag("event", name, params); } catch {} };
  const norm = (s) => String(s || "").toUpperCase().replace(/[Ｔｔ]/g, "T").replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0)).replace(/[^T0-9]/g, "").replace(/^T?0*(\d+)$/, (_, n) => "T" + n.padStart(2, "0"));
  const loadVideos = () => fetch(SITE_BASE + "data/tiktok-videos.json", { cache: "no-cache" }).then((r) => r.json()).then((d) => (d.videos || []).filter((v) => v.t && v.date <= todayJST).sort((a, b) => (b.date + b.t).localeCompare(a.date + a.t)));
  const feats = (p) => (p.features || []).map((f) => String(f).replace(/（公式記載）/g, "").replace(/と記載(されています)?/g, "").trim()).filter((f) => f && !/^不明/.test(f) && !/円|価格|手頃|抑えめ|コスパ|安い|高め|セール/.test(f)).slice(0, 3);

  async function landing() {
    const box = document.getElementById("tt-list");
    if (!box) return;
    const [videos, all] = await Promise.all([loadVideos(), loadProducts()]).catch(() => [[], []]);
    const byId = Object.fromEntries(all.map((p) => [p.id, p]));
    const card = (v) => {
      const items = (v.items || []).length ? `<ul class="tt-items">${v.items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "";
      const prods = (v.products || []).map((id) => byId[id]).filter(Boolean).map((p) => {
        const { buttons } = offerButtons(p);
        const f = feats(p);
        return `<div class="tt-prod">
          <div class="res-row">${imgOrNone(p, "thumb--sm")}<span class="res-text"><b>${esc(p.brand)} ${esc(p.name)}</b>${f.length ? `<span class="spec">${f.map(esc).join("／")}</span>` : ""}</span></div>
          <div class="buy-list">${buttons}</div>
          <div class="tt-links">${p.ai_article ? `<a href="${SITE_BASE}articles/${esc(p.ai_article)}.html">紹介記事を読む →</a>` : ""}<a href="${SITE_BASE}products/${esc(p.id)}.html">詳しい情報を見る →</a></div>
        </div>`;
      }).join("");
      return `<section class="tt-card" id="${esc(v.t)}" data-t="${esc(v.t)}"><div class="tt-head"><span class="tt-num">${esc(v.t)}</span><h2>${esc(v.title || v.hook || "")}</h2></div>${items}${prods}</section>`;
    };
    const render = (list, msg) => { box.innerHTML = (msg ? `<p class="sub">${esc(msg)}</p>` : "") + (list.map(card).join("") || '<div class="empty">まだ動画はありません。</div>'); };
    render(videos);
    const input = document.getElementById("tt-q");
    const go = () => {
      const q = norm(input.value);
      if (!q || q === "T") return render(videos);
      const hit = videos.filter((v) => v.t === q);
      ga("tiktok_number_search", { t_number: q, found: hit.length ? 1 : 0 });
      render(hit.length ? hit : videos, hit.length ? "" : `${input.value} の動画は見つかりませんでした。新しい順に全部を表示しています。`);
    };
    document.getElementById("tt-form").addEventListener("submit", (e) => { e.preventDefault(); go(); });
    const want = norm(new URLSearchParams(location.search).get("t") || location.hash.slice(1));
    if (want && want !== "T") { input.value = want; go(); }
    box.addEventListener("click", (e) => {
      const a = e.target.closest("a[data-shop]");
      if (a) ga("tiktok_affiliate_click", { t_number: (a.closest("[data-t]") || {}).dataset?.t || "", item_id: a.dataset.item || "", shop: a.dataset.shop });
    });
    const src = new URLSearchParams(location.search).get("utm_source") || "";
    ga("tiktok_landing", { source: src || "direct" });
  }

  async function kit() {
    const box = document.getElementById("kit-list");
    if (!box) return;
    const all = await fetch(SITE_BASE + "data/tiktok-videos.json", { cache: "no-cache" }).then((r) => r.json()).then((d) => d.videos || []).catch(() => []);
    const list = all.filter((v) => v.date >= new Date(Date.now() + 9 * 3600e3 - 7 * 864e5).toISOString().slice(0, 10)).sort((a, b) => (a.date + a.t).localeCompare(b.date + b.t));
    box.innerHTML = list.map((v, i) => `<section class="tt-card"><div class="tt-head"><span class="tt-num">${esc(v.t)}</span><h2>${esc(v.date)}（${esc(v.format || (v.kind === "auto" ? "自動の下書き" : ""))}）${esc(v.title || "")}</h2></div>
      <p class="sub">最初に出す一文：${esc(v.hook || "")}</p>
      <textarea readonly rows="9" id="cap${i}" style="width:100%;font-size:14px">${esc(v.caption || "")}</textarea>
      <button class="shop-btn" type="button" data-copy="cap${i}"><span>投稿文をコピー</span></button></section>`).join("") || '<div class="empty">今週の分はありません。</div>';
    box.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-copy]");
      if (!b) return;
      const ta = document.getElementById(b.dataset.copy);
      try { await navigator.clipboard.writeText(ta.value); } catch { ta.select(); document.execCommand("copy"); }
      b.querySelector("span").textContent = "コピーしました";
    });
  }
  document.addEventListener("DOMContentLoaded", () => { landing(); kit(); });
})();
