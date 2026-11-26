-- 017: one row per Telegram alert posted (spec 022, Phase 3).
--
-- The notifier claims (as_of, window, chat_id) with INSERT ... ON CONFLICT DO
-- NOTHING RETURNING before it sends, so a re-run on the same day posts
-- nothing. If the send fails, the claim is deleted so the next run retries.
-- Additive: nothing else changes.

CREATE TABLE IF NOT EXISTS telegram_alerts (
  as_of DATE NOT NULL,
  "window" SMALLINT NOT NULL CHECK ("window" IN (30, 90, 200)),
  chat_id TEXT NOT NULL,
  message_id BIGINT,
  posted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (as_of, "window", chat_id)
);
