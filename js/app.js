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

// ── 記事・商品ページ：下にとどまる「購入先を見る」。購入先の欄が画面の外にあるときだけ出す ──
document.addEventListener("DOMContentLoaded", () => {
  const box = document.querySelector("#buy[data-pid], .a-side .buy-inline[data-pid]");
  if (!box) return;
  const bar = document.createElement("div");
  bar.className = "buybar";
  bar.innerHTML = '<div class="buybar-t"><span></span><b></b></div><button class="btn" type="button">購入先を見る</button>';
  bar.querySelector("button").dataset.product = box.dataset.pid;
  document.body.appendChild(bar);
  const [name, price] = [bar.querySelector("span"), bar.querySelector("b")];
  const fill = () => {
    const side = document.querySelector(".a-side"), info = document.querySelector(".p-info");
    const n = info ? info.querySelector("h1") : side && side.querySelector(".prod-card b"), p = (info || side || document).querySelector(".price-big, .price-tag");
    if (n) name.textContent = n.textContent;
    if (p) price.textContent = (p.textContent.match(/¥[\d,]+/) || [""])[0];
  };
  fill(); setTimeout(fill, 1500);
  const others = [...document.querySelectorAll(".a-body .buy-inline, .footer")];
  let tick = false;
  const check = () => {
    tick = false;
    const inView = (x) => { const r = x.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; };
    const on = box.getBoundingClientRect().bottom < 0 && !others.some(inView);
    if (on) fill();
    bar.classList.toggle("is-on", on); document.body.classList.toggle("buy-on", on);
  };
  addEventListener("scroll", () => { if (!tick) { tick = true; requestAnimationFrame(check); } }, { passive: true });
  check();
});

// ── 記事：いま読んでいる見出しと、進み具合を上に出す ──
document.addEventListener("DOMContentLoaded", () => {
  const body = document.querySelector(".a-body"), head = document.querySelector(".doc--article .a-head");
  if (!body || !head) return;
  const hs = [...body.querySelectorAll("section > .article-h2")];
  if (hs.length < 4) return;
  const el = document.createElement("div");
  el.className = "route"; el.setAttribute("aria-hidden", "true");
  el.innerHTML = '<span class="route-now"></span><i></i>';
  head.after(el);
  const fg = el.querySelector("i"), now = el.querySelector(".route-now");
  let tick = false;
  const up = () => {
    tick = false;
    const r = body.getBoundingClientRect(), p = Math.max(0, Math.min(1, (innerHeight * .5 - r.top) / r.height));
    fg.style.transform = `scaleX(${p.toFixed(4)})`;
    const cur = [...hs].reverse().find((h) => h.getBoundingClientRect().top < innerHeight * .4);
    const t = cur ? cur.textContent : hs[0].textContent; if (now.textContent !== t) now.textContent = t;
  };
  addEventListener("scroll", () => { if (!tick) { tick = true; requestAnimationFrame(up); } }, { passive: true });
  up();
});

// ── 記事一覧：種類でしぼる ──
document.addEventListener("DOMContentLoaded", () => {
  const f = document.getElementById("a-filter"), all = document.getElementById("a-all");
  if (!f || !all) return;
  f.addEventListener("click", (e) => {
    const b = e.target.closest("[data-cat]"); if (!b) return;
    const go = () => { f.querySelectorAll("button").forEach((x) => (x === b ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current"))); all.querySelectorAll(".a-card").forEach((a) => { a.hidden = !!b.dataset.cat && a.dataset.cat !== b.dataset.cat; }); };
    document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches ? document.startViewTransition(go) : go();
  });
});

// ── ページの移り変わり：押したカードの写真が、次のページの大きい写真へつながる（対応ブラウザだけ） ──
(() => {
  const KEY = "yf-vt";
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href]"); if (!a || a.target === "_blank" || a.dataset.product) return;
    const img = a.querySelector("img"); if (!img) return;
    document.querySelectorAll("[data-vt-now]").forEach((x) => { x.style.viewTransitionName = ""; x.removeAttribute("data-vt-now"); });
    img.style.viewTransitionName = a.classList.contains("gear") ? "yf-gear" : "yf-photo"; img.dataset.vtNow = "1"; // ホームの道具は、カテゴリの見出しの道具へつながる
    try { sessionStorage.setItem(KEY, a.pathname); } catch {}
  }, true);
  addEventListener("pagereveal", (e) => {
    let to = ""; try { to = sessionStorage.getItem(KEY) || ""; sessionStorage.removeItem(KEY); } catch {}
    if (!e.viewTransition || to !== location.pathname) return;
    const img = document.querySelector("[data-vt]"); if (!img) return;
    img.style.viewTransitionName = "yf-photo"; e.viewTransition.finished.finally(() => { img.style.viewTransitionName = ""; });
  });
})();
