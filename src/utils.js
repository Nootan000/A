import { formatUnits, parseUnits, MaxUint256 } from 'ethers';
import { config } from './config.js';

export function toHuman(value) {
  return formatUnits(value, config.tokenDecimals);
}

export function toRaw(human) {
  return parseUnits(human, config.tokenDecimals);
}

export function isUnlimited(value) {
  return BigInt(value) === BigInt(MaxUint256);
}

export function explorerTxUrl(txHash) {
  return `${config.explorerTxBase}${txHash}`;
}
