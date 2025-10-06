const fetch = require('node-fetch');
const config = require('../config');

class NotificationService {
  constructor() {
    this.retryQueue = [];
    this.maxRetries = config.monitoring.maxRetryAttempts;
    this.retryDelay = config.monitoring.retryDelay;
  }

  async sendTelegramNotification(data) {
    if (!config.telegram.botToken || !config.telegram.chatId) {
      console.log('Telegram not configured, skipping notification');
      return;
    }

    try {
      const message = this.formatTelegramMessage(data);
      const url = `https://api.telegram.org/bot${config.telegram.botToken}/sendMessage`;
      
      const payload = {
        chat_id: config.telegram.chatId,
        text: message,
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: 'Open Admin Panel',
                url: `${this.getAdminUrl()}/admin`
              },
              {
                text: 'View Transaction',
                url: data.explorer_link
              }
            ],
            [
              {
                text: 'Mark as Processed',
                url: `${this.getAdminUrl()}/admin?action=mark&tx=${data.txHash}`
              }
            ]
          ]
        }
      };

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Telegram API error: ${response.status} - ${errorText}`);
      }

      console.log('Telegram notification sent successfully');
    } catch (error) {
      console.error('Failed to send Telegram notification:', error);
      this.addToRetryQueue('telegram', data);
    }
  }

  formatTelegramMessage(data) {
    const {
      txHash,
      owner,
      spender,
      human_value,
      balance_human,
      allowance_human,
      unlimited_flag,
      willCover,
      blockNumber,
      confirmedAt,
      explorer_link
    } = data;

    const status = unlimited_flag ? '🚨 UNLIMITED' : '⚠️ LIMITED';
    const coverStatus = willCover ? '✅ WILL COVER' : '❌ WON\'T COVER';
    
    return `
${status} APPROVAL DETECTED

👤 Owner: <code>${owner}</code>
🔗 Spender: <code>${spender}</code>
💰 Allowance: ${allowance_human} tokens
💵 Balance: ${balance_human} tokens
${coverStatus}

📊 Block: ${blockNumber}
⏰ Confirmed: ${new Date(confirmedAt).toLocaleString()}
🔍 <a href="${explorer_link}">View Transaction</a>
    `.trim();
  }

  async sendWebhookNotification(data) {
    if (!config.webhook.url) {
      console.log('Webhook not configured, skipping notification');
      return;
    }

    try {
      const response = await fetch(config.webhook.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'UnlimitedApprovalMonitor/1.0'
        },
        body: JSON.stringify({
          type: 'unlimited_approval',
          timestamp: new Date().toISOString(),
          data
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Webhook error: ${response.status} - ${errorText}`);
      }

      console.log('Webhook notification sent successfully');
    } catch (error) {
      console.error('Failed to send webhook notification:', error);
      this.addToRetryQueue('webhook', data);
    }
  }

  addToRetryQueue(type, data) {
    this.retryQueue.push({
      type,
      data,
      attempts: 0,
      nextRetry: Date.now() + this.retryDelay
    });

    console.log(`Added ${type} notification to retry queue`);
  }

  startRetryProcessor() {
    setInterval(() => {
      const now = Date.now();
      const readyToRetry = this.retryQueue.filter(
        item => item.nextRetry <= now && item.attempts < this.maxRetries
      );

      for (const item of readyToRetry) {
        this.processRetryItem(item);
      }
    }, 5000); // Check every 5 seconds
  }

  async processRetryItem(item) {
    try {
      item.attempts++;
      item.nextRetry = Date.now() + (this.retryDelay * Math.pow(2, item.attempts));

      if (item.type === 'telegram') {
        await this.sendTelegramNotification(item.data);
      } else if (item.type === 'webhook') {
        await this.sendWebhookNotification(item.data);
      }

      // Remove from retry queue on success
      const index = this.retryQueue.indexOf(item);
      if (index > -1) {
        this.retryQueue.splice(index, 1);
      }

      console.log(`${item.type} notification retry successful`);
    } catch (error) {
      console.error(`${item.type} notification retry failed:`, error);
      
      if (item.attempts >= this.maxRetries) {
        console.error(`Max retries reached for ${item.type} notification, giving up`);
        const index = this.retryQueue.indexOf(item);
        if (index > -1) {
          this.retryQueue.splice(index, 1);
        }
      }
    }
  }

  getAdminUrl() {
    const port = config.server.port;
    const protocol = config.server.env === 'production' ? 'https' : 'http';
    return `${protocol}://localhost:${port}`;
  }

  getRetryQueueStats() {
    return {
      total: this.retryQueue.length,
      telegram: this.retryQueue.filter(item => item.type === 'telegram').length,
      webhook: this.retryQueue.filter(item => item.type === 'webhook').length
    };
  }
}

module.exports = new NotificationService();