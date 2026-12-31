#!/bin/sh
# 追加の取り込み（.github/workflows/collect-extra.yml が実行し、data/raw の変更を保存する）。取り込みたいときに書き換える。
# 2026-12-31：パタゴニア レトロX（23057）の公式写真の今の場所を調べるだけ（data/raw は変えない）
node -e '
(async()=>{const u="https://www.patagonia.jp/product/mens-classic-retro-x-fleece-jacket/23057.html";
const r=await fetch(u,{headers:{"user-agent":"Mozilla/5.0","accept-language":"ja"}});const h=await r.text();console.log("PAGE",r.status,r.url,h.length);
const s=new Set((h.replace(/&amp;/g,"&").match(/https:\/\/[^"\x27\s<>\\]*23057[^"\x27\s<>\\]*\.(?:jpg|png|webp)[^"\x27\s<>\\]*/g)||[]));let n=0;for(const x of s){if(n++<40)console.log("IMG",x)}
console.log("TITLE",(h.match(/<title>[^<]*/)||[])[0],JSON.stringify(h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g," ").replace(/\s+/g," ").slice(0,300)));const og=h.match(/<meta[^>]+og:image[^>]*>/i);console.log("OG",og&&og[0]);console.log("STOCK",(h.match(/schema\.org\/(InStock|OutOfStock)/g)||[]).slice(0,5).join(" "));})()'
