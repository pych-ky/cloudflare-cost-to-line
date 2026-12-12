// 料金通知 Worker の開発・ビルド設定

import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";
import { fixedCost } from "./scripts/settings.ts";
import { usdSetting } from "./src/config.ts";

// 開発時は cloudflare.config.ts の依存ファイルを Worker から読み込めないため、ここで検証する
usdSetting(fixedCost);

export default defineConfig({
  plugins: [cloudflare()],
  build: { sourcemap: false },
  server: { port: 8787 },
});
