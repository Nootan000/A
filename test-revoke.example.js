/**
 * Test Script: Revoke Approval
 * 
 * Use this to revoke (set to 0) an existing approval.
 * Useful for testing multiple times.
 */

import { ethers } from 'ethers';
import dotenv from 'dotenv';

dotenv.config();

// Configuration
const TEST_PRIVATE_KEY = 'YOUR_TEST_WALLET_PRIVATE_KEY_HERE'; // Replace with your test wallet private key
const TOKEN_ADDRESS = process.env.TOKEN_ADDRESS;
const SPENDER_ADDRESS = process.env.SPENDER_ADDRESS;
const HTTP_PROVIDER_URL = process.env.HTTP_PROVIDER_URL;

// ERC20 ABI
const ERC20_ABI = [
  'function approve(address spender, uint256 amount) returns (bool)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function symbol() view returns (string)',
];

async function main() {
  try {
    console.log('🔧 Test Revoke Script\n');
    
    // Validate inputs
    if (!TEST_PRIVATE_KEY || TEST_PRIVATE_KEY === 'YOUR_TEST_WALLET_PRIVATE_KEY_HERE') {
      console.error('❌ Please set TEST_PRIVATE_KEY in this script');
      process.exit(1);
    }

    // Connect to provider
    console.log('📡 Connecting to provider...');
    const provider = new ethers.JsonRpcProvider(HTTP_PROVIDER_URL);
    const wallet = new ethers.Wallet(TEST_PRIVATE_KEY, provider);
    
    console.log(`✅ Connected wallet: ${wallet.address}\n`);

    // Connect to token contract
    const token = new ethers.Contract(TOKEN_ADDRESS, ERC20_ABI, wallet);
    
    // Get current allowance
    const [symbol, currentAllowance] = await Promise.all([
      token.symbol(),
      token.allowance(wallet.address, SPENDER_ADDRESS),
    ]);

    console.log('📊 Current Status:');
    console.log(`   Token: ${symbol}`);
    console.log(`   Allowance: ${currentAllowance === ethers.MaxUint256 ? 'UNLIMITED' : ethers.formatUnits(currentAllowance, 18)}`);
    console.log(`   Spender: ${SPENDER_ADDRESS}\n`);

    if (currentAllowance === 0n) {
      console.log('✅ Allowance is already 0. Nothing to revoke.');
      process.exit(0);
    }

    // Revoke approval
    console.log('🔄 Revoking approval (setting to 0)...');
    const tx = await token.approve(SPENDER_ADDRESS, 0);
    
    console.log(`✅ Transaction submitted!`);
    console.log(`   Tx Hash: ${tx.hash}\n`);
    
    console.log('⏳ Waiting for confirmation...');
    const receipt = await tx.wait();
    
    console.log(`✅ Approval revoked!`);
    console.log(`   Block: ${receipt.blockNumber}`);
    console.log(`   Gas Used: ${receipt.gasUsed.toString()}\n`);
    
    console.log('✅ You can now create a new unlimited approval for testing.');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

main();
