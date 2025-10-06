const fetch = require('node-fetch');
const config = require('../config');

class NotificationService {
  constructor() {
    this.telegramUrl = `https://api.telegram.org/bot${config.telegram.botToken}`;
  }

  async sendTelegramMessage(detection) {
    if (!config.telegram.botToken || !config.telegram.chatId) {
      console.log('Telegram not configured, skipping notification');
      return false;
    }

    try {
      const message = this.formatTelegramMessage(detection);
      const keyboard = this.createTelegramKeyboard(detection);
      
      const response = await fetch(`${this.telegramUrl}/sendMessage`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          chat_id: config.telegram.chatId,
          text: message,
          parse_mode: 'HTML',
          reply_markup: keyboard
        })
      });

      if (response.ok) {
        console.log('Telegram notification sent successfully');
        return true;
      } else {
        const error = await response.text();
        console.error('Telegram notification failed:', error);
        return false;
      }
    } catch (error) {
      console.error('Error sending Telegram notification:', error);
      return false;
    }
  }

  formatTelegramMessage(detection) {
    const explorerLink = this.getExplorerLink(detection.txHash);
    const status = detection.confirmedAt ? '✅ CONFIRMED' : '⏳ PENDING';
    
    return `
🚨 <b>Unlimited Approval Detected</b> ${status}

👤 <b>Owner:</b> <code>${detection.owner}</code>
🔗 <b>Spender:</b> <code>${detection.spender}</code>
💰 <b>Allowance:</b> ${detection.allowance.human} tokens
💎 <b>Balance:</b> ${detection.balance.human} tokens
♾️ <b>Unlimited:</b> ${detection.unlimited ? 'YES' : 'NO'}
🛡️ <b>Will Cover:</b> ${detection.willCover ? 'YES' : 'NO'}

📦 <b>Block:</b> ${detection.blockNumber}
🕐 <b>Detected:</b> ${new Date(detection.detectedAt).toLocaleString()}
${detection.confirmedAt ? `✅ <b>Confirmed:</b> ${new Date(detection.confirmedAt).toLocaleString()}` : ''}

🔗 <a href="${explorerLink}">View Transaction</a>
    `.trim();
  }

  createTelegramKeyboard(detection) {
    const baseUrl = process.env.ADMIN_BASE_URL || `http://localhost:${config.server.port}`;
    
    return {
      inline_keyboard: [
        [
          {
            text: '🔧 Open Admin Panel',
            url: `${baseUrl}/admin`
          }
        ],
        [
          {
            text: '✅ Mark Processed',
            url: `${baseUrl}/admin?action=mark&tx=${detection.txHash}`
          }
        ]
      ]
    };
  }

  async sendWebhook(detection) {
    if (!config.webhook.url) {
      console.log('Webhook not configured, skipping notification');
      return false;
    }

    try {
      const payload = {
        type: 'unlimited_approval_detected',
        detection: {
          txHash: detection.txHash,
          owner: detection.owner,
          spender: detection.spender,
          value: {
            raw: detection.value,
            human: detection.allowance.human
          },
          balance: detection.balance,
          allowance: detection.allowance,
          unlimited: detection.unlimited,
          willCover: detection.willCover,
          blockNumber: detection.blockNumber,
          detectedAt: detection.detectedAt,
          confirmedAt: detection.confirmedAt,
          processed: detection.processed,
          explorerLink: this.getExplorerLink(detection.txHash)
        },
        timestamp: new Date().toISOString()
      };

      const response = await fetch(config.webhook.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'UnlimitedApprovalMonitor/1.0'
        },
        body: JSON.stringify(payload),
        timeout: 10000
      });

      if (response.ok) {
        console.log('Webhook notification sent successfully');
        return true;
      } else {
        const error = await response.text();
        console.error('Webhook notification failed:', error);
        return false;
      }
    } catch (error) {
      console.error('Error sending webhook notification:', error);
      return false;
    }
  }

  getExplorerLink(txHash) {
    // Default to Etherscan, but this could be configurable
    return `https://etherscan.io/tx/${txHash}`;
  }

  async sendNotification(detection) {
    const results = await Promise.allSettled([
      this.sendTelegramMessage(detection),
      this.sendWebhook(detection)
    ]);

    const telegramSent = results[0].status === 'fulfilled' && results[0].value;
    const webhookSent = results[1].status === 'fulfilled' && results[1].value;

    return {
      telegram: telegramSent,
      webhook: webhookSent
    };
  }
}

module.exports = NotificationService;