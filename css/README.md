# css/style.css について（2026-12-22 作り直し）
- 先頭のコメントに、色・書体・○△× の考え方を書いてある。クラス名は tools/*.mjs と js/*.js が使う。
- 末尾の @font-face は css/fonts の書体（WDXL 滑油字・Barlow Condensed。どちらも SIL Open Font License）。
- ヘッダー・フッターを変えるときは tools/shell.mjs を直し、`node tools/apply-shell.mjs` と各 build-*.mjs を実行する。
- ホームの山並み：js/yamanami.js（描画）、tools/build-map.mjs（札の点数・毎日更新）、tools/terrain/build.py（地形。点数が大きく変わったときだけ）。
- 一覧用の小さい写真：tools/make_thumbs.py（attach_image.py が自動で実行）。
- 確認用：トップに ?h=6（朝焼け）?h=11（昼）?h=17（夕方）?h=21（夜）、?m=8（夏の雪の量）を付けると、時間と季節を変えて見られる。
