// 写真が無い商品に出すイラスト（img/icon/<名前>.svg。tools/icons.py が描く）を、商品名と仕様から決める
export const CAT_DEFAULT = { boots: "boot", pack: "pack-s", wear: "jacket", rain: "shell", pants: "pants", tent: "tent", poles: "poles" };
export function iconOf(p) {
  const n = p.name || "", c = p.category, info = [p.warmth, p.material, p.spec].join(" ");
  const has = (re) => re.test(n), hood = has(/フーディ|フーデッド|パーカ|フード|hood|parka|ストウフード/i);
  const down = has(/ダウン(?!ヒル)|down|ヌプシ|バルトロ|ビレイヤー|\d{3,4}\s?FP|feather|パフ|セリウム/i) || (c !== "tent" && /ダウン\d+％|CLEAN ?DOWN|フィルパワー|グースダウン|ダックダウン/.test(info) && !has(/シャツ|フリース/));
  const fleece = has(/フリース|fleece|ボア|パイル|ポーラテック|polartec|グリッド|コバート|カイヤナイト|R1|バラノフ|direct/i);
  if (c === "poles") return has(/フォールディング/) ? "poles-fold" : "poles";
  if (c === "tent") return has(/スリーピングバッグ|シュラフ|バッグ|Ｃ５|C5|オーロラテックス|ミニマリスム/) ? "sleep" : has(/マット/) ? "mat" : has(/ウォール|^シート/) ? "sheet" : has(/2ルーム|２ルーム|スクリーン|ランドロック|リビングシェル|コクーン/) ? "tent-l" : "tent";
  if (c === "boots") return has(/クロッグ/) ? "clog" : has(/ゲーター|ゲイター/) ? "gaiter" : has(/ロー(?:\s|$|カット)|low|トレールウォーカー|ファストパック|オフトレイル ハイク(?! ミッド)|コペック|ノーバン/i) && !has(/ミッド|mid/i) ? "shoe" : "boot";
  if (c === "pack") return has(/チョーク/) ? "chalk" : has(/クロスボディ|ショルダー|ウエスト|サコッシュ/) ? "shoulder" : has(/ロール|ボックス|ボルダリング|white|ホワイト/i) ? "roll" : (p.capacity_l || +(n.match(/(\d{2,3})/) || [0, 0])[1]) >= 35 && !has(/ブック・パック/) ? "pack-l" : "pack-s";
  if (has(/レイン ?カバー/)) return "cover";
  if (has(/スーツ/)) return "suit";
  if (c === "rain" && has(/コペック|コンシール ゴアテックス|ノーバン LD|バーテックス アルパイン/)) return has(/バーテックス/) ? "boot" : "shoe"; // 靴が雨具に入っているもの
  if (c === "pants" || (c === "rain" && has(/パンツ|pants|トラウザ/i))) return has(/ビブ|bib/i) ? "bib" : has(/3\/4/) ? "crop" : has(/ショーツ|ショートパンツ|shorts|ハーフ/i) ? "shorts" : has(/タイツ|レギンス/) ? "tights" : down ? "pants-down" : has(/ジョガー|ジョグ/) ? "jogger" : c === "rain" || has(/ゴアテックス|GORE|レイン|シェル|ティフォン|ベータ|アルファ|セイバー|2\.5L|3L|シールド/i) ? "pants-rain" : "pants";
  if (has(/ベスト|vest/i)) return down || /WARM|中わた|インサ/.test(info) || has(/パデッド|Insulation|ロフト|アトム|アルファ ライト/i) ? "vest-down" : "vest";
  if (c === "rain" && !down) return has(/スタンド|ブレザー|ウール/) ? "jacket" : "shell";
  if (down) return hood ? "down-hood" : "down";
  if (has(/ショートスリーブ/)) return has(/シャツ/) ? "shirt-short" : "tee";
  if (has(/1\/2 ?ジップ|ハーフ ?ジップ|ジップネック/)) return "half";
  if (has(/ホルター/)) return "tee";
  if (has(/シャツ/)) return "shirt";
  if (has(/ミッドレイヤー|ロングスリーブ(?!.*フーディ)/)) return "base";
  if (has(/クルー|スウェット|セーター|sweater|プルオーバー/i) && !hood) return "sweat";
  if (fleece || has(/スウェット|ウール|ニット|メリノ/)) return hood ? "fleece-hood" : "fleece";
  if (has(/アトム|インサ|insulat|インシュ|ウォーム|ハイロフト|ロフト|断熱|アルファ ライト|パウダー|パーマフロスト/i)) return hood ? "down-hood" : "down";
  return hood || has(/ウインド|ウィンド|シェル|マウンテン/) ? "wind" : "jacket";
}
