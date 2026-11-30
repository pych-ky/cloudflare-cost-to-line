// 料金の手動通知

import template from "../wrangler.json" with { type: "json" };
import { setTimeout as delay } from "node:timers/promises";
import { getDailyMessage } from "../src/billing.ts";
import { pushMessage } from "../src/line.ts";

const MAX_ATTEMPTS = 3;

// 料金の取得・集計に失敗したときは待って再試行
async function getDailyMessageWithRetry(env, now) {
  for (let attempts = 0; attempts < MAX_ATTEMPTS - 1; attempts++) {
    try {
      return await getDailyMessage(env, now, attempts);
    } catch {
      console.log("料金の取得・集計を再試行します。");
      await delay(60_000 * 2 ** attempts);
    }
  }
  return getDailyMessage(env, now, MAX_ATTEMPTS - 1);
}

try {
  const env = {
    ACCOUNT_ID: process.env.CLOUDFLARE_ACCOUNT_ID?.trim() ?? "",
    BILLING_API_TOKEN: process.env.BILLING_API_TOKEN?.trim() ?? "",
    TIME_ZONE: process.env.TIME_ZONE?.trim() || template.vars.TIME_ZONE,
    MONTHLY_FIXED_COST_USD: process.env.MONTHLY_FIXED_COST_USD?.trim() || template.vars.MONTHLY_FIXED_COST_USD,
  };
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN?.trim();
  const recipient = process.env.LINE_RECIPIENT_ID?.trim();
  const now = Date.now();
  const executionTime = new Intl.DateTimeFormat("ja-JP", {
    timeZone: env.TIME_ZONE, dateStyle: "short", timeStyle: "short",
  }).format(now);
  const text = await getDailyMessageWithRetry(env, now);
  const message = `【手動実行】${executionTime} (${env.TIME_ZONE})\n\n${text}`;
  const retryKey = crypto.randomUUID();
  for (let attempts = 0; attempts < MAX_ATTEMPTS; attempts++) {
    const result = await pushMessage(token, recipient, message, retryKey);
    if (result.kind === "accepted") {
      console.log("LINE が手動通知を受理しました。");
      break;
    }
    if (result.kind === "failed" || attempts === MAX_ATTEMPTS - 1) {
      console.error(`LINE 送信失敗: HTTP ${result.status ?? "応答なし"}`);
      process.exitCode = 1;
      break;
    }
    console.log("LINE の送信を同じ Retry-Key で再試行します。");
    await delay(60_000 * 2 ** attempts);
  }
} catch {
  // 個人設定を含みうる例外本文は記録しない
  console.error("手動通知失敗: production の設定を確認してください。");
  process.exitCode = 1;
}
