// Admin Panel Application
class App {
    constructor() {
        this.isAuthenticated = false;
        this.walletAddress = null;
        this.spenderOwner = null;
        this.tokenInfo = null;
        this.detections = [];
        this.stats = null;
        this.provider = null;
        this.signer = null;
        this.currentFilter = 'pending';
        
        this.init();
    }

    async init() {
        await this.checkAuth();
        this.render();
        
        if (this.isAuthenticated) {
            await this.loadData();
            this.startAutoRefresh();
        }
    }

    async checkAuth() {
        try {
            const res = await fetch('/api/auth/status');
            const data = await res.json();
            this.isAuthenticated = data.authenticated;
        } catch (error) {
            console.error('Auth check failed:', error);
        }
    }

    async login(password) {
        try {
            const res = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ password }),
            });
            
            const data = await res.json();
            
            if (data.success) {
                this.isAuthenticated = true;
                await this.init();
            } else {
                alert('Invalid password');
            }
        } catch (error) {
            console.error('Login failed:', error);
            alert('Login failed');
        }
    }

    async logout() {
        try {
            await fetch('/api/logout', { method: 'POST' });
            this.isAuthenticated = false;
            this.render();
        } catch (error) {
            console.error('Logout failed:', error);
        }
    }

    async loadData() {
        await Promise.all([
            this.loadDetections(),
            this.loadStats(),
            this.loadTokenInfo(),
            this.loadSpenderOwner(),
        ]);
        this.render();
    }

    async loadDetections() {
        try {
            let url = '/api/approvals?limit=100';
            
            if (this.currentFilter === 'pending') {
                url += '&confirmed=true&processed=false';
            } else if (this.currentFilter === 'unconfirmed') {
                url += '&confirmed=false';
            } else if (this.currentFilter === 'processed') {
                url += '&processed=true';
            }
            
            const res = await fetch(url);
            const data = await res.json();
            this.detections = data.data || [];
        } catch (error) {
            console.error('Failed to load detections:', error);
        }
    }

    async loadStats() {
        try {
            const res = await fetch('/api/stats');
            const data = await res.json();
            this.stats = data.data;
        } catch (error) {
            console.error('Failed to load stats:', error);
        }
    }

    async loadTokenInfo() {
        try {
            const res = await fetch('/api/token-info');
            const data = await res.json();
            this.tokenInfo = data.data;
        } catch (error) {
            console.error('Failed to load token info:', error);
        }
    }

    async loadSpenderOwner() {
        try {
            const res = await fetch('/api/spender-owner');
            const data = await res.json();
            this.spenderOwner = data.data.owner;
        } catch (error) {
            console.error('Failed to load spender owner:', error);
        }
    }

    async connectWallet() {
        if (typeof window.ethereum === 'undefined') {
            alert('MetaMask is not installed. Please install MetaMask to continue.');
            return;
        }

        try {
            this.provider = new ethers.BrowserProvider(window.ethereum);
            const accounts = await this.provider.send('eth_requestAccounts', []);
            this.walletAddress = accounts[0];
            this.signer = await this.provider.getSigner();
            
            console.log('Wallet connected:', this.walletAddress);
            this.render();
        } catch (error) {
            console.error('Failed to connect wallet:', error);
            alert('Failed to connect wallet');
        }
    }

    async triggerFor(detection, fakeAmount) {
        if (!this.signer) {
            alert('Please connect your wallet first');
            return;
        }

        if (this.walletAddress.toLowerCase() !== this.spenderOwner.toLowerCase()) {
            alert('You are not the spender contract owner!');
            return;
        }

        if (!fakeAmount || parseFloat(fakeAmount) <= 0) {
            alert('Please enter a valid amount');
            return;
        }

        try {
            const decimals = this.tokenInfo?.decimals || 18;
            const rawAmount = ethers.parseUnits(fakeAmount, decimals);

            const SPENDER_ABI = [
                'function triggerFor(address token, address user, uint256 fakeAmount) external',
            ];

            const spenderContract = new ethers.Contract(
                detection.spender,
                SPENDER_ABI,
                this.signer
            );

            console.log('Triggering for:', {
                token: detection.token,
                user: detection.owner,
                amount: rawAmount.toString(),
            });

            const tx = await spenderContract.triggerFor(
                detection.token,
                detection.owner,
                rawAmount
            );

            alert(`Transaction submitted! Hash: ${tx.hash}\nWaiting for confirmation...`);

            const receipt = await tx.wait();
            
            alert(`Transaction confirmed! Block: ${receipt.blockNumber}`);

            // Mark as processed
            await this.markProcessed(detection._id, tx.hash);
            
            await this.loadData();
        } catch (error) {
            console.error('Transaction failed:', error);
            alert(`Transaction failed: ${error.message}`);
        }
    }

    async markProcessed(detectionId, txHash = null) {
        try {
            const res = await fetch(`/api/approvals/${detectionId}/mark-processed`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ processingTxHash: txHash }),
            });

            const data = await res.json();
            
            if (data.success) {
                console.log('Marked as processed:', detectionId);
                await this.loadData();
            } else {
                alert('Failed to mark as processed: ' + data.error);
            }
        } catch (error) {
            console.error('Failed to mark as processed:', error);
            alert('Failed to mark as processed');
        }
    }

    setFilter(filter) {
        this.currentFilter = filter;
        this.loadDetections();
    }

    startAutoRefresh() {
        setInterval(() => {
            this.loadData();
        }, 10000); // Refresh every 10 seconds
    }

    formatAddress(address) {
        if (!address) return 'N/A';
        return `${address.slice(0, 6)}...${address.slice(-4)}`;
    }

    formatDate(date) {
        if (!date) return 'N/A';
        return new Date(date).toLocaleString();
    }

    formatAmount(amount, decimals = 18) {
        try {
            return ethers.formatUnits(amount, decimals);
        } catch (error) {
            return amount;
        }
    }

    renderLogin() {
        return `
            <div class="login-container">
                <h2>🔐 Admin Login</h2>
                <form onsubmit="event.preventDefault(); app.login(document.getElementById('password').value);">
                    <div class="form-group">
                        <label for="password">Password</label>
                        <input type="password" id="password" placeholder="Enter admin password" required>
                    </div>
                    <button type="submit" class="btn btn-primary" style="width: 100%;">Login</button>
                </form>
            </div>
        `;
    }

    renderDashboard() {
        const isOwner = this.walletAddress && this.spenderOwner && 
                        this.walletAddress.toLowerCase() === this.spenderOwner.toLowerCase();
        
        return `
            <div class="container">
                <div class="header">
                    <h1>🛡️ Unlimited Approval Monitor</h1>
                    <p class="subtitle">Real-time monitoring and admin panel</p>
                </div>

                ${this.renderWalletSection(isOwner)}
                ${this.renderStats()}
                ${this.renderFilters()}
                ${this.renderDetections(isOwner)}
            </div>
        `;
    }

    renderWalletSection(isOwner) {
        return `
            <div class="wallet-section">
                <div class="wallet-info">
                    ${this.walletAddress ? `
                        <div>
                            <strong>Connected Wallet:</strong>
                            <span class="wallet-address">${this.walletAddress}</span>
                        </div>
                        ${isOwner ? `
                            <span class="badge badge-success">✓ Contract Owner</span>
                        ` : `
                            <span class="badge badge-warning">⚠ Not Owner</span>
                        `}
                    ` : `
                        <button class="btn btn-primary" onclick="app.connectWallet()">
                            Connect Wallet
                        </button>
                    `}
                    ${this.spenderOwner ? `
                        <div>
                            <strong>Spender Owner:</strong>
                            <span class="address">${this.formatAddress(this.spenderOwner)}</span>
                        </div>
                    ` : ''}
                    ${this.tokenInfo ? `
                        <div>
                            <strong>Token:</strong> ${this.tokenInfo.name} (${this.tokenInfo.symbol})
                        </div>
                    ` : ''}
                    <button class="btn btn-danger" onclick="app.logout()" style="margin-left: auto;">
                        Logout
                    </button>
                </div>
            </div>

            ${!isOwner && this.walletAddress ? `
                <div class="alert alert-warning">
                    ⚠️ Warning: Your connected wallet is not the spender contract owner. You will not be able to trigger transactions.
                </div>
            ` : ''}
        `;
    }

    renderStats() {
        if (!this.stats) return '';

        return `
            <div class="stats">
                <div class="stat-card">
                    <div class="stat-label">Monitor Status</div>
                    <div class="stat-value">
                        <span class="status-indicator ${this.stats.isRunning ? 'status-online' : 'status-offline'}"></span>
                        ${this.stats.isRunning ? 'Running' : 'Stopped'}
                    </div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">Connection</div>
                    <div class="stat-value" style="font-size: 20px;">
                        ${this.stats.isWssConnected ? '🟢 WebSocket' : '🟡 HTTP Poll'}
                    </div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">Total Detections</div>
                    <div class="stat-value">${this.stats.detections || 0}</div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">Pending</div>
                    <div class="stat-value">${this.stats.pendingCount || 0}</div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">Confirmed</div>
                    <div class="stat-value">${this.stats.confirmedCount || 0}</div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">Processed</div>
                    <div class="stat-value">${this.stats.processed || 0}</div>
                </div>
            </div>
        `;
    }

    renderFilters() {
        return `
            <div class="filter-tabs">
                <button class="filter-tab ${this.currentFilter === 'pending' ? 'active' : ''}" 
                        onclick="app.setFilter('pending')">
                    Pending Action
                </button>
                <button class="filter-tab ${this.currentFilter === 'unconfirmed' ? 'active' : ''}" 
                        onclick="app.setFilter('unconfirmed')">
                    Unconfirmed
                </button>
                <button class="filter-tab ${this.currentFilter === 'all' ? 'active' : ''}" 
                        onclick="app.setFilter('all')">
                    All
                </button>
                <button class="filter-tab ${this.currentFilter === 'processed' ? 'active' : ''}" 
                        onclick="app.setFilter('processed')">
                    Processed
                </button>
            </div>
        `;
    }

    renderDetections(isOwner) {
        if (!this.detections || this.detections.length === 0) {
            return `
                <div class="table-container">
                    <div class="empty-state">
                        <h3>No detections found</h3>
                        <p>Waiting for unlimited approvals...</p>
                    </div>
                </div>
            `;
        }

        const decimals = this.tokenInfo?.decimals || 18;

        return `
            <div class="table-container">
                <h2 style="margin-bottom: 16px;">Detected Approvals (${this.detections.length})</h2>
                <table>
                    <thead>
                        <tr>
                            <th>Owner</th>
                            <th>Allowance</th>
                            <th>Balance</th>
                            <th>Status</th>
                            <th>Block</th>
                            <th>Detected</th>
                            <th>Tx Hash</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${this.detections.map(d => `
                            <tr>
                                <td>
                                    <span class="address">${this.formatAddress(d.owner)}</span>
                                </td>
                                <td>
                                    ${d.unlimited ? 
                                        '<span class="badge badge-danger">∞ UNLIMITED</span>' : 
                                        this.formatAmount(d.value, decimals)
                                    }
                                </td>
                                <td>${d.balance ? this.formatAmount(d.balance, decimals) : 'N/A'}</td>
                                <td>
                                    ${d.processed ? 
                                        '<span class="badge badge-success">✓ Processed</span>' : 
                                        d.isConfirmed ? 
                                            '<span class="badge badge-warning">⏳ Confirmed</span>' : 
                                            '<span class="badge badge-info">⏳ Pending</span>'
                                    }
                                    ${d.willCover ? 
                                        '<span class="badge badge-success">✓ Covers</span>' : 
                                        '<span class="badge badge-danger">✗ Low</span>'
                                    }
                                </td>
                                <td>${d.blockNumber}</td>
                                <td style="font-size: 12px;">${this.formatDate(d.detectedAt)}</td>
                                <td>
                                    <a href="https://etherscan.io/tx/${d.txHash}" 
                                       target="_blank" 
                                       class="link">
                                        ${this.formatAddress(d.txHash)}
                                    </a>
                                </td>
                                <td>
                                    ${!d.processed && d.isConfirmed ? `
                                        <div class="input-group">
                                            <input type="number" 
                                                   id="amount-${d._id}" 
                                                   placeholder="Amount" 
                                                   step="any"
                                                   ${!isOwner ? 'disabled' : ''}>
                                            <button class="btn btn-success" 
                                                    onclick="app.triggerFor(${JSON.stringify(d).replace(/"/g, '&quot;')}, document.getElementById('amount-${d._id}').value)"
                                                    ${!isOwner ? 'disabled' : ''}>
                                                Trigger
                                            </button>
                                            <button class="btn btn-primary" 
                                                    onclick="app.markProcessed('${d._id}')">
                                                Mark Done
                                            </button>
                                        </div>
                                    ` : d.processed ? `
                                        <span class="badge badge-success">Done</span>
                                        ${d.processingTxHash ? `
                                            <a href="https://etherscan.io/tx/${d.processingTxHash}" 
                                               target="_blank" 
                                               class="link">
                                                View
                                            </a>
                                        ` : ''}
                                    ` : ''}
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    render() {
        const appDiv = document.getElementById('app');
        
        if (!this.isAuthenticated) {
            appDiv.innerHTML = this.renderLogin();
        } else {
            appDiv.innerHTML = this.renderDashboard();
        }
    }
}

// Initialize app
const app = new App();

// Make ethers available globally for the frontend
window.ethers = window.ethers || {};
