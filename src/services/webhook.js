import config from '../config/index.js';

class WebhookService {
  constructor() {
    this.maxRetries = config.webhookMaxRetries;
    this.retryDelay = config.webhookRetryDelay;
  }

  /**
   * Send webhook notification with retry logic
   */
  async sendNotification(detection) {
    if (!config.webhookUrl) {
      return false;
    }

    const payload = this.buildPayload(detection);
    return await this.sendWithRetry(payload);
  }

  /**
   * Build webhook payload
   */
  buildPayload(detection) {
    const {
      txHash,
      owner,
      spender,
      token,
      value,
      balance,
      blockNumber,
      detectedAt,
      confirmedAt,
      unlimited,
      willCover,
      decimals,
    } = detection;

    return {
      event: 'unlimited_approval_detected',
      timestamp: new Date().toISOString(),
      data: {
        txHash,
        owner,
        spender,
        token,
        value_raw: value ? value.toString() : null,
        value_human: value ? this.formatBigInt(value, decimals) : null,
        balance_raw: balance ? balance.toString() : null,
        balance_human: balance ? this.formatBigInt(balance, decimals) : null,
        unlimited,
        willCover,
        blockNumber,
        decimals,
        detectedAt,
        confirmedAt,
        explorerLink: `${config.explorerUrl}/tx/${txHash}`,
      },
    };
  }

  /**
   * Send webhook with exponential backoff retry
   */
  async sendWithRetry(payload, attempt = 0) {
    try {
      const response = await fetch(config.webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Approval-Monitor/1.0',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000), // 10 second timeout
      });

      if (!response.ok) {
        throw new Error(`Webhook responded with status ${response.status}`);
      }

      console.log(`🔔 Webhook notification sent for tx ${payload.data.txHash}`);
      return true;
    } catch (error) {
      console.error(`❌ Webhook delivery failed (attempt ${attempt + 1}):`, error.message);

      if (attempt < this.maxRetries - 1) {
        const delay = this.retryDelay * Math.pow(2, attempt);
        console.log(`⏳ Retrying webhook in ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
        return await this.sendWithRetry(payload, attempt + 1);
      }

      console.error(`❌ Webhook failed after ${this.maxRetries} attempts`);
      return false;
    }
  }

  formatBigInt(value, decimals = 18) {
    if (!value) return '0';
    try {
      const strValue = value.toString();
      if (strValue.length <= decimals) {
        return '0.' + '0'.repeat(decimals - strValue.length) + strValue;
      }
      const intPart = strValue.slice(0, -decimals);
      const fracPart = strValue.slice(-decimals);
      return `${intPart}.${fracPart}`;
    } catch (error) {
      return value.toString();
    }
  }
}

export const webhookService = new WebhookService();
