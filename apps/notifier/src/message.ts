// Spec 022, Phase 3: the daily post, built from the same RanksResponse the
// /ranks page draws, so the post and the page it links to always agree.
// Descriptive only -- no forecast wording and no trend extension
// (Product_Principles.md §5).
import type { RanksResponse, RanksSeriesPair } from "@brokerforce/types";

export const DISCLAIMER = "Historical analytics, not financial advice.";

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** "2026-11-06" -> "Nov 6". */
export function shortDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

/** Deep link with every setting written, matching apps/web/src/ranks/urlState.ts. */
export function deepLink(terminalUrl: string, window: number, asOf: string, pair?: string): string {
  const p = new URLSearchParams();
  p.set("w", String(window));
  if (pair) p.set("pair", pair);
  p.set("range", "90");
  p.set("asOf", asOf);
  p.set("avg", "1");
  p.set("ext", "1");
  p.set("price", "1");
  return `${terminalUrl.replace(/\/+$/, "")}/ranks?${p.toString()}`;
}

/** Consecutive days, ending on the last point, at the last point's rank. */
export function heldDays(series: RanksSeriesPair | undefined): number {
  const r = series?.ranks ?? [];
  if (r.length === 0) return 0;
  const rank = r[r.length - 1]!.rank;
  let n = 0;
  for (let i = r.length - 1; i >= 0 && r[i]!.rank === rank; i--) n++;
  return n;
}

/** How today's rank sits against the pair's 7-day average rank. */
export function movement(rank: number, avg7: number | null, held: number): string {
  if (avg7 === null) return "new";
  const ref = Math.round(avg7);
  if (rank < avg7 - 0.5) return `↑ from #${ref} avg`;
  if (rank > avg7 + 0.5) return `↓ from #${ref} avg`;
  return held > 1 ? `held #${rank} (${held} days)` : `held #${rank}`;
}

export interface Post {
  text: string;
  url: string;
}

export function buildPost(r: RanksResponse, terminalUrl: string): Post | null {
  if (!r.asOf || r.top.length === 0) return null;
  const top = r.top.filter((t) => !t.searched || t.rank <= 10).slice(0, 10);
  const seriesOf = (id: string) => r.series.find((s) => s.pairId === id);

  const lines = [`<b>BrokerForce · ORT print · ${r.window}d · ${shortDate(r.asOf)}</b>`];
  for (const t of top) {
    const pair = escapeHtml(`${t.assetA}/${t.assetB}`);
    lines.push(`${t.rank}. ${pair}  ${t.score.toFixed(1)}  ${movement(t.rank, t.avg7, heldDays(seriesOf(t.pairId)))}`);
  }

  // Biggest climber: the steepest 14-day move toward #1 (negative slope).
  const climber = top
    .filter((t) => t.trendSlope !== null && t.trendSlope < 0)
    .sort((a, b) => a.trendSlope! - b.trendSlope!)[0];
  if (climber) {
    const perWeek = Math.round(-climber.trendSlope! * 7 * 10) / 10;
    lines.push("", `Biggest climber in the top 10: ${escapeHtml(`${climber.assetA}/${climber.assetB}`)} (+${perWeek.toFixed(1)} places/wk)`);
  }
  lines.push("", `<i>${DISCLAIMER}</i>`);
  return { text: lines.join("\n"), url: deepLink(terminalUrl, r.window, r.asOf) };
}
