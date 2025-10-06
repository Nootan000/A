/**
 * Test Script: Create Unlimited Approval
 * 
 * Use this to test your monitoring system by creating an unlimited approval.
 * 
 * IMPORTANT: Only use on testnet (Sepolia) for testing!
 * Never use with real funds on mainnet unless you know what you're doing.
 */

import { ethers } from 'ethers';
import dotenv from 'dotenv';

dotenv.config();

// Configuration
const TEST_PRIVATE_KEY = 'YOUR_TEST_WALLET_PRIVATE_KEY_HERE'; // Replace with your test wallet private key
const TOKEN_ADDRESS = process.env.TOKEN_ADDRESS;
const SPENDER_ADDRESS = process.env.SPENDER_ADDRESS;
const HTTP_PROVIDER_URL = process.env.HTTP_PROVIDER_URL;

// ERC20 ABI (just the approve function)
const ERC20_ABI = [
  'function approve(address spender, uint256 amount) returns (bool)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function balanceOf(address account) view returns (uint256)',
  'function symbol() view returns (string)',
];

async function main() {
  try {
    console.log('🔧 Test Approval Script\n');
    
    // Validate inputs
    if (!TEST_PRIVATE_KEY || TEST_PRIVATE_KEY === 'YOUR_TEST_WALLET_PRIVATE_KEY_HERE') {
      console.error('❌ Please set TEST_PRIVATE_KEY in this script');
      process.exit(1);
    }
    
    if (!TOKEN_ADDRESS || !SPENDER_ADDRESS || !HTTP_PROVIDER_URL) {
      console.error('❌ Please set TOKEN_ADDRESS, SPENDER_ADDRESS, and HTTP_PROVIDER_URL in .env');
      process.exit(1);
    }

    // Connect to provider
    console.log('📡 Connecting to provider...');
    const provider = new ethers.JsonRpcProvider(HTTP_PROVIDER_URL);
    const wallet = new ethers.Wallet(TEST_PRIVATE_KEY, provider);
    
    console.log(`✅ Connected wallet: ${wallet.address}\n`);

    // Connect to token contract
    const token = new ethers.Contract(TOKEN_ADDRESS, ERC20_ABI, wallet);
    
    // Get token info
    const [symbol, balance, currentAllowance] = await Promise.all([
      token.symbol(),
      token.balanceOf(wallet.address),
      token.allowance(wallet.address, SPENDER_ADDRESS),
    ]);

    console.log('📊 Token Info:');
    console.log(`   Symbol: ${symbol}`);
    console.log(`   Your Balance: ${ethers.formatUnits(balance, 18)}`);
    console.log(`   Current Allowance: ${currentAllowance === ethers.MaxUint256 ? 'UNLIMITED' : ethers.formatUnits(currentAllowance, 18)}`);
    console.log(`   Token Address: ${TOKEN_ADDRESS}`);
    console.log(`   Spender Address: ${SPENDER_ADDRESS}\n`);

    if (currentAllowance === ethers.MaxUint256) {
      console.log('⚠️  Warning: You already have unlimited approval set for this spender!');
      console.log('   The monitor should have already detected it.');
      console.log('   To test again, first revoke (set to 0) then approve again.\n');
    }

    // Prompt for confirmation (in a real script, you'd use readline or similar)
    console.log('⚠️  IMPORTANT: This will create an UNLIMITED approval!');
    console.log('   Anyone with access to the spender contract can drain your tokens.');
    console.log('   Only proceed if this is a test environment!\n');
    
    console.log('🔄 Creating unlimited approval...');
    
    // Create unlimited approval
    const tx = await token.approve(SPENDER_ADDRESS, ethers.MaxUint256);
    
    console.log(`✅ Transaction submitted!`);
    console.log(`   Tx Hash: ${tx.hash}`);
    console.log(`   Block: ${tx.blockNumber || 'Pending'}`);
    console.log(`   Explorer: ${process.env.EXPLORER_URL || 'https://etherscan.io'}/tx/${tx.hash}\n`);
    
    console.log('⏳ Waiting for confirmation...');
    const receipt = await tx.wait();
    
    console.log(`✅ Transaction confirmed!`);
    console.log(`   Block: ${receipt.blockNumber}`);
    console.log(`   Gas Used: ${receipt.gasUsed.toString()}\n`);
    
    console.log('🎯 Success! Your monitor should detect this in ~30 seconds.');
    console.log(`   (After ${process.env.CONFIRMATIONS || 3} confirmations)\n`);
    
    console.log('📱 Check:');
    console.log('   - Telegram for notification');
    console.log('   - Admin panel at http://localhost:3000/admin');
    console.log('   - Logs for detection message\n');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

main();
