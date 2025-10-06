const { ethers } = require('ethers');
require('dotenv').config();

async function deploySpenderContract() {
    try {
        console.log('🚀 Deploying UnlimitedApprovalSpender contract...');
        
        // Connect to provider
        const provider = new ethers.JsonRpcProvider(process.env.ETHEREUM_RPC_HTTP);
        
        // Create wallet from private key (you need to set DEPLOYER_PRIVATE_KEY in .env)
        if (!process.env.DEPLOYER_PRIVATE_KEY) {
            throw new Error('DEPLOYER_PRIVATE_KEY not set in environment');
        }
        
        const wallet = new ethers.Wallet(process.env.DEPLOYER_PRIVATE_KEY, provider);
        console.log(`📍 Deploying from address: ${wallet.address}`);
        
        // Check balance
        const balance = await provider.getBalance(wallet.address);
        console.log(`💰 Deployer balance: ${ethers.formatEther(balance)} ETH`);
        
        if (balance < ethers.parseEther('0.01')) {
            throw new Error('Insufficient balance for deployment');
        }
        
        // Contract bytecode and ABI (you'll need to compile the Solidity contract)
        // For now, this is a placeholder - you'll need to use Hardhat, Truffle, or Remix to compile
        const contractBytecode = "0x"; // PLACEHOLDER - compile the contract first
        const contractAbi = []; // PLACEHOLDER - get ABI from compilation
        
        if (contractBytecode === "0x") {
            console.log('⚠️  Contract bytecode not available.');
            console.log('📋 To deploy the contract:');
            console.log('1. Copy the Solidity code from src/contracts/UnlimitedApprovalSpender.sol');
            console.log('2. Go to https://remix.ethereum.org/');
            console.log('3. Create a new file and paste the contract code');
            console.log('4. Install OpenZeppelin contracts: npm install @openzeppelin/contracts');
            console.log('5. Compile the contract');
            console.log('6. Deploy using Remix or copy bytecode and ABI here');
            console.log('7. Update SPENDER_ADDRESS in your .env file with deployed address');
            return;
        }
        
        // Deploy contract
        const contractFactory = new ethers.ContractFactory(contractAbi, contractBytecode, wallet);
        const contract = await contractFactory.deploy();
        
        console.log(`⏳ Waiting for deployment transaction: ${contract.deploymentTransaction().hash}`);
        await contract.waitForDeployment();
        
        const contractAddress = await contract.getAddress();
        console.log(`✅ Contract deployed successfully!`);
        console.log(`📍 Contract Address: ${contractAddress}`);
        
        // Add target token support
        if (process.env.TOKEN_ADDRESS) {
            console.log(`🔧 Adding token support for: ${process.env.TOKEN_ADDRESS}`);
            const tx = await contract.addSupportedToken(process.env.TOKEN_ADDRESS);
            await tx.wait();
            console.log('✅ Token support added');
        }
        
        console.log('\n📋 Next steps:');
        console.log(`1. Update your .env file: SPENDER_ADDRESS=${contractAddress}`);
        console.log('2. Restart the monitoring application');
        console.log('3. Test the monitoring by creating unlimited approvals');
        
        return contractAddress;
        
    } catch (error) {
        console.error('❌ Deployment failed:', error);
        throw error;
    }
}

// Manual deployment instructions
function printManualInstructions() {
    console.log('🔧 Manual Deployment Instructions:');
    console.log('=================================');
    console.log('');
    console.log('1. Go to https://remix.ethereum.org/');
    console.log('2. Create a new file: UnlimitedApprovalSpender.sol');
    console.log('3. Copy the contract code from src/contracts/UnlimitedApprovalSpender.sol');
    console.log('4. In Remix, install OpenZeppelin:');
    console.log('   - Go to File Explorer');
    console.log('   - Click on "contracts" folder');
    console.log('   - Create new folder "@openzeppelin"');
    console.log('   - Or use GitHub import: @openzeppelin/contracts/token/ERC20/IERC20.sol');
    console.log('');
    console.log('5. Compile the contract:');
    console.log('   - Go to Solidity Compiler tab');
    console.log('   - Select compiler version 0.8.0 or higher');
    console.log('   - Click "Compile UnlimitedApprovalSpender.sol"');
    console.log('');
    console.log('6. Deploy the contract:');
    console.log('   - Go to Deploy & Run tab');
    console.log('   - Select "Injected Web3" environment');
    console.log('   - Connect your MetaMask wallet');
    console.log('   - Select "UnlimitedApprovalSpender" contract');
    console.log('   - Click "Deploy"');
    console.log('');
    console.log('7. After deployment:');
    console.log('   - Copy the contract address');
    console.log('   - Add your target token using addSupportedToken(tokenAddress)');
    console.log('   - Update SPENDER_ADDRESS in your .env file');
    console.log('');
    console.log('8. Configure your .env file:');
    console.log('   SPENDER_ADDRESS=<deployed_contract_address>');
    console.log('   TOKEN_ADDRESS=<token_you_want_to_monitor>');
}

if (require.main === module) {
    if (process.argv.includes('--manual')) {
        printManualInstructions();
    } else {
        deploySpenderContract()
            .then((address) => {
                if (address) {
                    console.log(`\n🎉 Deployment completed: ${address}`);
                }
            })
            .catch((error) => {
                console.error('Deployment script failed:', error);
                process.exit(1);
            });
    }
}

module.exports = { deploySpenderContract, printManualInstructions };