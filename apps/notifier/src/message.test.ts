import { describe, it, expect } from "vitest";
import type { RanksResponse } from "@brokerforce/types";
import { buildPost, deepLink, DISCLAIMER, heldDays, movement } from "./message";
import { loadConfig } from "./config";
import { sendAlert } from "./telegram";

const ranks = {
  window: 30,
  asOf: "2026-11-06",
  latest: "2026-11-06",
  pairsRanked: 101,
  top: [
    { pairId: "a", assetA: "ETH", assetB: "XRP", rank: 1, score: 87.31, avg7: 1, trendSlope: 0, searched: false },
    { pairId: "b", assetA: "BNB", assetB: "ETH", rank: 2, score: 81.8, avg7: 6.2, trendSlope: -0.5, searched: false },
    { pairId: "c", assetA: "CRO", assetB: "SOL<x>", rank: 3, score: 81, avg7: 2.1, trendSlope: -2.03, searched: false },
  ],
  series: [
    { pairId: "a", assetA: "ETH", assetB: "XRP", ranks: [2, 1, 1, 1, 1].map((rank, i) => ({ date: `2026-11-0${i + 2}`, rank, avg7: null })), trend: [], trendSlope: 0 },
  ],
  pairs: [],
} as unknown as RanksResponse;

describe("alert post", () => {
  it("builds the spec's post shape with a disclaimer and the deep link", () => {
    const p = buildPost(ranks, "https://t.example/")!;
    const lines = p.text.split("\n");
    expect(lines[0]).toBe("<b>BrokerForce · ORT print · 30d · Nov 6</b>");
    expect(lines[1]).toBe("1. ETH/XRP  87.3  held #1 (4 days)");
    expect(lines[2]).toBe("2. BNB/ETH  81.8  ↑ from #6 avg");
    expect(lines[3]).toBe("3. CRO/SOL&lt;x&gt;  81.0  ↓ from #2 avg");
    expect(p.text).toContain("Biggest climber in the top 10: CRO/SOL&lt;x&gt; (+14.2 places/wk)");
    expect(p.text).toContain(DISCLAIMER);
    expect(p.url).toBe("https://t.example/ranks?w=30&range=90&asOf=2026-11-06&avg=1&ext=1&price=1");
  });

  it("posts nothing without a run", () => {
    expect(buildPost({ ...ranks, asOf: null }, "https://t")).toBeNull();
  });

  it("describes movement against the 7-day average", () => {
    expect(movement(4, null, 1)).toBe("new");
    expect(movement(4, 4.3, 1)).toBe("held #4");
    expect(heldDays(undefined)).toBe(0);
    expect(deepLink("https://t", 90, "2026-11-06", "CRO-SOL")).toContain("w=90&pair=CRO-SOL&range=90");
  });
});

describe("config", () => {
  it("skips when secrets are missing, except in a dry run", () => {
    expect(loadConfig({ DATABASE_URL: "x", TERMINAL_URL: "https://t" })).toEqual({ missing: ["TELEGRAM_BOT_TOKEN", "TELEGRAM_GROUP_ID"] });
    const dry = loadConfig({ DATABASE_URL: "x", TERMINAL_URL: "https://t", ALERT_DRY_RUN: "1", ALERT_WINDOWS: "90, 30,7,90" });
    expect(dry).toMatchObject({ dryRun: true, windows: [90, 30] });
  });
});

describe("sendAlert", () => {
  it("sends HTML with one URL button and surfaces refusals", async () => {
    let sent: Record<string, unknown> = {};
    const ok = (async (_u: string, init: RequestInit) => {
      sent = JSON.parse(String(init.body));
      return new Response(JSON.stringify({ ok: true, result: { message_id: 42 } }));
    }) as typeof fetch;
    expect(await sendAlert({ botToken: "t", chatId: "-1", threadId: "7", text: "hi", url: "https://t/ranks", fetch: ok })).toBe(42);
    expect(sent).toMatchObject({ chat_id: "-1", message_thread_id: 7, parse_mode: "HTML", reply_markup: { inline_keyboard: [[{ text: "Open in terminal", url: "https://t/ranks" }]] } });
    const bad = (async () => new Response(JSON.stringify({ ok: false, error_code: 400, description: "chat not found" }))) as unknown as typeof fetch;
    await expect(sendAlert({ botToken: "t", chatId: "-1", text: "hi", url: "u", fetch: bad })).rejects.toThrow("400 chat not found");
  });
});
