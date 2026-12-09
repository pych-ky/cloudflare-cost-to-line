# cloudflare-cost-to-line

Cloudflare の当月従量料金・月末予測を LINE に日次・手動通知する[Workers Free 対応][workers-free]の Worker。

## 料金・通知

料金は [Billable Usage API v1（Alpha）][usage-api] の USD・UTC 日次明細。
[対象][billable-usage]は従量課金で、企業向け個別契約（Enterprise）は対象外。
税・クレジット・請求訂正込みの確定支払額とは異なる。

月末予測は当月の計上額に「最新の計上日までの7日間の平均日額 × 残日数」と設定した月額固定費を足した額。
残日数には未集計の日も含む。
無料枠超過・段階課金・急増は正確に予測できない。

LINE の[料金プラン][line-pricing]ではグループ宛ても受信者数で通数を数える。

## 設定

- GitHub の `production` Environment に登録し、許可ブランチを `main` のみにする
- `main` の保護ルールでは GitHub Actions の `check` 成功を必須にする

### Secrets

- `CLOUDFLARE_ACCOUNT_ID`: 対象アカウントID（32桁の16進表記）
- `CLOUDFLARE_API_TOKEN`: 初回は `Workers Admin` で Worker を作成する。
  以降は `Individual Workers` で対象 Worker を選び、`Editor` を付与する
- `BILLING_API_TOKEN`: 対象アカウントの `Billing Read`
- `LINE_CHANNEL_ACCESS_TOKEN`: [チャネルアクセストークン][line-token]
- `LINE_RECIPIENT_ID`: 友だち追加済みの[ユーザーID][line-user-id]／公式アカウント参加済みの[グループID][line-group-id]
  - グループID取得用の Webhook 受信機能は別途用意する

### Variables（任意）

[wrangler.json](wrangler.json) の既定値を上書きする場合に登録する。

- `WORKER_NAME`: デプロイ先
- `TIME_ZONE`: 集計月・通知日付のタイムゾーン
- `DAILY_CRON`: UTCで1日1回の通知時刻
- `MONTHLY_FIXED_COST_USD`: 予測に加える月額固定費（USD）

Worker 名を変えても旧 Worker の Cron は残る。
重複判定は `TIME_ZONE` の日付単位。
夏時間の切り替え時は通知の省略や日付の飛びがありうる。

## 実行

### 自動デプロイ

`main` へのマージ後、CI の検証を通ったコミットがデプロイ前の確認で引き続き `main` の最新であれば、本番に反映する。

- 設定変更は [wrangler.json](wrangler.json) または GitHub の `production` Environment で行う
- 通常のコード・設定・Secrets 更新では Cloudflare Dashboard から Worker を編集しない

Dashboard で編集すると、次回 Wrangler デプロイの設定比較に追加の読み取り権限が必要になる場合がある。

### 手動実行

GitHub Actions の手動実行は `main` を対象にする。

- `CI`: GitHub の設定・Secrets 変更後の反映や再デプロイ
  - 再デプロイには最新の CI を使い、旧 `Deploy` の実行履歴を再実行しない
  - デプロイ失敗時は `debug` を有効にし、API 通信の診断ログを出す
- `Send cost notification now`: デプロイ不要で GitHub の設定から毎回送信

手動通知は日次の重複判定とは独立する。
Worker・Cron の稼働確認にはならない。

## ローカル実行

1. リポジトリ直下の `.dev.vars` に `CLOUDFLARE_API_TOKEN` 以外の Secrets を設定する。
   `CLOUDFLARE_ACCOUNT_ID` は `ACCOUNT_ID` に読み替える。
   実際に LINE へ送信するため、検証用宛先を使う
2. 依存関係をインストールし、開発用 Worker を起動する

   ```sh
   npm ci --engine-strict --strict-allow-scripts
   npm run dev
   ```

3. 起動後、別のターミナルで日次処理を実行する

   ```sh
   curl http://localhost:8787/cdn-cgi/local/scheduled
   ```

`.wrangler/state/` に状態を保存し、同日の処理中・送信済み通知は再起動後も抑止する。

## 依存関係の更新

- Dependabot PR でも更新差分とインストールスクリプトを確認する
- `ESTRICTALLOWSCRIPTS` の場合は `npm install-scripts ls` で未判断のパッケージを確認する
- スクリプトの実行が必要な場合は内容を確認し、同じ PR で対象バージョンだけを許可する
- `workerd` のインストールスクリプトは全バージョンで拒否する。OS 別の実行ファイルを使うため、npm のオプション依存関係を含めてインストールする
- `--strict-allow-scripts` などの検査の無効化や、パッケージ単位の恒常的な許可は行わない

[workers-free]: https://developers.cloudflare.com/durable-objects/platform/pricing/
[usage-api]: https://developers.cloudflare.com/api/resources/billing/subresources/usage/methods/get_account_usage_v1/
[billable-usage]: https://developers.cloudflare.com/billing/manage/billable-usage/
[line-pricing]: https://developers.line.biz/en/docs/messaging-api/pricing/
[line-token]: https://developers.line.biz/en/docs/basics/channel-access-token/#long-lived-channel-access-token
[line-user-id]: https://developers.line.biz/en/docs/messaging-api/getting-user-ids/
[line-group-id]: https://developers.line.biz/en/docs/messaging-api/group-chats/
