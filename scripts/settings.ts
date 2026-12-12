// デプロイと手動通知で共通の料金設定

import { env } from "node:process";

export const accountId = env.CLOUDFLARE_ACCOUNT_ID?.trim() ?? "";
export const timeZone = env.TIME_ZONE?.trim() || "Asia/Tokyo";
export const fixedCost = env.MONTHLY_FIXED_COST_USD?.trim() || "0";
