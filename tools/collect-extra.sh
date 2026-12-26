#!/bin/sh
# 追加の取り込み（.github/workflows/collect-extra.yml が実行し、data/raw の変更を保存する）。取り込みたいときに書き換える。
# 2026-12-26：メレル サーモ ローグ 4 が公式ストアの一覧に残っているかを数えるだけ（data/raw は変えない）
node -e '
(async()=>{let n=0,hit=[];for(let p=1;p<=6;p++){const r=await fetch(`https://merrell.jp/collections/all/products.json?limit=250&page=${p}`,{headers:{"user-agent":"Mozilla/5.0","accept-language":"ja"}});console.log("PAGE",p,r.status);if(!r.ok)break;const {products=[]}=await r.json();n+=products.length;for(const x of products)if(/thermo|サーモ|arctic/i.test(x.title+x.handle))hit.push(x.handle+" | "+x.title+" | "+x.variants.some(v=>v.available));if(products.length<250)break;await new Promise(s=>setTimeout(s,1500))}console.log("TOTAL",n);hit.forEach(h=>console.log("HIT",h))})()'
