#!/usr/bin/env node
// A8.net の管理画面で、ヤマフィットの商品リンク（ヒマラヤ・アルペン・楽天）を1件ずつ発行して保存する（Macで動かす）
//
//   node tools/a8-issue/a8-issue.mjs list               残りの件数を見る（ブラウザは開かない）
//   node tools/a8-issue/a8-issue.mjs run --limit 3      3件だけ作る（最初の試し）
//   node tools/a8-issue/a8-issue.mjs run                残りを全部作る（止めても続きから）
//   node tools/a8-issue/a8-issue.mjs probe              画面の部品を書き出す（うまく動かないとき）
//   node tools/a8-issue/a8-issue.mjs report             作れた分・作れなかった分を CSV に出す
//   node tools/a8-issue/a8-issue.mjs import ファイル      前に保存したコード（JSONL）を確かめて取り込む
//   node tools/a8-issue/a8-issue.mjs pending            サイトでまだA8発行のリンクになっていない件数（Macの記録は使わない）
//
// オプション: --shop himaraya|alpen|rakuten  --only-featured（InstagramとTikTokで出した商品だけ）
//             --include-womens（女性用の検索リンクも作る）  --include-brands（楽天のブランド検索も作る）
//             --wait 秒（1件ごとの間。初めは12）  --retry-failed（前に作れなかった分ももう一度）
//
// 守っていること
// - コードは A8 の画面が出したものを、画面の欄から1文字も変えずに読み取って保存する。組み立てない。
// - ログインは人がブラウザでする。パスワードや確認コードは、このプログラムに入れない。
// - px.a8.net / rpx.a8.net / hb.afl.rakuten.co.jp には、ブラウザからも接続しない（クリックに数えないため）。
// - 提携申請・設定の変更・サイトの公開・サイトのリンクの入れ替えはしない。このリポジトリのファイルは読むだけ。
// - RUN FIT（ランフィット）は選ばない。掲載サイトは小文字の「yamafit」だけ。
// - A8 に負担をかけないよう、1件ごとに間をあける。
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import readline from "node:readline/promises";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "../..");
const DIR = process.env.A8_DIR || path.join(os.homedir(), "yamafit-a8");
const F = {
  issued: path.join(DIR, "issued.jsonl"),
  failed: path.join(DIR, "failed.jsonl"),
  pages: path.join(DIR, "pages.json"),
  selectors: path.join(DIR, "selectors.json"),
  profile: path.join(DIR, "browser-profile"),
};

const SHOPS = {
  himaraya: { label: "ヒマラヤ", programId: "s00000024255001", host: "px.a8.net" },
  alpen: { label: "アルペン", programId: "s00000017210001", host: "px.a8.net" },
  rakuten: { label: "楽天", page: "https://media-console.a8.net/tool/rakuten/optional-link", host: "rpx.a8.net" },
};
const SHOP_ORDER = ["himaraya", "alpen", "rakuten"];
const BLOCK_HOSTS = /(^|\.)(px\.a8\.net|rpx\.a8\.net|hb\.afl\.rakuten\.co\.jp)$/i;
const SITE_OK = /^yamafit(?![A-Za-z])/; // 小文字の yamafit だけ（YAMAFIT と RUN FIT は外れる）

// 画面の部品の探し方。selectors.json（~/yamafit-a8/）に同じ名前で書くと、そちらを先に使う
const DEFAULT_SEL = {
  url: ['[name="textLinkUrl"]', "#textLinkUrl", '[name="linkUrl"]', '[name="rakutenUrl"]', '[name="url"]'],
  urlLabel: "リンク先URL|リンク先ＵＲＬ|楽天リンク先URL",
  text: ['[name="textLinkText"]', "#textLinkText", '[name="linkText"]', '[name="text"]'],
  textLabel: "表示テキスト",
  create: "^\\s*(商品)?リンクを作成\\s*$",
  tab: "^\\s*テキスト生成\\s*$",
};

// ---------- 引数 ----------
const argv = process.argv.slice(2);
const cmd = argv[0] || "help";
const flag = (n) => argv.includes("--" + n);
const opt = (n, d) => { const i = argv.indexOf("--" + n); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };

