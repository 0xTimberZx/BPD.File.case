// Spec 022, Phase 3: post the day's ORT print to the Telegram group.
// Runs after compute-ort in the daily pipeline. A missing secret skips with a
// warning (exit 0) so the pipeline carries on; ALERT_DRY_RUN=1 prints the post.
import "dotenv/config";
import { closePool, query } from "@brokerforce/db";
import { loadRanks } from "@brokerforce/ranks";
import { loadConfig } from "./config.js";
import { buildPost } from "./message.js";
import { sendAlert } from "./telegram.js";

async function main(): Promise<number> {
  const cfg = loadConfig(process.env);
  if ("missing" in cfg) {
    console.log(`::warning::Telegram alert skipped: missing ${cfg.missing.join(", ")}`);
    return 0;
  }
  let failed = 0;
  for (const window of cfg.windows) {
    const ranks = await loadRanks({ window, asOf: null, pair: null, range: 90 });
    const post = buildPost(ranks, cfg.terminalUrl);
    if (!post || !ranks.asOf) {
      console.log(`${window}d: no scored run yet, nothing to post.`);
      continue;
    }
    if (cfg.dryRun) {
      console.log(`--- dry run: ${window}d as of ${ranks.asOf} ---\n${post.text}\n[Open in terminal] ${post.url}\n`);
      continue;
    }
    const claimed = await query(
      `INSERT INTO telegram_alerts (as_of, "window", chat_id) VALUES ($1, $2, $3)
       ON CONFLICT DO NOTHING RETURNING as_of`,
      [ranks.asOf, window, cfg.chatId]
    );
    if (claimed.length === 0) {
      console.log(`${window}d as of ${ranks.asOf}: already posted, skipping.`);
      continue;
    }
    try {
      const messageId = await sendAlert({ botToken: cfg.botToken, chatId: cfg.chatId, threadId: cfg.threadId, text: post.text, url: post.url });
      await query(`UPDATE telegram_alerts SET message_id = $4 WHERE as_of = $1 AND "window" = $2 AND chat_id = $3`, [ranks.asOf, window, cfg.chatId, messageId]);
      console.log(`${window}d as of ${ranks.asOf}: posted (message ${messageId}).`);
    } catch (err) {
      await query(`DELETE FROM telegram_alerts WHERE as_of = $1 AND "window" = $2 AND chat_id = $3`, [ranks.asOf, window, cfg.chatId]);
      console.log(`::error::${window}d alert failed and was released for retry: ${(err as Error).message}`);
      failed++;
    }
  }
  return failed ? 1 : 0;
}

main()
  .then((code) => (process.exitCode = code))
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => closePool());
