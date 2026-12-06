// 使い方: node tools/lint-articles.mjs [YYYY-MM-DD|all|<slug>...]
// content/auto-articles.json の記事を点検し、サイトの決まりに合わない書き方を一覧にする。
//   引数なし … 今日（日本時間）以降の日付の記事だけ
//   all     … すべての記事
//   日付    … その日以降の記事
//   slug    … 指定した記事だけ
// 問題があれば終了コード 1。--json で結果をJSONで出す（publish-from-app.mjs が使う）。
// 毎晩の点検で何度も手で直していた点（2026-12-06）を、公開前に機械で見つけるためのもの。
import fs from "node:fs";

// 本文に書かない言葉（外部媒体名・販売店・口コミ由来の表現など）
export const BANNED = [
  ["媒体名", /BE-PAL|ビーパル|GO OUT|ゴーアウト|YAMA ?HACK|ヤマハック|ねとらぼ|ギズモード|Gizmodo|OutdoorGearLab|SectionHiker|Section Hiker|The Trek|CleverHiker|Clever Hiker|Switchback Travel|GearJunkie|Outside誌|Backpacker誌|山と溪谷|山と渓谷|ワンダーフォーゲル|PEAKS|ランドネ|フィールドライフ|モノマガ|MonoMax|BRUTUS|POPEYE|FUDGE|Alpinetrek|Bergfreunde|Wiggle/i],
  ["販売店", /REI\b|Backcountry|バックカントリー\.com|Amazon(?!\.co\.jp)|アマゾン|楽天(?!市場)|好日山荘|石井スポーツ|ICI|さかいや|L-Breath|エルブレス|アルペン(?!クルーザー|ライト|ダウン)|ヒマラヤ(?!山脈)|販売店の|販売店で|ショップの掲載|欧州の|海外の販売|海外のショップ/],
  ["口コミ・レビュー", /レビュー|口コミ|クチコミ|購入者|ユーザーの声|利用者の声|評判|星[0-9０-９]|★|レビュアー|テスター/],
  ["サイト名・公式ページ", /YAMA ?FIT|ヤマフィット|公式ページ|公式サイトによると|出典：(?!.*公式)/],
  ["価格の評価・セール", /手頃|手ごろ|お手頃|お買い得|コスパ|コストパフォーマンス|セール|SALE|割引|クーポン|ポイント[0-9０-９]+倍|ブラックフライデー|在庫限り|安い/],
  ["URL", /https?:\/\/|www\./],
];
// 見出しに入れない言葉（特徴一覧に載らなくなる）
const BAD_HEAD = /価格|円|[0-9０-９]+月|[月火水木金土日]曜|週末|今週|今日/;

const FEATURE_SKIP = /^(導入|基本スペック|スペック|デメリット|注意|向いている|まとめ|街での|比較|よくある質問)/;

export function lintArticle(a) {
  const out = [];
  const add = (where, msg) => out.push({ where, msg });
  const txt = (v) => (v == null ? "" : typeof v === "object" ? (v.t || "") : String(v));
  const scan = (where, s) => {
    for (const [name, re] of BANNED) { const m = s.match(re); if (m) add(where, `${name}「${m[0]}」`); }
  };
  scan("タイトル", a.title || "");
  scan("紹介文", a.desc || "");
  const S = a.sections || [];
  if (!S.length) add("本文", "節がありません");
  if (S[0] && S[0].h !== "導入") add("節1", `先頭の節の見出しは「導入」にする（今は「${S[0].h}」）`);
  const seen = new Set();
  S.forEach((s, i) => {
    const w = `節${i + 1}「${s.h}」`;
    if (seen.has(s.h)) add(w, "同じ見出しの節が2つあります");
    seen.add(s.h);
    scan(w + "の見出し", s.h || "");
    for (const p of s.p || []) scan(w, txt(p));
    for (const p of s.ul || []) scan(w, txt(p));
    for (const p of [...(s.good || []), ...(s.bad || [])]) scan(w, txt(p));
    if (s.note) scan(w, txt(s.note));
    if (s.table) for (const r of s.table.rows || []) for (const c of r) scan(w + "の表", txt(c));
    if (/^(特徴とメリット|特徴|メリット)$/.test(s.h)) add(w, "特徴をまとめた節になっています。特徴ごとの節に分ける");
    if (!FEATURE_SKIP.test(s.h || "")) {
      if (BAD_HEAD.test(s.h)) add(w, "見出しに価格・日付・曜日を入れない（特徴一覧に載らなくなる）");
      const first = txt((s.p || [])[0]).split("。")[0];
      if (!first) add(w, "最初の文がありません");
      else if (first.length < 15) add(w, `最初の文が短すぎます（${first.length}字）`);
    }
    if (/デメリット|注意/.test(s.h) && !(s.ul || []).length && !(s.p || []).length) add(w, "注意点が空です");
    if (/デメリット|注意/.test(s.h)) for (const t of s.ul || []) { const head = txt(t).split(/[：:。]/)[0]; if (head.length > 30) add(w, `注意点は「短い見出し：本文」の形にする（画像に入るのは先頭だけ）：${head.slice(0, 20)}…`); }
    if (s.table) for (const r of s.table.rows || []) if (/^(本体)?素材$/.test(txt(r[0])) && txt(r[1]).length > 40) add(w + "の表", `素材は40字以内にする（${txt(r[1]).length}字）`);
  });
  if (!S.some((s) => /デメリット|注意/.test(s.h))) add("本文", "「デメリット・注意点」の節がありません");
  if (!S.some((s) => /まとめ/.test(s.h))) add("本文", "「まとめ」の節がありません");
  return out;
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop());
if (isMain) {
  const args = process.argv.slice(2).filter((x) => !x.startsWith("--"));
  const asJson = process.argv.includes("--json");
  const all = JSON.parse(fs.readFileSync("content/auto-articles.json", "utf8"));
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  let list;
  if (!args.length) list = all.filter((a) => (a.date || a.slug.slice(0, 10)) >= today);
  else if (args[0] === "all") list = all;
  else if (/^\d{4}-\d{2}-\d{2}$/.test(args[0])) list = all.filter((a) => (a.date || a.slug.slice(0, 10)) >= args[0]);
  else list = all.filter((a) => args.includes(a.slug));
  const res = list.map((a) => ({ slug: a.slug, issues: lintArticle(a) })).filter((r) => r.issues.length);
  if (asJson) console.log(JSON.stringify(res));
  else if (!res.length) console.log(`記事の点検: ${list.length}本、問題なし`);
  else for (const r of res) { console.log(`■ ${r.slug}`); for (const i of r.issues) console.log(`  - ${i.where}: ${i.msg}`); }
  process.exit(res.length ? 1 : 0);
}