const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
const readJSONL = (f) => { try { return fs.readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
const append = (f, o) => { fs.mkdirSync(DIR, { recursive: true }); fs.appendFileSync(f, JSON.stringify(o) + "\n"); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = () => new Date().toISOString();

// ---------- サイトの決まり（読むだけ） ----------
function expectedA8mat() {
  const src = fs.readFileSync(path.join(REPO, "js/site.js"), "utf8");
  const get = (re) => (src.match(re) || [])[1] || "";
  const e = {
    rakuten: get(/rpx\.a8\.net\/svt\/ejp\?a8mat=([0-9A-Za-z+]+)&rakuten=y/),
    himaraya: get(/himarayaLink:[^\n]*?a8mat=([0-9A-Za-z+]+)&/),
    alpen: get(/alpenLink:[^\n]*?a8mat=([0-9A-Za-z+]+)&/),
  };
  for (const [k, v] of Object.entries(e)) if (!/^[0-9A-Z]+\+[0-9A-Z]+\+[0-9A-Z]+\+[0-9A-Z]+$/.test(v)) throw new Error(`js/site.js から ${k} の識別コードが読めません`);
  return e;
}

// 女性用などの言葉を外した検索の言葉（js/shop.js と同じ）
const kwOf = (p) => `${p.brand} ${p.name}`.replace(/\s*(Men's|Women's|ウィメンズ|メンズ|レディース|ユニセックス)\s*/g, " ").trim();

// includeHidden: data/hide-shops.json でボタンを出さない店の分も入れる（build-a8-issued が使う。発行済みは残しておくため）
function buildQueue({ includeHidden = false } = {}) {
  const products = readJSON(path.join(REPO, "data/products.json"), {}).products || [];
  if (!products.length) throw new Error("data/products.json が読めません。リポジトリのフォルダで動かしてください。");
  // InstagramとTikTokで出した商品
  const featured = new Set();
  const ids = new Set(products.map((p) => p.id));
  for (const k of Object.keys(readJSON(path.join(REPO, "data/ig-posts.json"), {}))) { const id = k.replace(/^\d{4}-\d{2}-\d{2}-/, ""); if (ids.has(id)) featured.add(id); }
  for (const v of (readJSON(path.join(REPO, "data/tiktok-videos.json"), {}).videos || [])) for (const id of v.products || []) featured.add(id);

  const map = new Map();
  const byId = new Map(products.map((p) => [p.id, p]));
  const add = (it) => {
    if (!includeHidden && it.ids.length === 1) { const p = byId.get(it.ids[0]); if (p && (p.hide_shops || []).includes(it.shop)) return; } // 店に無い商品は作らない
    const key = `${it.shop}|${it.dest}`;
    const had = map.get(key);
    if (had) { for (const id of it.ids) if (!had.ids.includes(id)) had.ids.push(id); had.featured ||= it.featured; return; }
    it.key = key; it.entered = it.shop === "rakuten" ? it.dest.split("?")[0] : it.dest; it.seq = map.size; map.set(key, it);
  };
  for (const p of products) {
    const offers = (p.offers || []).filter((o) => o.url || o.affiliate_url);
    const name = `${p.brand} ${p.name}`.trim();
    const base = { kind: "product", ids: [p.id], text: name, featured: featured.has(p.id) };
    const womens = false; // 2026-12-26 サイトの検索の言葉を直したので、女性用も普通に作る（前は「ウィ」で切れていた）
    // 楽天（js/shop.js と同じ順で飛び先を決める）
    const rk = offers.find((o) => o.shop === "rakuten" && o.affiliate_url);
    if (rk) add({ ...base, shop: "rakuten", dest: rk.url, direct: true, womens: false });
    else if (p.rakuten_url) add({ ...base, shop: "rakuten", dest: p.rakuten_url, direct: true, womens: false });
    else add({ ...base, shop: "rakuten", dest: `https://search.rakuten.co.jp/search/mall/${encodeURIComponent(kwOf(p))}/`, direct: false, womens });
    // ヒマラヤ・アルペン
    const kw = encodeURIComponent(kwOf(p)).replace(/%20/g, "+");
    const hm = offers.find((o) => o.shop === "himaraya");
    add(hm ? { ...base, shop: "himaraya", dest: hm.url, direct: true, womens: false } : { ...base, shop: "himaraya", dest: "https://www.himaraya.co.jp/search?q=" + kw, direct: false, womens });
    const al = offers.find((o) => o.shop === "alpen");
    add(al ? { ...base, shop: "alpen", dest: al.url, direct: true, womens: false } : { ...base, shop: "alpen", dest: "https://store.alpen-group.jp/Form/Product/ProductList.aspx?swrd=" + kw, direct: false, womens });
  }
  // 楽天のブランド検索（js/menu.js と js/find.js と同じ飛び先）
  const brandDest = (w) => `https://search.rakuten.co.jp/search/mall/${encodeURIComponent(w.trim())}/`;
  const bAdd = (words) => add({ kind: "brand", shop: "rakuten", ids: [], text: words.trim(), dest: brandDest(words), direct: false, womens: false, featured: false });
  for (const b of readJSON(path.join(REPO, "data/brands.json"), {}).brands || []) for (const w of ["登山靴", "ザック", "レインウェア", "ジャケット", "パンツ"]) bAdd(b.name + " " + w);
  const CW = { wear: "ジャケット", pants: "パンツ", boots: "登山靴", pack: "ザック", rain: "レインウェア" };
  const byBrand = {};
  for (const p of products) (byBrand[p.brand] ||= new Set()).add(p.category);
  for (const [b, cats] of Object.entries(byBrand)) { bAdd(b); for (const c of cats) if (CW[c]) bAdd(b + " " + CW[c]); }

  return [...map.values()].sort((a, b) => (b.featured - a.featured) || (a.kind === "brand") - (b.kind === "brand") || SHOP_ORDER.indexOf(a.shop) - SHOP_ORDER.indexOf(b.shop) || (b.direct - a.direct) || a.seq - b.seq);
}

function state() {
  const issued = new Map(readJSONL(F.issued).map((r) => [`${r.shop}|${r.dest}`, r]));
  const fails = {};
  for (const r of readJSONL(F.failed)) (fails[`${r.shop}|${r.dest}`] ||= []).push(r);
  return { issued, fails };
}
const inScope = (it) => (it.kind !== "brand" || flag("include-brands")) && (!it.womens || flag("include-womens"));

// ---------- コードの確かめ ----------
const unesc = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, "&");
const rawParam = (url, name) => { const m = url.match(new RegExp("[?&]" + name + "=([^&#]*)")); return m ? m[1] : null; };
function verify(it, code, exp) {
  if (typeof code !== "string" || !code.includes("a8mat=")) return "コードが見つからない";
  if (/169TI2/.test(code)) return "RUN FIT のコードになっている";
  const hrefs = [...code.matchAll(/<a\b[^>]*\bhref\s*=\s*"([^"]*)"/gi)].map((m) => unesc(m[1]));
  if (hrefs.length !== 1) return `リンクが${hrefs.length}個ある`;
  const href = hrefs[0];
  let u; try { u = new URL(href); } catch { return "リンクのURLが読めない"; }
  if (u.hostname !== SHOPS[it.shop].host) return `飛び先のサーバーが違う（${u.hostname}）`;
  const mat = rawParam(href, "a8mat");
  if (mat !== exp[it.shop]) return `識別コードが違う（掲載サイトか店が違う）: ${mat}`;
  for (const m of code.matchAll(/a8mat=([0-9A-Za-z+]+)/g)) if (m[1] !== exp[it.shop]) return `計測画像の識別コードが違う: ${m[1]}`;
  const red = rawParam(href, "a8ejpredirect");
  if (!red) return "飛び先が入っていない";
  let dest = decodeURIComponent(red);
  if (it.shop === "rakuten") {
    if (rawParam(href, "rakuten") !== "y") return "楽天の印がない";
    let h; try { h = new URL(dest); } catch { return "楽天の飛び先が読めない"; }
    if (h.hostname !== "hb.afl.rakuten.co.jp") return `楽天の中継先が違う（${h.hostname}）`;
    if (!h.pathname.includes("_" + exp.rakuten.replace(/\+/g, "_"))) return "楽天の中継先の識別コードが違う";
    const pc = rawParam(dest, "pc");
    if (!pc) return "楽天の飛び先（pc）がない";
    dest = decodeURIComponent(pc);
  }
  if (dest !== it.entered) return `飛び先が違う: ${dest}`;
  const am = code.match(/<a\b[^>]*>([\s\S]*?)<\/a>/i);
  const txt = am ? unesc(am[1].replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim() : "";
  if (txt !== it.text.replace(/\s+/g, " ").trim()) return `表示テキストが違う: ${txt}`;
  return "";
}

// ---------- list / report ----------
function cmdList() {
  const q = buildQueue(); const { issued, fails } = state();
  const rows = {};
  for (const it of q) {
    const g = it.kind === "brand" ? "楽天のブランド検索" : SHOPS[it.shop].label;
    const r = (rows[g] ||= { 全部: 0, 済み: 0, 残り: 0, 作れなかった: 0, "後回し（指定で作る）": 0 });
    r.全部++;
    if (issued.has(it.key)) r.済み++;
    else if (!inScope(it)) r["後回し（指定で作る）"]++;
    else if (fails[it.key]) r.作れなかった++;
    else r.残り++;
  }
  console.table(rows);
  const next = q.filter((it) => !issued.has(it.key) && inScope(it) && !(fails[it.key] && !flag("retry-failed"))).slice(0, 5);
  console.log("次に作るもの:"); for (const it of next) console.log(`  ${SHOPS[it.shop].label}｜${it.text}${it.featured ? "（紹介した商品）" : ""}`);
  console.log(`記録の場所: ${DIR}`);
}
function csvCell(v) { const s = String(v ?? ""); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
function writeCSV(f, head, rows) { fs.writeFileSync(f, "\ufeff" + [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\n") + "\n"); }
function cmdReport() {
  const { issued, fails } = state();
  writeCSV(path.join(DIR, "発行済み.csv"), ["店", "種類", "商品ID", "表示テキスト", "サイトの飛び先", "A8に入れた飛び先", "コード", "発行日時"],
    [...issued.values()].map((r) => [SHOPS[r.shop]?.label || r.shop, r.kind, (r.ids || []).join(" "), r.text, r.dest, r.entered, r.code, r.issued_at]));
  const fl = Object.entries(fails).filter(([k]) => !issued.has(k)).map(([, a]) => a[a.length - 1]);
  writeCSV(path.join(DIR, "作れなかった.csv"), ["店", "種類", "商品ID", "表示テキスト", "飛び先", "理由", "日時"],
    fl.map((r) => [SHOPS[r.shop]?.label || r.shop, r.kind, (r.ids || []).join(" "), r.text, r.dest, r.reason, r.at]));
  cmdList();
  console.log(`作れた ${issued.size}件、作れなかった ${fl.length}件。CSV: ${path.join(DIR, "発行済み.csv")} / 作れなかった.csv`);
  const why = {}; for (const r of fl) { const k = String(r.reason).split(":")[0]; why[k] = (why[k] || 0) + 1; }
  if (fl.length) { console.log("作れなかった理由:"); for (const [k, n] of Object.entries(why)) console.log(`  ${k}: ${n}件`); }
}
function cmdImport() {
  const file = argv[1];
  if (!file || !fs.existsSync(file)) { console.log("使い方: node tools/a8-issue/a8-issue.mjs import 前のファイル.jsonl"); process.exit(1); }
  const exp = expectedA8mat(); const q = buildQueue(); const { issued } = state();
  const byKey = new Map(); for (const it of q) { byKey.set(it.key, it); byKey.set(`${it.shop}|${it.entered}`, it); }
  let ok = 0, ng = 0, skip = 0;
  for (const r of readJSONL(file)) {
    const shop = r.shop || r.store; const code = r.code || r.tag || r.html; const dest = r.dest || r.url || r.to;
    const it = byKey.get(`${shop}|${dest}`);
    if (!it) { ng++; console.log(`一覧に無い: ${shop} ${dest}`); continue; }
    if (issued.has(it.key)) { skip++; continue; }
    const bad = verify(it, code, exp);
    if (bad) { ng++; console.log(`合わない（${bad}）: ${it.text}`); continue; }
    const rec = { shop: it.shop, kind: it.kind, ids: it.ids, text: it.text, dest: it.dest, entered: it.entered, code, issued_at: r.issued_at || r.at || "", imported_from: path.basename(file) };
    append(F.issued, rec); issued.set(it.key, rec); ok++;
  }
  console.log(`取り込んだ ${ok}件、合わなかった ${ng}件、もう入っていた ${skip}件`);
}

// ---------- ブラウザ ----------
let rl;
const ask = async (msg) => { rl ||= readline.createInterface({ input: process.stdin, output: process.stdout }); const a = (await rl.question("\n" + msg + "\n> ")).trim(); if (/^q$/i.test(a)) throw new Error("STOP"); return a; };

async function openBrowser() {
  let pw;
  try { pw = await import("playwright"); } catch {
    console.log("Playwright が入っていません。先に次を実行してください:\n  cd tools/a8-issue && PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install && cd ../..");
    process.exit(1);
  }
  fs.mkdirSync(F.profile, { recursive: true });
  const channel = process.env.A8_BROWSER === "chromium" ? undefined : process.env.A8_BROWSER || "chrome";
  const ctx = await pw.chromium.launchPersistentContext(F.profile, { channel, headless: false, viewport: null, args: ["--disable-blink-features=AutomationControlled"] });
  // クリックに数えられるサーバーには、どのページからも接続しない
  await ctx.route((url) => BLOCK_HOSTS.test(url.hostname), (r) => r.abort());
  ctx.on("page", async (p) => { await sleep(300); try { const h = new URL(p.url()).hostname; if (BLOCK_HOSTS.test(h)) await p.close(); } catch {} });
  const page = ctx.pages()[0] || (await ctx.newPage());
  return { ctx, page };
}

function selCfg() { return { ...DEFAULT_SEL, ...readJSON(F.selectors, {}) }; }
// 入力欄などは、画面全体（各フレーム）か、決めた範囲（scope）の中で探す
const roots = (where) => (where.frames ? where.frames() : [where]);
// 見えている最初のもの（無ければ null）
async function visibleOne(l) {
  const n = Math.min(await l.count().catch(() => 0), 20);
  for (let i = 0; i < n; i++) if (await l.nth(i).isVisible().catch(() => false)) return l.nth(i);
  return null;
}
async function firstVisible(where, list) {
  for (const fr of roots(where)) for (const css of list) {
    const v = await visibleOne(fr.locator(css));
    if (v) return v;
  }
  return null;
}
// 見出しの文字（ラベル）から欄を探す。label の結び付けが無い画面でも、見出しのすぐ後の入力欄を使う
async function byLabel(where, re) {
  for (const fr of roots(where)) {
    for (const l of [fr.getByLabel(new RegExp(re)), fr.getByPlaceholder(new RegExp(re))]) {
      const v = await visibleOne(l);
      if (v) return v;
    }
    for (const w of re.split("|")) {
      const v = await visibleOne(fr.locator(`xpath=.//*[self::th or self::dt or self::label or self::p or self::div or self::span or self::td][normalize-space(text())][contains(normalize-space(.), "${w}")][not(.//input) and not(.//textarea)]/following::*[(self::input and (not(@type) or @type="text" or @type="url")) or self::textarea][1]`));
      if (v) return v;
    }
  }
  return null;
}
// テキストのリンクの欄を探す。この画面には「バナー生成」の欄（リンク先URL・掲載サイト・作成ボタン）もあるので、
// 「表示テキスト」の欄を含む範囲（その範囲の作成ボタンまで）の中だけで、URL欄・掲載サイト・作成ボタンを使う
async function findFields(page, allowTab = true) {
  const s = selCfg();
  const look = async () => (await firstVisible(page, s.text)) || (await byLabel(page, s.textLabel));
  let text = await look();
  if (!text && allowTab) {
    // 「テキスト生成」の切り替えがあれば押してから探し直す（リンクの作成ではない）
    for (const fr of page.frames()) { const t = fr.getByText(new RegExp(s.tab)).first(); try { if ((await t.count()) && (await t.isVisible())) { await t.click(); await sleep(1500); break; } } catch {} }
    text = await look();
  }
  if (!text) return null;
  const scope = text.locator('xpath=ancestor::*[.//button[contains(normalize-space(.), "リンクを作成")] or .//input[contains(@value, "リンクを作成")]][1]');
  if (!(await scope.count().catch(() => 0))) return null;
  const url = (await firstVisible(scope, s.url)) || (await byLabel(scope, s.urlLabel));
  if (!url) return null;
  return { url, text, scope };
}
// 掲載サイトの選択肢を探し、小文字の yamafit を選ぶ（テキストのリンクの範囲の中だけ）。選べなければ理由を返す
async function chooseSite(scope) {
  const sels = scope.locator("select");
  const n = await sels.count();
  for (let i = 0; i < n; i++) {
    const sel = sels.nth(i);
    const opts = await sel.locator("option").evaluateAll((os) => os.map((o) => ({ v: o.value, t: (o.textContent || "").trim() })));
    if (!opts.some((o) => /yamafit|RUN FIT|ランフィット/i.test(o.t))) continue;
    const hits = opts.filter((o) => SITE_OK.test(o.t) && !/RUN|ランフィット/.test(o.t));
    if (hits.length !== 1) return { err: `掲載サイトの「yamafit」が${hits.length}個ある` };
    await sel.selectOption(hits[0].v);
    const cur = await sel.evaluate((s) => (s.options[s.selectedIndex]?.textContent || "").trim());
    if (!SITE_OK.test(cur)) return { err: `掲載サイトが ${cur} になっている` };
    return { ok: cur };
  }
  return { err: "掲載サイトの選択欄が見つからない（probe で画面を調べてください）" };
}
async function readCodes(page) {
  const out = [];
  for (const fr of page.frames()) {
    try {
      out.push(...(await fr.evaluate(() => {
        const a = [];
        document.querySelectorAll("textarea, input").forEach((e) => { if (e.value && e.value.includes("a8mat=")) a.push(e.value); });
        document.querySelectorAll("pre, code").forEach((e) => { const t = e.textContent; if (t && t.includes("a8mat=") && t.includes("<a")) a.push(t); });
        return a;
      })));
    } catch {}
  }
  return out;
}
async function clickCreate(scope) {
  const re = new RegExp(selCfg().create);
  for (const l of [scope.getByRole("button", { name: re }), scope.locator('input[type="submit"], input[type="button"]'), scope.getByText(re)]) {
    const n = await l.count().catch(() => 0);
    for (let i = 0; i < n; i++) {
      const b = l.nth(i);
      const label = ((await b.getAttribute("value").catch(() => null)) || (await b.innerText().catch(() => ""))).trim();
      if (!re.test(label)) continue;
      if (await b.isVisible().catch(() => false)) { await b.click(); return true; }
    }
  }
  return false;
}

// 店の名前が画面に出ているか（ヒマラヤの画面でアルペンのリンクを作らないため）。最後は発行されたコードの識別コードでも確かめる
const SHOP_WORDS = { himaraya: /ヒマラヤ|HIMARAYA|himaraya/i, alpen: /アルペン|Alpen|ALPEN/, rakuten: /楽天/ };
async function pageInfo(p, shop) {
  const pid = SHOPS[shop].programId;
  let body = "";
  try { body = await p.evaluate(() => document.body ? document.body.innerText.slice(0, 20000) : ""); } catch {}
  const f = await findFields(p, false).catch(() => null);
  const urlOk = !pid || p.url().includes(pid);
  const nameOk = SHOP_WORDS[shop].test(body);
  const login = /ログイン|本人確認/.test(body) && !f;
  return { p, f, urlOk, nameOk, login, where: (() => { try { const u = new URL(p.url()); return u.host + u.pathname; } catch { return p.url(); } })() };
}
let ACTIVE = null, CTX = null, misses = 0;
async function gotoShop(shop) {
  const pages = readJSON(F.pages, {});
  const pid = SHOPS[shop].programId;
  // 覚えた画面がなければ、A8の楽天リンクの画面（ログインが要れば、ログインの画面になる）を開いて、そこから案内する
  const target = opt("page-url") || pages[shop] || SHOPS[shop].page || SHOPS.rakuten.page;
  ACTIVE ||= CTX.pages()[0] || (await CTX.newPage());
  if (target) await ACTIVE.goto(target, { waitUntil: "domcontentloaded" }).catch(() => {});
  await ACTIVE.bringToFront().catch(() => {});
  for (;;) {
    await sleep(2000);
    // プログラムが開いた窓のタブを全部見て、この店のリンク作成の画面を探す
    const infos = [];
    for (const p of CTX.pages()) infos.push(await pageInfo(p, shop));
    let hit = infos.find((i) => i.f && (i.urlOk || i.nameOk));
    if (!hit) { // 欄が「テキスト生成」の切り替えの奥にあるとき
      const cand = infos.find((i) => !i.f && (i.urlOk || (pid && i.nameOk)));
      if (cand && (await findFields(cand.p, true))) hit = await pageInfo(cand.p, shop);
    }
    if (hit && hit.f) {
      ACTIVE = hit.p; misses = 0;
      if (pid && pages[shop] !== ACTIVE.url()) { pages[shop] = ACTIVE.url(); fs.writeFileSync(F.pages, JSON.stringify(pages, null, 1)); }
      console.log(`${SHOPS[shop].label}の画面が見つかりました: ${hit.where}`);
      return ACTIVE;
    }
    misses++;
    const login = infos.some((i) => i.login);
    // ログインの画面が無いのに見つからないときは、覚えた画面（楽天は決まった画面）を開き直してもう一度見る
    if (!login && misses === 1 && target && (pages[shop] || SHOPS[shop].page)) {
      await ACTIVE.goto(target, { waitUntil: "domcontentloaded" }).catch(() => {});
      continue;
    }
    console.log("\nプログラムの窓で今開いているタブ:");
    for (const i of infos) console.log(`  ${i.where}｜入力欄 ${i.f ? "あり" : "なし"}｜店の名前 ${i.nameOk ? "あり" : "なし"}${i.login ? "｜ログインの画面" : ""}`);
    if (misses >= 3) { const f2 = await dumpPages(shop).catch(() => ""); if (f2) console.log(`画面の部品を書き出しました（Claude に送ると直せます）: ${f2}`); }
    const known = pages[shop] || SHOPS[shop].page;
    if (login) {
      await ask(`A8.net がログインのし直し（本人確認）を求めています。このプログラムが開いた Chrome の窓（「自動テスト ソフトウェアによって制御されています」と出ている窓）でログインし直してから、Enter を押してください。\n${known ? "リンクを作る画面は、プログラムが開き直します。" : `そのあと、${SHOPS[shop].label}の「商品リンク作成」の、テキストのリンクを作る画面も出してください。`}（やめるときは q）`);
    } else {
      await ask(`このプログラムが開いた Chrome の窓（「自動テスト ソフトウェアによって制御されています」と出ている窓）で、${pid ? `${SHOPS[shop].label}の「商品リンク作成」の、テキストのリンクを作る画面` : "楽天の「任意ページリンク」の画面"}を出してください。\nいつもの Chrome ではなく、この窓で開いてください。出せたら Enter（やめるときは q）。`);
    }
    // ログインのあとは、A8のトップに戻ることが多いので、覚えた画面を開き直す
    if (login && known) await ACTIVE.goto(target, { waitUntil: "domcontentloaded" }).catch(() => {});
  }
}

async function issueOne(it, exp) {
  let f = ACTIVE ? await findFields(ACTIVE) : null;
  if (!f) { await gotoShop(it.shop); f = await findFields(ACTIVE); }
  const page = ACTIVE;
  await f.url.fill(it.entered);
  await f.text.fill(it.text);
  if ((await f.url.inputValue()) !== it.entered || (await f.text.inputValue()) !== it.text) return { err: "欄に正しく入らなかった" };
  const site = await chooseSite(f.scope);
  if (site.err) return site;
  const before = new Set(await readCodes(page));
  if (!(await clickCreate(f.scope))) return { err: "「リンクを作成」のボタンが見つからない" };
  // 出てきたコードを、画面の欄からそのまま読む
  let lastBad = "コードが出てこない";
  for (let t = 0; t < 30; t++) {
    await sleep(500);
    const codes = await readCodes(page).catch(() => []);
    const fresh = codes.filter((c) => !before.has(c));
    for (const c of fresh.length ? fresh : codes) {
      const bad = verify(it, c, exp);
      if (!bad) return { code: c, site: site.ok };
      lastBad = bad;
    }
  }
  return { err: lastBad };
}

async function cmdRun() {
  const exp = expectedA8mat();
  const limit = Number(opt("limit", "0")) || Infinity;
  const waitS = Math.max(8, Number(opt("wait", "12")) || 12);
  const shopOnly = opt("shop");
  let { issued, fails } = state();
  const todo = buildQueue().filter((it) => !issued.has(it.key) && inScope(it) && (!shopOnly || it.shop === shopOnly) && (!flag("only-featured") || it.featured) && (flag("retry-failed") || !fails[it.key]));
  console.log(`作るもの: ${Math.min(todo.length, limit)}件（残り全体 ${todo.length}件）。1件ごとに約${waitS}秒あけます。記録: ${DIR}`);
  if (!todo.length) return cmdList();
  const { ctx, page } = await openBrowser();
  CTX = ctx; ACTIVE = page;
  let made = 0, bad = 0, inRow = 0;
  const failedNow = [];
  try {
    let cur = "";
    for (const it of todo) {
      if (made + bad >= limit) break;
      if (it.shop !== cur) { await gotoShop(it.shop); cur = it.shop; }
      let r;
      try { r = await issueOne(it, exp); } catch (e) { if (e.message === "STOP") throw e; r = { err: "画面の操作で止まった: " + String(e.message).split("\n")[0] }; }
      if (r.code) {
        append(F.issued, { shop: it.shop, kind: it.kind, ids: it.ids, text: it.text, dest: it.dest, entered: it.entered, code: r.code, site: r.site, issued_at: now() });
        made++; inRow = 0;
        console.log(`✓ ${made + bad} ${SHOPS[it.shop].label}｜${it.text}`);
      } else {
        append(F.failed, { shop: it.shop, kind: it.kind, ids: it.ids, text: it.text, dest: it.dest, reason: r.err, at: now() });
        bad++; inRow++; failedNow.push(`${SHOPS[it.shop].label}｜${it.text}：${r.err}`);
        console.log(`× ${made + bad} ${SHOPS[it.shop].label}｜${it.text}：${r.err}`);
        if (inRow >= 3) {
          await ask("続けて3件うまくいきませんでした。ログインが切れたか、画面が変わったかもしれません。\nブラウザを見て直したら Enter（やめるときは q）。");
          inRow = 0; await gotoShop(it.shop);
        }
      }
      await sleep(waitS * 1000 + Math.floor(Math.random() * 4000));
      if ((made + bad) % 50 === 0) await sleep(60000); // 50件ごとに1分休む
    }
  } catch (e) {
    if (e.message !== "STOP") console.log("止まりました: " + e.message);
  } finally {
    await ctx.close().catch(() => {});
    rl?.close();
  }
  console.log(`\nこの回で作れた ${made}件、作れなかった ${bad}件。`);
  for (const l of failedNow) console.log("  " + l);
  cmdReport();
}

// 画面の部品を書き出す（入力した値やパスワードは入れない）。プログラムの窓のタブを全部
async function dumpPages(shop) {
  const tabs = [];
  for (const page of CTX.pages()) {
    const dump = [];
    for (const fr of page.frames()) {
      dump.push({ frame: fr.url().split("?")[0], items: await fr.evaluate(() => [...document.querySelectorAll("input, textarea, select, button, a[role=button], [onclick], th, label, h2, h3")].map((e) => ({
        tag: e.tagName.toLowerCase(), type: e.type || "", name: e.name || "", id: e.id || "",
        label: (e.labels && e.labels[0] ? e.labels[0].textContent : e.getAttribute("aria-label") || e.getAttribute("placeholder") || "").trim().slice(0, 60),
        text: (/^(SELECT|INPUT|TEXTAREA)$/.test(e.tagName) ? (e.tagName === "INPUT" && /button|submit/.test(e.type) ? e.value : "") : e.innerText || "").trim().slice(0, 60),
        options: e.tagName === "SELECT" ? [...e.options].map((o) => o.textContent.trim()).slice(0, 10) : undefined,
        has_code: !!(e.value && String(e.value).includes("a8mat=")), visible: !!(e.offsetWidth || e.offsetHeight),
      })).filter((x) => x.tag !== "input" || x.type !== "hidden")).catch(() => []) });
    }
    tabs.push({ url: page.url().split("?")[0] + (page.url().includes("programId=") ? "?programId=" + (page.url().match(/programId=([\w]+)/) || [])[1] : ""), dump });
  }
  fs.mkdirSync(DIR, { recursive: true });
  const out = path.join(DIR, `probe-${shop}.json`);
  fs.writeFileSync(out, JSON.stringify({ at: now(), tabs }, null, 1));
  return out;
}
async function cmdProbe() {
  const shop = opt("shop", "himaraya");
  const { ctx, page } = await openBrowser();
  CTX = ctx;
  try {
    const target = readJSON(F.pages, {})[shop] || SHOPS[shop]?.page || SHOPS.rakuten.page;
    await page.goto(target, { waitUntil: "domcontentloaded" }).catch(() => {});
    await page.bringToFront().catch(() => {});
    await ask(`この窓で A8.net にログインし、${SHOPS[shop]?.label || shop}のリンクを作る画面を出してください。出せたら Enter。`);
    console.log("画面の部品を書き出しました: " + (await dumpPages(shop)) + "\n（パスワードや入力した値は入れていません）");
  } catch (e) { if (e.message !== "STOP") throw e; } finally { await ctx.close().catch(() => {}); rl?.close(); }
}

// サイトのデータ（data/a8-issued.json と data/a8-issued-brands.json）と今の商品を比べ、まだ発行していないものを数える
function cmdPending() {
  const have = new Set([...Object.keys(readJSON(path.join(REPO, "data/a8-issued.json"), {}).links || {}), ...Object.keys(readJSON(path.join(REPO, "data/a8-issued-brands.json"), {}).links || {})]);
  const left = buildQueue().filter((it) => !have.has(it.key));
  const by = {};
  for (const it of left) { const g = it.kind === "brand" ? "楽天のブランド検索" : SHOPS[it.shop].label; by[g] = (by[g] || 0) + 1; }
  if (flag("json")) { console.log(JSON.stringify({ total: left.length, by, items: left.slice(0, 50).map((it) => ({ shop: it.shop, kind: it.kind, text: it.text })) })); return; }
  console.log(`まだA8で発行していないリンク: ${left.length}件`, by);
  for (const it of left.slice(0, 20)) console.log(`  ${SHOPS[it.shop].label}｜${it.text}`);
}

export { verify, buildQueue, expectedA8mat };
const cmds = { list: cmdList, run: cmdRun, probe: cmdProbe, report: cmdReport, import: cmdImport, pending: cmdPending };
if (process.argv[1] && import.meta.url !== pathToFileURL(path.resolve(process.argv[1])).href) { /* 読み込まれただけ */ }
else if (!cmds[cmd]) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(1, 14).map((l) => l.replace(/^\/\/ ?/, "")).join("\n")); process.exit(0); }
else await cmds[cmd]();
