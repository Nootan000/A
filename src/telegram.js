import { config } from './config.js';

export async function sendTelegramMessage(text, inlineButtons = [], attempt = 0) {
  if (!config.telegramBotToken || !config.telegramChatId) return;
  const url = `https://api.telegram.org/bot${config.telegramBotToken}/sendMessage`;
  const body = {
    chat_id: config.telegramChatId,
    text,
    parse_mode: 'HTML',
    reply_markup: inlineButtons.length
      ? { inline_keyboard: [inlineButtons] }
      : undefined,
  };
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const t = await res.text();
      throw new Error(`http ${res.status}: ${t}`);
    }
  } catch (e) {
    if (attempt < 3) {
      const delay = Math.min(1000 * Math.pow(2, attempt), 8000) + Math.floor(Math.random() * 250);
      await new Promise(r => setTimeout(r, delay));
      return sendTelegramMessage(text, inlineButtons, attempt + 1);
    }
    console.error('[telegram] failed after retries', e?.message || e);
  }
}
