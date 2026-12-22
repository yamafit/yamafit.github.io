// ホーム：きょうの2点（朝7時・昼12時）／今週の7選／軽さと値段で見くらべる図／特集の道標／診断の入口
(() => {
  const escH = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const J = (u) => fetch(SITE_BASE + u, { cache: "no-cache" }).then((r) => r.json());
  const now = new Date(Date.now() + 9 * 3600e3), today = now.toISOString().slice(0, 10), hour = now.getUTCHours();
  const yen = (n) => `¥${n.toLocaleString()}`;
  const $ = (id) => document.getElementById(id);
  const photo = (path, crop, alt = "") => `<img src="${escH(SITE_BASE + thumbOf(path, crop))}" data-full="${escH(SITE_BASE + path)}" alt="${escH(alt)}" loading="lazy" onerror="if(this.dataset.full){this.src=this.dataset.full;this.dataset.full=''}">`;
  const md = (s) => { const [, m, d] = s.split("-").map(Number); return `${m}/${d}`; };
  const addDays = (s, n) => { const d = new Date(s + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

  // ヘッダー：山並みの上では透明、スクロールしたら白
  const head = document.querySelector(".is-home .header"), hero = document.querySelector(".hero");
  if (head && hero) { const f = () => head.classList.toggle("is-solid", scrollY > hero.offsetHeight * .45); f(); addEventListener("scroll", f, { passive: true }); }

  // 特集：期間が過ぎたものは外す
  document.querySelectorAll(".ita[data-to]").forEach((a) => { a.hidden = today < a.dataset.from || today > a.dataset.to; });
  // 診断：1問目はここで答える（js/diagnosis.js と同じ場所に覚える）
  document.querySelectorAll("[data-terrain]").forEach((a) => a.addEventListener("click", () => { try { const k = "yamafit.answers", v = JSON.parse(sessionStorage.getItem(k) || "{}"); sessionStorage.setItem(k, JSON.stringify({ ...v, terrain: a.dataset.terrain })); } catch {} }));

  // きょうの2点と今週の7選
  Promise.all([J("data/articles.json"), J("data/noon-picks.json").catch(() => ({})), J("data/home.json").catch(() => ({ products: {} }))]).then(async ([all, noon, home]) => {
    const auto = all.filter((a) => a.week); if (!auto.length) return;
    const t = auto.find((a) => a.date === today) || [...auto].filter((a) => a.date <= today).sort((a, b) => b.date.localeCompare(a.date))[0];
    const cards = [];
    if (t) cards.push(`<a class="kyo-one" href="${SITE_BASE}articles/${escH(t.slug)}.html"><span class="kyo-time">${t.date === today ? "7:00" : md(t.date)}</span><span class="kyo-img" ${t.image ? "" : 'hidden'}>${t.image ? photo(t.image, false, "") : ""}</span><b>${escH(t.title)}</b><span class="link-more">記事を読む</span></a>`);
    const n = noon[today]; let p = n && n.image && (home.products || {})[n.id];
    if (n && n.image && !p) p = ((await J("data/products.json").catch(() => ({ products: [] }))).products || []).find((x) => x.id === n.id);
    if (p) cards.push(`<a class="kyo-one" href="${SITE_BASE}products/${escH(n.id)}.html"><span class="kyo-time">12:00</span><span class="kyo-img">${photo(n.image, false, "")}</span><b>${escH(p.brand)}<br>${escH(p.name)}</b>${p.price ? `<span class="price-tag">${yen(p.price)}<small>税込</small></span>` : ""}<span class="link-more">商品を見る</span></a>`);
    else cards.push(`<div class="kyo-one"><span class="kyo-time">12:00</span><span class="kyo-img kyo-wait">${hour < 12 ? "昼の1点は、正午に出します。" : "今日の昼の1点は、準備ができしだい出します。"}</span></div>`);
    $("kyo").innerHTML = cards.join(""); $("kyo-sec").hidden = false;
    if (p && hour >= 12 && innerWidth < 760) requestAnimationFrame(() => { const k = $("kyo"); k.scrollLeft = k.scrollWidth; });

    const DAYS = ["月", "火", "水", "木", "金", "土", "日"], SLOT = ["アウター", "ザック", "アウター", "シューズ", "アウター", "ザック", "シューズ"];
    const week = auto.map((a) => a.week).sort().pop(), by = Object.fromEntries(auto.filter((a) => a.week === week).map((a) => [a.day, a]));
    $("week").innerHTML = DAYS.map((d, i) => { const a = by[i], date = addDays(week, i), cls = `day${date === today ? " is-today" : ""}`; const h = `<span class="day-h"><b>${d}</b><span>${md(date)}</span></span>`;
      return a ? `<a class="${cls}" href="${SITE_BASE}articles/${escH(a.slug)}.html">${h}<span class="day-img">${a.image ? photo(a.image, true, "") : escH(SLOT[i])}</span><span class="day-t">${escH(a.title.split("：")[0])}</span></a>`
        : `<div class="${cls} is-yet">${h}<span class="day-img">${SLOT[i]}</span><span class="day-t" style="font-weight:400;color:var(--ink-sub)">${date < today ? "準備中" : "この日の朝7時に出します"}</span></div>`; }).join("");
    $("week-sec").hidden = false;
    const cur = $("week").querySelector(".is-today"); if (cur && innerWidth < 1040) requestAnimationFrame(() => { $("week").scrollLeft = Math.max(0, cur.offsetLeft - 20); });
  }).catch(() => {});

  // 軽さと値段の図（data/plot.json：[id, ブランド, 商品名, 重さ, 価格, 写真]）
  const KN = { pack: "ザック", boots: "登山靴", wear: "ウェア", rain: "レインウェア", pants: "パンツ", tent: "テント" };
  J("data/plot.json").then((D) => {
    const plot = $("kura-plot"), card = $("kura-card"), cats = $("kura-cats"); if (!plot) return;
    const keys = Object.keys(KN).filter((k) => (D[k] || []).length > 9);
    cats.innerHTML = keys.map((k, i) => `<button class="cat" type="button" data-k="${k}"${i ? "" : ' aria-current="page"'}>${KN[k]}</button>`).join("");
    const NS = "http://www.w3.org/2000/svg", small = innerWidth < 700, W = small ? 360 : 760, H = small ? 330 : 440, L = small ? 44 : 58, B = 34, T = 16, R = 12;
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "重さと価格の図。横が重さ、縦が価格"); plot.appendChild(svg);
    const ax = document.createElementNS(NS, "g"), dots = document.createElementNS(NS, "g"), pin = document.createElementNS(NS, "g"); pin.setAttribute("class", "pin"); svg.append(ax, dots, pin);
    pin.innerHTML = `<line x1="0" x2="0" y1="0" y2="${H}"/><circle r="9"/>`;
    const N = Math.max(...keys.map((k) => D[k].length)), C = Array.from({ length: N }, () => { const c = document.createElementNS(NS, "circle"); c.setAttribute("class", "dot off"); c.setAttribute("r", small ? 5 : 6.5); c.style.transform = `translate(${W / 2}px,${H - B}px)`; dots.appendChild(c); return c; });
    const nice = (v) => { const p = 10 ** Math.floor(Math.log10(v)), n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; };
    let pts = [], sel = -1, key = "";
    const show = (k) => {
      key = k; const all = D[k], q = (i, f) => all.map((x) => x[i]).sort((a, b) => a - b)[Math.floor((all.length - 1) * f)];
      const sx = nice(q(3, .96) / 4), mx = Math.ceil(q(3, .96) / sx) * sx, sy = nice(q(4, .96) / 4), my = Math.ceil(q(4, .96) / sy) * sy;
      const X = (g) => L + (W - L - R) * g / mx, Y = (y) => H - B - (H - B - T) * y / my;
      pts = all.filter((x) => x[3] <= mx && x[4] <= my).map((x) => ({ x: X(x[3]), y: Y(x[4]), d: x }));
      let g = ""; for (let v = 0; v <= mx + 1; v += sx) g += `<text x="${X(v)}" y="${H - 10}" text-anchor="${v === 0 ? "start" : v + sx > mx ? "end" : "middle"}">${v >= 1000 ? v / 1000 + "kg" : v + "g"}</text>`;
      for (let v = 0; v <= my + 1; v += sy) g += `<line class="ax" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/>${v ? `<text x="${L - 7}" y="${Y(v) + 4}" text-anchor="end">${v / 10000}万</text>` : ""}`;
      ax.innerHTML = g;
      C.forEach((c, i) => { const p = pts[i]; c.classList.toggle("off", !p); if (p) c.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; });
      // 最初に選んでおくのは、写真のある軽めの商品
      const withImg = pts.map((p, i) => [p, i]).filter(([p]) => p.d[5]).sort((a, b) => a[0].x - b[0].x); pick(withImg.length ? withImg[Math.floor(withImg.length * .3)][1] : 0);
    };
    const pick = (i) => {
      if (i < 0 || !pts[i]) return; sel = i; const { d, x, y } = pts[i]; pin.style.transform = `translate(${x}px,${y}px)`; pin.querySelector("line").setAttribute("y2", H - B - y);
      const all = D[key], rank = all.filter((q) => q[3] < d[3]).length + 1;
      card.innerHTML = `${d[5] ? photo(d[5], true, `${d[1]} ${d[2]}`) : ""}<div><span class="eyebrow">${escH(d[1])}</span><br><b>${escH(d[2])}</b></div><div class="kura-num"><div><small>重さ</small><span>${d[3].toLocaleString()}g</span></div><div><small>価格（税込）</small><span>${yen(d[4])}</span></div></div><p class="sub">重さがわかる${KN[key]}${all.length}点のうち、軽いほうから${rank}番目。</p><div class="kura-acts"><button class="btn" type="button" data-product="${escH(d[0])}">購入先を見る</button><a class="shop-btn" style="justify-content:center" href="${SITE_BASE}products/${escH(d[0])}.html">くわしく見る</a></div>`;
    };
    const near = (e) => { const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H; let b = -1, m = 1e9; pts.forEach((p, i) => { const q = (p.x - x) ** 2 + (p.y - y) ** 2; if (q < m) { m = q; b = i; } }); if (b !== sel && m < 3600) pick(b); };
    let down = false;
    plot.addEventListener("pointerdown", (e) => { down = true; near(e); }); addEventListener("pointerup", () => { down = false; }); addEventListener("pointercancel", () => { down = false; });
    plot.addEventListener("pointermove", (e) => { if (down) near(e); });
    cats.addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (!b) return; cats.querySelectorAll("[data-k]").forEach((x) => (x === b ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current"))); show(b.dataset.k); });
    $("kura-sec").hidden = false;
    // 見えたときに、点が下から散らばる
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { io.disconnect(); show(keys[0]); } }, { rootMargin: "0px 0px -15% 0px" }); io.observe(plot);
  }).catch(() => {});
})();
