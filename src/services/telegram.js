import TelegramBot from 'node-telegram-bot-api';
import config from '../config/index.js';

class TelegramService {
  constructor() {
    this.bot = null;
    this.isInitialized = false;
  }

  async initialize() {
    try {
      if (!config.telegram.botToken) {
        console.warn('⚠️  Telegram bot token not configured');
        return false;
      }

      this.bot = new TelegramBot(config.telegram.botToken, { 
        polling: false 
      });

      // Test connection
      const me = await this.bot.getMe();
      console.log(`✅ Telegram bot initialized: @${me.username}`);
      this.isInitialized = true;
      return true;
    } catch (error) {
      console.error('❌ Failed to initialize Telegram bot:', error.message);
      this.isInitialized = false;
      return false;
    }
  }

  /**
   * Send detection notification
   */
  async sendDetectionNotification(detection) {
    if (!this.isInitialized) {
      console.warn('⚠️  Telegram bot not initialized');
      return false;
    }

    try {
      const {
        txHash,
        owner,
        spender,
        value,
        balance,
        blockNumber,
        detectedAt,
        confirmedAt,
        unlimited,
        willCover,
        decimals,
      } = detection;

      const valueHuman = this.formatBigInt(value, decimals);
      const balanceHuman = balance ? this.formatBigInt(balance, decimals) : 'N/A';
      const txLink = `${config.explorerUrl}/tx/${txHash}`;
      const ownerLink = `${config.explorerUrl}/address/${owner}`;
      
      const unlimitedEmoji = unlimited ? '🚨' : '⚠️';
      const coverEmoji = willCover ? '✅' : '❌';

      const message = `
${unlimitedEmoji} *Unlimited Approval Detected*

*Owner:* [\`${this.truncateAddress(owner)}\`](${ownerLink})
*Spender:* \`${this.truncateAddress(spender)}\`

*Allowance:* ${unlimited ? '∞ UNLIMITED' : valueHuman}
*Balance:* ${balanceHuman}
*Will Cover:* ${coverEmoji} ${willCover ? 'Yes' : 'No'}

*Block:* ${blockNumber}
*Detected:* ${new Date(detectedAt).toISOString()}
*Confirmed:* ${confirmedAt ? new Date(confirmedAt).toISOString() : 'Pending'}

[View Transaction](${txLink})
`;

      const keyboard = {
        inline_keyboard: [
          [
            { 
              text: '🎛️ Open Admin Panel', 
              url: `http://localhost:${config.port}/admin` 
            }
          ],
          [
            { 
              text: '🔍 View on Explorer', 
              url: txLink 
            }
          ]
        ]
      };

      await this.bot.sendMessage(
        config.telegram.chatId,
        message,
        {
          parse_mode: 'Markdown',
          reply_markup: keyboard,
          disable_web_page_preview: true,
        }
      );

      console.log(`📱 Telegram notification sent for tx ${txHash}`);
      return true;
    } catch (error) {
      console.error('❌ Failed to send Telegram notification:', error.message);
      return false;
    }
  }

  /**
   * Send error alert
   */
  async sendErrorAlert(message) {
    if (!this.isInitialized) return false;

    try {
      await this.bot.sendMessage(
        config.telegram.chatId,
        `🚨 *Error Alert*\n\n${message}`,
        { parse_mode: 'Markdown' }
      );
      return true;
    } catch (error) {
      console.error('❌ Failed to send error alert:', error.message);
      return false;
    }
  }

  /**
   * Send status update
   */
  async sendStatusUpdate(message) {
    if (!this.isInitialized) return false;

    try {
      await this.bot.sendMessage(
        config.telegram.chatId,
        `ℹ️ *Status Update*\n\n${message}`,
        { parse_mode: 'Markdown' }
      );
      return true;
    } catch (error) {
      console.error('❌ Failed to send status update:', error.message);
      return false;
    }
  }

  truncateAddress(address) {
    if (!address) return 'N/A';
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  }

  formatBigInt(value, decimals = 18) {
    if (!value) return '0';
    try {
      const strValue = value.toString();
      const formatted = strValue.length > decimals 
        ? strValue.slice(0, -decimals) + '.' + strValue.slice(-decimals, -decimals + 4)
        : '0.' + '0'.repeat(decimals - strValue.length) + strValue.slice(0, 4);
      return formatted;
    } catch (error) {
      return value.toString();
    }
  }
}

export const telegramService = new TelegramService();
