const fetch = require('node-fetch');
const { config } = require('../config');
const logger = require('../utils/logger');

class TelegramService {
  constructor() {
    this.baseUrl = `https://api.telegram.org/bot${config.telegram.botToken}`;
    this.chatId = config.telegram.chatId;
  }

  async sendMessage(text, options = {}) {
    if (!config.telegram.botToken || !this.chatId) {
      logger.warn('Telegram not configured, skipping notification');
      return;
    }

    try {
      const payload = {
        chat_id: this.chatId,
        text,
        parse_mode: config.telegram.parseMode,
        disable_web_page_preview: true,
        ...options
      };

      const response = await fetch(`${this.baseUrl}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const result = await response.json();

      if (!result.ok) {
        throw new Error(`Telegram API error: ${result.description}`);
      }

      logger.info('Telegram message sent successfully');
      return result.result;

    } catch (error) {
      logger.error('Failed to send Telegram message:', error);
      throw error;
    }
  }

  async sendApprovalNotification(approval) {
    const explorerLink = this.getExplorerLink(approval.txHash);
    const ownerLink = this.getAddressLink(approval.owner);
    const spenderLink = this.getAddressLink(approval.spender);

    const message = `
🚨 <b>UNLIMITED APPROVAL DETECTED</b> 🚨

📋 <b>Details:</b>
👤 Owner: <a href="${ownerLink}">${this.formatAddress(approval.owner)}</a>
📄 Spender: <a href="${spenderLink}">${this.formatAddress(approval.spender)}</a>
💰 Token Balance: <code>${approval.balanceHuman || 'Checking...'}</code>
✅ Allowance: <code>${approval.allowanceHuman || 'Unlimited'}</code>
🏷️ Will Cover: <code>${approval.willCover ? 'YES' : 'NO'}</code>

🔗 Transaction: <a href="${explorerLink}">${this.formatAddress(approval.txHash)}</a>
📦 Block: <code>${approval.blockNumber}</code>
⏰ Detected: <code>${approval.detectedAt.toISOString()}</code>
✓ Confirmed: <code>${approval.confirmedAt ? approval.confirmedAt.toISOString() : 'Pending'}</code>

<i>⚠️ This approval allows unlimited token spending!</i>
    `.trim();

    const keyboard = {
      inline_keyboard: [
        [
          { text: '🔧 Open Admin Panel', url: `http://localhost:${config.admin.port}/admin` },
          { text: '📊 View Transaction', url: explorerLink }
        ],
        [
          { text: '✅ Mark as Processed', callback_data: `mark_processed:${approval.txHash}` }
        ]
      ]
    };

    return await this.sendMessage(message, { reply_markup: keyboard });
  }

  formatAddress(address) {
    return `${address.substring(0, 6)}...${address.substring(address.length - 4)}`;
  }

  getExplorerLink(txHash) {
    return `https://etherscan.io/tx/${txHash}`;
  }

  getAddressLink(address) {
    return `https://etherscan.io/address/${address}`;
  }

  async setupWebhook(webhookUrl) {
    try {
      const response = await fetch(`${this.baseUrl}/setWebhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: webhookUrl,
          allowed_updates: ['callback_query']
        })
      });

      const result = await response.json();
      
      if (result.ok) {
        logger.info('Telegram webhook set successfully');
      } else {
        logger.error('Failed to set Telegram webhook:', result.description);
      }

      return result.ok;
    } catch (error) {
      logger.error('Error setting Telegram webhook:', error);
      return false;
    }
  }

  async deleteWebhook() {
    try {
      const response = await fetch(`${this.baseUrl}/deleteWebhook`, {
        method: 'POST'
      });

      const result = await response.json();
      
      if (result.ok) {
        logger.info('Telegram webhook deleted');
      }

      return result.ok;
    } catch (error) {
      logger.error('Error deleting Telegram webhook:', error);
      return false;
    }
  }

  async answerCallbackQuery(callbackQueryId, text, showAlert = false) {
    try {
      const response = await fetch(`${this.baseUrl}/answerCallbackQuery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          callback_query_id: callbackQueryId,
          text,
          show_alert: showAlert
        })
      });

      const result = await response.json();
      return result.ok;
    } catch (error) {
      logger.error('Error answering callback query:', error);
      return false;
    }
  }

  async handleCallbackQuery(callbackQuery) {
    const { id, data, from } = callbackQuery;

    logger.info(`Telegram callback received: ${data} from ${from.username || from.id}`);

    if (data.startsWith('mark_processed:')) {
      const txHash = data.split(':')[1];
      
      // Send response to user
      await this.answerCallbackQuery(
        id,
        `Please use the admin panel to mark ${this.formatAddress(txHash)} as processed.`,
        false
      );

      // You could also trigger admin panel opening here
      return { action: 'mark_processed', txHash };
    }

    return null;
  }
}

module.exports = new TelegramService();