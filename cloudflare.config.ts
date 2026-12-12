// Worker のデプロイ設定

import { bindings, defineConfig, exports, triggers } from "cf/config";
import { env } from "node:process";
import { accountId, fixedCost, timeZone } from "./scripts/settings.ts";

const name = env.WORKER_NAME?.trim() || "cloudflare-cost-to-line";
const schedule = env.DAILY_CRON?.trim() || "0 15 * * *";

// 実行環境に応じてアカウント ID の取得元を切り替える
export default defineConfig(({ mode }) => {
  const local = mode === "development" || (!env.CI && env.CLOUDFLARE_ACCOUNT_ID === undefined);
  if (!local && !/^[a-f\d]{32}$/i.test(accountId)) {
    throw new Error("CLOUDFLARE_ACCOUNT_ID は32桁の16進数で指定してください。");
  }
  try {
    new Intl.DateTimeFormat("en", { timeZone });
  } catch {
    throw new Error("TIME_ZONE は有効な IANA タイムゾーンを指定してください。");
  }

  return {
    ...(!local && { accountId }),
    worker: {
      name,
      entrypoint: "src/index.ts",
      compatibilityDate: "2026-10-06",
      workersDev: false,
      previewUrls: false,
      triggers: [triggers.scheduled({ schedule })],
      env: {
        ACCOUNT_ID: local ? bindings.secret() : bindings.text(accountId),
        TIME_ZONE: bindings.text(timeZone),
        MONTHLY_FIXED_COST_USD: bindings.text(fixedCost),
        BILLING_API_TOKEN: bindings.secret(),
        LINE_CHANNEL_ACCESS_TOKEN: bindings.secret(),
        LINE_RECIPIENT_ID: bindings.secret(),
        NOTIFICATIONS: bindings.durableObject({ worker: name, exportName: "NotificationStore" }),
      },
      exports: {
        NotificationStore: exports.durableObject({ storage: "sqlite" }),
      },
    },
  };
});
