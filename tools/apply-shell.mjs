// 手で書いているページ（index・about・contact など）のヘッダーとフッターを、tools/shell.mjs と同じものにそろえる。
//   node tools/apply-shell.mjs   ← shell.mjs のヘッダー・フッターを変えたときに実行する
import fs from "node:fs";
import { header, footer, V } from "./shell.mjs";
const files = ["index.html", "products.html", "categories.html", "category.html", "osusume.html", "news.html", "about.html", "contact.html", "privacy.html", "terms.html", "result.html", "tiktok.html", "404.html", ...["down", "fleece", "inner", "montbell-snow"].map((n) => `tokushu/${n}.html`)];
for (const f of files) {
  if (!fs.existsSync(f)) continue;
  const rel = f === "404.html" ? "/" : f.includes("/") ? "../" : "";
  let h = fs.readFileSync(f, "utf8");
  h = h.replace(/<header class="header[\s\S]*?<\/header>/, header(rel));
  h = h.replace(/(?:<svg class="foot-yama"[\s\S]*?<\/svg>\s*)?<footer class="footer">[\s\S]*?<\/footer>/, footer(rel));
  if (!/js\/menu\.js/.test(h)) h = h.replace(/(<script src="([^"]*)js\/app\.js[^>]*><\/script>)/, `$1\n<script src="$2js/menu.js?v=${V}"></script>`);
  h = h.replace(/((?:css\/style\.css|js\/[a-z]+\.js)\?v=)\d+/g, `$1${V}`).replace('content="width=device-width, initial-scale=1"', 'content="width=device-width, initial-scale=1, viewport-fit=cover"');
  fs.writeFileSync(f, h);
}
for (const f of ["question.html", "freetext.html"]) fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace(/((?:css\/style\.css|js\/[a-z]+\.js)\?v=)\d+/g, `$1${V}`));
console.log("ヘッダーとフッターをそろえました");
