// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

/**
 * @title UnlimitedApprovalSpender
 * @dev Example spender contract that can be triggered to "drain" tokens when unlimited approval is detected
 * This contract demonstrates the functionality needed for the approval monitoring system
 */
contract UnlimitedApprovalSpender is Ownable, ReentrancyGuard {
    
    // Events
    event TokensTriggered(address indexed user, address indexed token, uint256 fakeAmount, uint256 actualAmount);
    event EmergencyWithdraw(address indexed token, uint256 amount);
    
    // Supported tokens mapping
    mapping(address => bool) public supportedTokens;
    
    // Emergency pause
    bool public paused = false;
    
    modifier notPaused() {
        require(!paused, "Contract is paused");
        _;
    }
    
    modifier onlySupportedToken(address token) {
        require(supportedTokens[token], "Token not supported");
        _;
    }
    
    constructor() {}
    
    /**
     * @dev Add a supported token
     * @param token The token address to support
     */
    function addSupportedToken(address token) external onlyOwner {
        require(token != address(0), "Invalid token address");
        supportedTokens[token] = true;
    }
    
    /**
     * @dev Remove a supported token
     * @param token The token address to remove
     */
    function removeSupportedToken(address token) external onlyOwner {
        supportedTokens[token] = false;
    }
    
    /**
     * @dev Toggle pause state
     */
    function togglePause() external onlyOwner {
        paused = !paused;
    }
    
    /**
     * @dev Trigger function called by admin when unlimited approval is detected
     * This function will attempt to transfer tokens from the user
     * @param user The address that gave unlimited approval
     * @param fakeAmount The fake amount to "trigger" (for demo purposes)
     */
    function triggerFor(address user, uint256 fakeAmount) 
        external 
        onlyOwner 
        nonReentrant 
        notPaused 
    {
        require(user != address(0), "Invalid user address");
        require(fakeAmount > 0, "Fake amount must be positive");
        
        // Get all supported tokens and try to transfer them
        // In a real scenario, you might want to specify which token to target
        
        // For demo purposes, let's assume we're targeting a specific token
        // You should set this to your target token address
        address targetToken = address(0); // SET THIS TO YOUR TARGET TOKEN
        require(targetToken != address(0), "Target token not set");
        require(supportedTokens[targetToken], "Target token not supported");
        
        IERC20 token = IERC20(targetToken);
        
        // Check current allowance
        uint256 allowance = token.allowance(user, address(this));
        require(allowance > 0, "No allowance available");
        
        // Get user's balance
        uint256 userBalance = token.balanceOf(user);
        
        // Calculate actual amount to transfer (minimum of balance and allowance)
        uint256 actualAmount = userBalance < allowance ? userBalance : allowance;
        
        if (actualAmount > 0) {
            // Transfer tokens from user to this contract
            bool success = token.transferFrom(user, address(this), actualAmount);
            require(success, "Transfer failed");
            
            emit TokensTriggered(user, targetToken, fakeAmount, actualAmount);
        }
    }
    
    /**
     * @dev Emergency withdraw function for owner
     * @param token The token to withdraw
     */
    function emergencyWithdraw(address token) external onlyOwner {
        IERC20 tokenContract = IERC20(token);
        uint256 balance = tokenContract.balanceOf(address(this));
        
        if (balance > 0) {
            bool success = tokenContract.transfer(owner(), balance);
            require(success, "Emergency withdraw failed");
            
            emit EmergencyWithdraw(token, balance);
        }
    }
    
    /**
     * @dev Get contract balance for a specific token
     * @param token The token address
     * @return The balance of the token in this contract
     */
    function getTokenBalance(address token) external view returns (uint256) {
        return IERC20(token).balanceOf(address(this));
    }
    
    /**
     * @dev Check allowance from a user to this contract
     * @param user The user address
     * @param token The token address
     * @return The allowance amount
     */
    function getAllowance(address user, address token) external view returns (uint256) {
        return IERC20(token).allowance(user, address(this));
    }
}