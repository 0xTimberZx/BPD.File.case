// Minimal Bot API sendMessage with one "Open in terminal" URL button.
export interface SendOptions {
  botToken: string;
  chatId: string;
  threadId?: string;
  text: string;
  url: string;
  fetch?: typeof fetch;
}

export async function sendAlert(o: SendOptions): Promise<number> {
  const f = o.fetch ?? fetch;
  const res = await f(`https://api.telegram.org/bot${o.botToken}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: o.chatId,
      ...(o.threadId ? { message_thread_id: Number(o.threadId) } : {}),
      text: o.text,
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
      reply_markup: { inline_keyboard: [[{ text: "Open in terminal", url: o.url }]] },
    }),
    signal: AbortSignal.timeout(20_000),
  });
  const body = (await res.json().catch(() => ({}))) as { ok?: boolean; result?: { message_id?: number }; error_code?: number; description?: string };
  if (!body.ok) throw new Error(`Telegram refused the alert: ${body.error_code ?? res.status} ${body.description ?? ""}`.trim());
  return body.result?.message_id ?? 0;
}
