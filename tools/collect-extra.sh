#!/bin/sh
# 追加の取り込み（.github/workflows/collect-extra.yml が実行し、data/raw の変更を保存する）。取り込みたいときに書き換える。
# 2026-12-26：12/27 朝の記事の商品（メレル MTL サーモ ローグ 4 ミッド ゴアテックス ウィメンズ）。無人の公開タスクが公式ページを開けなかったため
node tools/collect-generic.mjs merrell boots https://merrell.jp/products/womens_mtl-thermo-rogue-4-mid-gore-tex
