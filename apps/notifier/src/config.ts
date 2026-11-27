import type { CanonicalWindow } from "@brokerforce/types";

export interface AlertConfig {
  botToken: string;
  chatId: string;
  threadId?: string;
  terminalUrl: string;
  windows: CanonicalWindow[];
  dryRun: boolean;
}

/** Returns the config, or the names of what's missing. Dry runs need no
 * Telegram secrets: they only print. */
export function loadConfig(env: NodeJS.ProcessEnv): AlertConfig | { missing: string[] } {
  const dryRun = env.ALERT_DRY_RUN === "1" || env.ALERT_DRY_RUN === "true";
  const windows = [
    ...new Set(
      (env.ALERT_WINDOWS || "30")
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((w): w is CanonicalWindow => w === 30 || w === 90 || w === 200)
    ),
  ];
  const need: [string, string | undefined][] = [["TERMINAL_URL", env.TERMINAL_URL], ["DATABASE_URL", env.DATABASE_URL]];
  if (!dryRun) need.push(["TELEGRAM_BOT_TOKEN", env.TELEGRAM_BOT_TOKEN], ["TELEGRAM_GROUP_ID", env.TELEGRAM_GROUP_ID]);
  const missing = need.filter(([, v]) => !v).map(([k]) => k);
  if (missing.length) return { missing };
  return {
    botToken: env.TELEGRAM_BOT_TOKEN ?? "",
    chatId: env.TELEGRAM_GROUP_ID ?? "dry-run",
    threadId: env.TELEGRAM_THREAD_ID || undefined,
    terminalUrl: env.TERMINAL_URL!,
    windows: windows.length ? windows : [30],
    dryRun,
  };
}
