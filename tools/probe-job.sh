#!/bin/sh
# 調査用（.github/workflows/probe.yml が実行し、結果を probe-out ブランチに置く）。中身は調べたいときに書き換える。
# 2026-12-08: ヒマラヤ・アルペンにつながるか確認し、記事の商品を各店で検索して商品ページのリンクを集める
for u in https://www.himaraya.co.jp/ https://store.alpen-group.jp/; do
  curl -sS -m 30 -o /dev/null -w "$u %{http_code} %{time_total}\n" -A "Mozilla/5.0" "$u" >> out/probe/net.txt 2>&1
done
enc() { node -e 'process.stdout.write(encodeURIComponent(process.argv[1]).replace(/%20/g,"+"))' "$1"; }
mkdir -p out/probe/hm out/probe/al
while IFS="$(printf '\t')" read -r id kw; do
  [ -z "$id" ] && continue
  q=$(enc "$kw")
  node tools/probe.mjs "https://www.himaraya.co.jp/search?q=$q" --links "/product/[0-9]+" > "out/probe/hm/$id.txt" 2>&1
  node tools/probe.mjs "https://store.alpen-group.jp/Form/Product/ProductList.aspx?swrd=$q" --links "ProductDetail\.aspx" > "out/probe/al/$id.txt" 2>&1
  sleep 1
done < tools/probe-keywords.tsv
# 検索ページの形を見るため、1件だけ本文も残す
node tools/probe.mjs "https://www.himaraya.co.jp/search?q=$(enc 'オスプレー ストラトス24')" --full > out/probe/hm-sample.txt 2>&1
node tools/probe.mjs "https://store.alpen-group.jp/Form/Product/ProductList.aspx?swrd=$(enc 'オスプレー ストラトス24')" --full > out/probe/al-sample.txt 2>&1
