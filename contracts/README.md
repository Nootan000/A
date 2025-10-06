# Spender Contract Deployment

## Prerequisites
- Install Hardhat or Foundry
- Set up your wallet with private key
- Get some ETH for gas

## Deployment using Hardhat

1. Install dependencies:
```bash
npm install --save-dev hardhat @nomicfoundation/hardhat-toolbox @openzeppelin/contracts
```

2. Create `hardhat.config.js`:
```javascript
require("@nomicfoundation/hardhat-toolbox");

module.exports = {
  solidity: "0.8.20",
  networks: {
    mainnet: {
      url: process.env.HTTP_PROVIDER_URL,
      accounts: [process.env.DEPLOYER_PRIVATE_KEY]
    },
    sepolia: {
      url: process.env.HTTP_PROVIDER_URL,
      accounts: [process.env.DEPLOYER_PRIVATE_KEY]
    }
  }
};
```

3. Create deployment script `scripts/deploy.js`:
```javascript
async function main() {
  const SpenderContract = await ethers.getContractFactory("SpenderContract");
  const spender = await SpenderContract.deploy();
  await spender.waitForDeployment();
  
  const address = await spender.getAddress();
  console.log("SpenderContract deployed to:", address);
  console.log("Owner:", await spender.owner());
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
```

4. Deploy:
```bash
npx hardhat run scripts/deploy.js --network mainnet
```

## Deployment using Remix

1. Go to https://remix.ethereum.org
2. Create a new file `SpenderContract.sol` and paste the contract code
3. Install OpenZeppelin contracts dependency in Remix
4. Compile with Solidity 0.8.20
5. Connect MetaMask to desired network
6. Deploy the contract
7. Copy the deployed contract address

## After Deployment

Add the deployed contract address to your `.env` file:
```
SPENDER_ADDRESS=0xYourDeployedContractAddress
```

The contract owner (deployer) will be the only one who can call `triggerFor()`.
