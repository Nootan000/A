const fetch = require('node-fetch');
const { config } = require('../config');
const logger = require('../utils/logger');

class WebhookService {
  constructor() {
    this.maxRetries = config.webhook.maxRetries;
    this.baseDelay = 1000; // 1 second
    this.maxDelay = 30000; // 30 seconds
  }

  async sendApprovalWebhook(approval, attempt = 1) {
    if (!config.webhook.url) {
      logger.debug('No webhook URL configured, skipping');
      return;
    }

    try {
      const payload = {
        event: 'unlimited_approval_detected',
        timestamp: new Date().toISOString(),
        data: {
          txHash: approval.txHash,
          owner: approval.owner,
          spender: approval.spender,
          token: {
            address: config.ethereum.tokenAddress,
            decimals: config.ethereum.tokenDecimals
          },
          value: {
            raw: approval.valueRaw,
            human: approval.valueHuman
          },
          balance: {
            raw: approval.balanceRaw,
            human: approval.balanceHuman
          },
          allowance: {
            raw: approval.allowanceRaw,
            human: approval.allowanceHuman
          },
          flags: {
            unlimited: approval.unlimitedFlag,
            willCover: approval.willCover
          },
          block: {
            number: approval.blockNumber,
            explorerLink: `https://etherscan.io/block/${approval.blockNumber}`
          },
          transaction: {
            hash: approval.txHash,
            explorerLink: `https://etherscan.io/tx/${approval.txHash}`
          },
          timestamps: {
            detectedAt: approval.detectedAt,
            confirmedAt: approval.confirmedAt
          }
        }
      };

      const headers = {
        'Content-Type': 'application/json',
        'User-Agent': 'approval-monitor/1.0'
      };

      // Add signature if secret is configured
      if (config.webhook.secret) {
        const crypto = require('crypto');
        const signature = crypto
          .createHmac('sha256', config.webhook.secret)
          .update(JSON.stringify(payload))
          .digest('hex');
        headers['X-Webhook-Signature'] = `sha256=${signature}`;
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), config.webhook.timeoutMs);

      const response = await fetch(config.webhook.url, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: controller.signal
      });

      clearTimeout(timeout);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const responseText = await response.text();
      logger.info(`Webhook delivered successfully (attempt ${attempt}): ${response.status}`);
      
      return {
        success: true,
        status: response.status,
        response: responseText
      };

    } catch (error) {
      logger.error(`Webhook delivery failed (attempt ${attempt}):`, error.message);

      // Retry logic
      if (attempt < this.maxRetries) {
        const delay = this.calculateBackoffDelay(attempt);
        logger.info(`Retrying webhook in ${delay}ms...`);
        
        await this.sleep(delay);
        return await this.sendApprovalWebhook(approval, attempt + 1);
      }

      logger.error(`Webhook delivery failed after ${this.maxRetries} attempts`);
      
      return {
        success: false,
        error: error.message,
        attempts: attempt
      };
    }
  }

  calculateBackoffDelay(attempt) {
    // Exponential backoff with jitter
    const exponentialDelay = this.baseDelay * Math.pow(2, attempt - 1);
    const jitter = Math.random() * 0.1 * exponentialDelay;
    return Math.min(exponentialDelay + jitter, this.maxDelay);
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async testWebhook() {
    if (!config.webhook.url) {
      return { success: false, error: 'No webhook URL configured' };
    }

    try {
      const testPayload = {
        event: 'webhook_test',
        timestamp: new Date().toISOString(),
        message: 'This is a test webhook from the approval monitor'
      };

      const headers = {
        'Content-Type': 'application/json',
        'User-Agent': 'approval-monitor/1.0'
      };

      if (config.webhook.secret) {
        const crypto = require('crypto');
        const signature = crypto
          .createHmac('sha256', config.webhook.secret)
          .update(JSON.stringify(testPayload))
          .digest('hex');
        headers['X-Webhook-Signature'] = `sha256=${signature}`;
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), config.webhook.timeoutMs);

      const response = await fetch(config.webhook.url, {
        method: 'POST',
        headers,
        body: JSON.stringify(testPayload),
        signal: controller.signal
      });

      clearTimeout(timeout);

      return {
        success: response.ok,
        status: response.status,
        statusText: response.statusText
      };

    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }
}

module.exports = new WebhookService();