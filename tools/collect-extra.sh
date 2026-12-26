#!/bin/sh
# 追加の取り込み（.github/workflows/collect-extra.yml が実行し、data/raw の変更を保存する）。取り込みたいときに書き換える。
# 2026-12-26：12/27 朝の記事の商品（メレル サーモ ローグ 4）。記事の出典のページが404だったので、公式ストアの商品一覧から探す
node tools/collect-shopify.mjs merrell merrell.jp all "thermo.?rogue|サーモ.?ローグ"
