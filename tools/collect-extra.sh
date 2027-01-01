#!/bin/sh
# 追加の取り込み（.github/workflows/collect-extra.yml が実行し、data/raw の変更を保存する）。取り込みたいときに書き換える。
# 2027-01-01：1/2 朝の記事のザ・ノース・フェイス ホットショット（NM72302）を取り込む。商品だけの写真の場所も調べる
node tools/collect-generic.mjs tnf pack https://www.goldwin.co.jp/ap/item/i/m/NM72302
node -e '
(async()=>{const r=await fetch("https://www.goldwin.co.jp/ap/item/i/m/NM72302",{headers:{"user-agent":"Mozilla/5.0","accept-language":"ja"}});const h=await r.text();console.log("PAGE",r.status,h.length);
const s=new Set((h.match(/(?:https?:)?\/\/itemimg[^"\x27\s<>\\]*\.(?:jpg|png|webp)/g)||[]));let n=0;for(const x of s){if(n++<40)console.log("IMG",x)}
const t=h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g," ").replace(/<[^>]+>/g," ").replace(/\s+/g," ");const i=t.indexOf("ホットショット");console.log("TEXT",t.slice(i,i+3500));const k=t.indexOf("在庫");console.log("STOCK",t.slice(Math.max(0,k-200),k+500))})()'
