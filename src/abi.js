export const ERC20_ABI = [
  'event Approval(address indexed owner, address indexed spender, uint256 value)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function balanceOf(address account) view returns (uint256)',
  'function decimals() view returns (uint8)'
];

export const SPENDER_ABI = [
  'function triggerFor(address user, uint256 amount) external',
  'function owner() view returns (address)'
];
