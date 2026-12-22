# css/style.css について（2026-12-22 作り直し・2版）
- 先頭のコメントに、色・書体・動きの考え方を書いてある。クラス名は tools/*.mjs と js/*.js が使う。
- 書体は LINE Seed JP Bold（SIL Open Font License。css/fonts）。見出しと数字だけに使い、本文は端末の書体。
- 動きは transform と opacity だけ。重い計算（WebGL など）は使わない（スマホで引っかかったため、1版の立体地図をやめた）。
- ヘッダー・フッターを変えるときは tools/shell.mjs を直し、`node tools/apply-shell.mjs` と各 build-*.mjs を実行する。
- ホームの種類の台：tools/build-map.mjs（点数。毎日更新）、写真は img/top/<種類>.webp。
- 背景の雪山：img/top/day.webp（昼）・dusk.webp（朝夕と夜）。tools/terrain/ の pano.c → go.sh → grade.py で描いたもの。ふだんは触らない。
- 商品の切り抜き：img/cut/<商品id>.webp。tools/cutout/run.py が作り、tools/make_thumbs.py が一覧用の正方形の写真（img/thumb/*-c.webp）にする。
- 確認用：トップに ?h=11（昼）?h=18（夕方）を付けると、空の色を変えて見られる。
