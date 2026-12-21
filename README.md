# cloudflare-cost-to-line

This Cloudflare Worker sends a daily LINE message with your month-to-date
Cloudflare usage charges and a month-end forecast. It works on the
[Workers Free plan][workers-free]. You can also send a report on demand
from GitHub Actions.

## Charges and notifications

The Worker reads daily charges in USD from the
[Billable Usage API v1 (Alpha)][usage-api]. Each day starts at midnight UTC.
The API covers [usage-based charges][billable-usage] and excludes custom
Enterprise contracts. Your final bill may differ because of taxes, credits,
and billing adjustments.

The Worker averages the daily charges for the seven days ending on the latest
reported date. It multiplies that average by the number of days left in the
month, including days still awaiting usage data. It then adds the charges
recorded this month and any fixed monthly cost you set.

The forecast can be inaccurate if you exceed a free allowance, move between
pricing tiers, or see a sudden spike in usage.

[LINE counts messages per recipient][line-pricing], including messages sent
to groups.

## Setup

- Create a GitHub environment named `production` and allow deployments only
  from `main`. Add the secrets and optional variables below to that environment.
- In the branch protection rules for `main`, require the GitHub Actions
  `check` job to pass.

### Secrets

- `CLOUDFLARE_ACCOUNT_ID` is the target account's 32-digit hexadecimal ID.
- `CLOUDFLARE_API_TOKEN` needs `Workers Admin` to create the Worker on the
  first deployment. For subsequent deployments, select the Worker under
  `Individual Workers` and grant `Editor` access.
- `BILLING_API_TOKEN` needs `Billing Read` for the target account.
- `LINE_CHANNEL_ACCESS_TOKEN` is your LINE [channel access token][line-token].
- For `LINE_RECIPIENT_ID`, use the [user ID][line-user-id] of someone who has
  added your LINE Official Account as a friend, or the
  [group ID][line-group-id] of a group your account has joined.
  - To obtain a group ID, set up a separate webhook receiver.

### Optional variables

Set these variables in `production` to override the defaults in
[cloudflare.config.ts](cloudflare.config.ts) and
[scripts/settings.ts](scripts/settings.ts).

- `WORKER_NAME` selects the Worker to deploy.
- `TIME_ZONE` determines the reporting month and notification date.
- `DAILY_CRON` schedules one notification per day in UTC.
- `MONTHLY_FIXED_COST_USD` adds a fixed monthly amount to the forecast.

Changing the Worker name leaves the old Worker's cron trigger active.
The Worker suppresses duplicate daily notifications by date in `TIME_ZONE`.
Daylight saving time changes can cause it to skip a notification or a date.

## Deployment and notifications

### Automatic deployment

After a merge to `main`, [CI](.github/workflows/ci.yml) deploys the commit
to production if it passes the checks and is still the latest commit on
`main` just before deployment.

Change the configuration in the repository or in the `production` environment
on GitHub. For routine code, configuration, and secret updates, avoid editing
the Worker in the Cloudflare dashboard. Dashboard edits may require additional
read permissions to compare settings during the next deployment.

### Manual runs

Select `main` when running either workflow in GitHub Actions.

- Run `CI` to redeploy or apply changes to GitHub settings or secrets.
  - Use the latest `CI` workflow. Do not rerun an old `Deploy` job.
  - If deployment fails, enable `debug` to log diagnostic information about
    API requests.
- Run `Send cost notification now` to send a report using the current GitHub
  settings. Each run sends a new report without deploying the Worker.

Manual reports are independent of daily duplicate checks. A successful manual
run does not verify that the deployed Worker or its cron trigger is working.

## Run locally

1. Create `.dev.vars` in the repository root. Add all the secrets listed above
   except `CLOUDFLARE_API_TOKEN`. Use `ACCOUNT_ID` in place of
   `CLOUDFLARE_ACCOUNT_ID`. **Use a test recipient.** Running the scheduled
   handler locally sends a real LINE message.
2. Install the dependencies and start the development server.

   ```sh
   npm ci --engine-strict --strict-allow-scripts
   npm run dev
   ```

3. Once the server is ready, trigger the daily job from a second terminal.

   ```sh
   curl http://localhost:8787/cdn-cgi/local/scheduled
   ```

`cf dev` stores notification history in `.cloudflare/state/` across restarts.
The Worker skips a daily notification if it is already in progress or has
already been sent for that date.

## Update dependencies

- Review the changes and install scripts in every dependency update,
  including Dependabot pull requests.
- If npm reports `ESTRICTALLOWSCRIPTS`, run `npm install-scripts ls` to
  find packages awaiting a decision.
- If a script must run, review it and allow only that version in the same
  pull request.
- Deny the `workerd` install script for all versions. Include npm's optional
  dependencies so npm installs the binary for your operating system.
- Keep checks such as `--strict-allow-scripts` enabled. Do not grant
  permanent approval to every version of a package.
- Keep `@types/node` on the same major version as `node-version` in the
  workflows. Dependabot skips routine major updates to `@types/node`. Move
  both to Node.js 26 in the same pull request by October 2027, six months
  before Node.js 24 reaches end-of-life on 2028-04-30.

[workers-free]: https://developers.cloudflare.com/durable-objects/platform/pricing/
[usage-api]: https://developers.cloudflare.com/api/resources/billing/subresources/usage/methods/get_account_usage_v1/
[billable-usage]: https://developers.cloudflare.com/billing/manage/billable-usage/
[line-pricing]: https://developers.line.biz/en/docs/messaging-api/pricing/
[line-token]: https://developers.line.biz/en/docs/basics/channel-access-token/#long-lived-channel-access-token
[line-user-id]: https://developers.line.biz/en/docs/messaging-api/getting-user-ids/
[line-group-id]: https://developers.line.biz/en/docs/messaging-api/group-chats/
