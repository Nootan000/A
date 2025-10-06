import { config } from './config.js';

export async function sendWebhook(payload, attempt = 0) {
  if (!config.webhookUrl) return;
  const headers = { 'content-type': 'application/json' };
  if (config.webhookAuthHeader) headers['authorization'] = config.webhookAuthHeader;

  try {
    const res = await fetch(config.webhookUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const t = await res.text();
      throw new Error(`http ${res.status}: ${t}`);
    }
  } catch (e) {
    if (attempt < 3) {
      const delay = Math.min(1000 * Math.pow(2, attempt), 8000) + Math.floor(Math.random() * 250);
      await new Promise(r => setTimeout(r, delay));
      return sendWebhook(payload, attempt + 1);
    }
    console.error('[webhook] failed after retries', e?.message || e);
  }
}
