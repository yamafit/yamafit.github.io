// 商品画像の背景を消す（1枚 5〜10秒）。tools/cutout/run.py から呼ばれる
//   node tools/cutout/cut.mjs <入力フォルダ> <出力フォルダ>
import { removeBackground } from "@imgly/background-removal-node";
import fs from "node:fs"; import path from "node:path"; import { pathToFileURL } from "node:url";
const [src, out] = process.argv.slice(2).map((x) => path.resolve(x));
for (const f of fs.readdirSync(src).filter((x) => x.endsWith(".png") && !fs.existsSync(path.join(out, x)))) {
  const b = await removeBackground(pathToFileURL(path.join(src, f)), { model: "medium", output: { format: "image/png" } });
  fs.writeFileSync(path.join(out, f), Buffer.from(await b.arrayBuffer())); console.log("切り抜き", f);
}
