// TikTok の認可（リフレッシュトークンの取得）。自分のパソコンのターミナルで実行する（GitHub Actions では実行しない）
//
//   手順1: TIKTOK_CLIENT_KEY=xxxx node tools/tiktok-auth.mjs url
//          → 表示された URL をブラウザで開き、TikTok で「許可」を押す
//   手順2: 戻り先の URL（https://yamafit.github.io/?code=...&state=...）の全体をコピーして、
//          TIKTOK_CLIENT_KEY=xxxx TIKTOK_CLIENT_SECRET=yyyy node tools/tiktok-auth.mjs token "<コピーしたURL>"
//          → リフレッシュトークンが表示される。これを GitHub の Secrets「TIKTOK_REFRESH_TOKEN」に登録する
//
// 注意: Client secret とリフレッシュトークンは、チャットや GitHub のコード・ログに貼らない。
//       手順2の履歴を残したくないときは、先頭にスペースを1つ付けて実行するとよい（zsh の既定では履歴に残らない設定が多い）。
import crypto from "node:crypto";

const REDIRECT = process.env.TIKTOK_REDIRECT_URI || "https://yamafit.github.io/"; // TikTok の Login Kit に登録した Redirect URI と完全に同じにする
const SCOPES = process.env.TIKTOK_SCOPES || "user.info.basic,video.publish,video.upload";
const [cmd, arg] = process.argv.slice(2);
const key = process.env.TIKTOK_CLIENT_KEY;

if (cmd === "url") {
  if (!key) throw new Error("TIKTOK_CLIENT_KEY を環境変数に入れてください");
  const state = crypto.randomBytes(8).toString("hex");
  const u = new URL("https://www.tiktok.com/v2/auth/authorize/");
  u.search = new URLSearchParams({ client_key: key, scope: SCOPES, response_type: "code", redirect_uri: REDIRECT, state }).toString();
  console.log("次の URL をブラウザで開いて、許可してください:\n\n" + u + "\n\n（state=" + state + "。戻り先の URL の state と同じになっているか確認すると安全です）");
} else if (cmd === "token") {
  const secret = process.env.TIKTOK_CLIENT_SECRET;
  if (!key || !secret) throw new Error("TIKTOK_CLIENT_KEY と TIKTOK_CLIENT_SECRET を環境変数に入れてください");
  if (!arg) throw new Error("戻り先の URL（または code の値）を引数に渡してください");
  const code = arg.includes("code=") ? new URL(arg).searchParams.get("code") : decodeURIComponent(arg); // URL のままでも code だけでも可
  if (!code) throw new Error("URL に code がありません。もう一度、手順1からやり直してください");
  const r = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_key: key, client_secret: secret, code, grant_type: "authorization_code", redirect_uri: REDIRECT }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error || !j.refresh_token) { console.error("失敗:", r.status, j.error || "", j.error_description || ""); process.exit(1); }
  console.log("成功。付与されたスコープ:", j.scope);
  console.log("リフレッシュトークンの有効期間:", Math.round(j.refresh_expires_in / 86400), "日");
  console.log("\nGitHub の Secrets「TIKTOK_REFRESH_TOKEN」に、次の値を登録してください（他の場所には貼らない）:\n\n" + j.refresh_token + "\n");
} else {
  console.error("使い方: node tools/tiktok-auth.mjs url | token <戻り先のURL>");
  process.exit(1);
}
