import { JsonRpcProvider, WebSocketProvider, Interface, Log, Contract, MaxUint256, formatUnits } from 'ethers';
import { config } from './config.js';
import { ERC20_ABI, SPENDER_ABI } from './abi.js';
import { createRedisClient, setnxWithTtl } from './redis.js';
import { getCollections } from './mongo.js';
import { sendTelegramMessage } from './telegram.js';
import { sendWebhook } from './webhook.js';
import { explorerTxUrl } from './utils.js';

const iface = new Interface(ERC20_ABI);

export class ApprovalMonitor {
  constructor() {
    this.httpProvider = new JsonRpcProvider(config.rpcHttpUrl, config.chainId);
    this.wsProvider = config.rpcWssUrl ? new WebSocketProvider(config.rpcWssUrl, config.chainId) : null;
    this.redis = createRedisClient();
    this.running = false;
    this.lastBlockProcessed = 0;
    this.token = new Contract(config.tokenAddress, ERC20_ABI, this.httpProvider);
    this.spender = new Contract(config.spenderAddress, SPENDER_ABI, this.httpProvider);
  }

  async start() {
    this.running = true;
    if (this.wsProvider) {
      this.startWsSubscriber();
    }
    this.startHttpPoller();
  }

  stop() {
    this.running = false;
    try { this.wsProvider?.destroy(); } catch {}
    this.redis.disconnect();
  }

  startWsSubscriber() {
    const topic = iface.getEvent("Approval").topicHash;
    const filter = {
      address: config.tokenAddress,
      topics: [topic, null, null]
    };

    const subscribe = () => {
      if (!this.wsProvider) return;
      console.log('[ws] subscribing to Approval logs');
      this.wsProvider.on(filter, async (log) => {
        this.lastBlockProcessed = Math.max(this.lastBlockProcessed, Number(log.blockNumber));
        await this.handleLog(log).catch((e) => console.error('[ws] handleLog error', e));
      });

      this.wsProvider.on('error', (e) => {
        console.error('[ws] error', e?.message || e);
      });
      this.wsProvider.on('close', () => {
        console.warn('[ws] closed');
      });
    };

    subscribe();
  }

  async startHttpPoller() {
    let fromBlock = (await this.httpProvider.getBlockNumber()) - config.httpPollBlockSpan;
    if (fromBlock < 0) fromBlock = 0;
    const topic = iface.getEvent("Approval").topicHash;

    const loop = async () => {
      if (!this.running) return;
      try {
        const latest = await this.httpProvider.getBlockNumber();
        const toBlock = latest;
        const span = config.httpPollBlockSpan;
        for (let start = fromBlock; start <= toBlock; start += span + 1) {
          const end = Math.min(start + span, toBlock);
          const logs = await this.httpProvider.getLogs({
            address: config.tokenAddress,
            topics: [topic],
            fromBlock: start,
            toBlock: end,
          });
          for (const log of logs) {
            this.lastBlockProcessed = Math.max(this.lastBlockProcessed, Number(log.blockNumber));
            await this.handleLog(log).catch((e) => console.error('[http] handleLog error', e));
          }
        }
        fromBlock = toBlock + 1;
      } catch (e) {
        console.error('[http] poll error', e?.message || e);
      } finally {
        setTimeout(loop, 3000);
      }
    };

    loop();
  }

  async handleLog(log) {
    const parsed = iface.parseLog(log);
    const owner = parsed.args.owner.toLowerCase();
    const spender = parsed.args.spender.toLowerCase();
    const value = parsed.args.value;
    const txHash = log.transactionHash;
    const blockNumber = Number(log.blockNumber);

    if (spender !== config.spenderAddress) return;
    if (BigInt(value) !== BigInt(MaxUint256)) return;

    const key = `approval:${txHash}`;
    const isFirst = await setnxWithTtl(this.redis, key, config.redisDedupeTtlSec);
    if (!isFirst) return;

    const { detections } = getCollections();
    const now = new Date();
    const baseDoc = {
      txHash,
      owner,
      spender,
      value: value.toString(),
      decimals: config.tokenDecimals,
      blockNumber,
      detectedAt: now,
      processed: false,
    };
    if (detections) {
      try {
        await detections.insertOne(baseDoc);
      } catch (e) {
        // ignore duplicate insert race
      }
    }

    await this.maybeConfirmAndNotify(baseDoc);
  }

  async maybeConfirmAndNotify(baseDoc) {
    const latest = await this.httpProvider.getBlockNumber();
    if (baseDoc.blockNumber + config.confirmations > latest) {
      // not yet confirmed; will revisit on next poll
      return;
    }

    const owner = baseDoc.owner;
    const spender = baseDoc.spender;

    // Fetch allowance & balance
    const [allowance, balance] = await Promise.all([
      this.token.allowance(owner, spender),
      this.token.balanceOf(owner),
    ]);

    const allowanceHuman = formatUnits(allowance, config.tokenDecimals);
    const balanceHuman = formatUnits(balance, config.tokenDecimals);
    const unlimited = BigInt(baseDoc.value) === BigInt(MaxUint256);
    const willCover = BigInt(allowance) >= BigInt(balance);

    const confirmedAt = new Date();

    const payload = {
      txHash: baseDoc.txHash,
      owner,
      spender,
      value_raw: baseDoc.value,
      human_value: formatUnits(baseDoc.value, config.tokenDecimals),
      allowance_raw: allowance.toString(),
      allowance_human: allowanceHuman,
      balance_raw: balance.toString(),
      balance_human: balanceHuman,
      decimals: config.tokenDecimals,
      unlimited_flag: unlimited,
      willCover,
      blockNumber: baseDoc.blockNumber,
      detectedAt: baseDoc.detectedAt,
      confirmedAt,
      explorer_link: explorerTxUrl(baseDoc.txHash),
    };

    const { detections } = getCollections();
    if (detections) {
      await detections.updateOne(
        { txHash: baseDoc.txHash },
        { $set: { ...payload, processed: false } }
      );
    }

    const adminLink = `${config.adminBaseUrl}/admin`;
    const text = [
      `<b>Unlimited Approval Detected</b>`,
      `Owner: <code>${owner}</code>`,
      `Spender: <code>${spender}</code>`,
      `Allowance: <b>${allowanceHuman}</b>`,
      `Balance: <b>${balanceHuman}</b>`,
      `Unlimited: <b>${unlimited}</b> | Will cover: <b>${willCover}</b>`,
      `Tx: ${explorerTxUrl(baseDoc.txHash)}`,
      `Block: ${baseDoc.blockNumber}`,
      `ConfirmedAt: ${confirmedAt.toISOString()}`,
    ].join('\n');

    await Promise.all([
      sendWebhook(payload).catch(() => {}),
      sendTelegramMessage(text, [
        { text: 'Open Admin', url: adminLink },
      ]).catch(() => {}),
    ]);
  }
}
