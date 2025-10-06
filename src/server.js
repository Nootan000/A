import express from 'express';
import basicAuth from 'express-basic-auth';
import morgan from 'morgan';
import cors from 'cors';
import { config } from './config.js';
import { initMongo, getCollections } from './mongo.js';
import { ApprovalMonitor } from './monitor.js';
import path from 'path';
import { fileURLToPath } from 'url';

const app = express();
app.use(express.json());
app.use(cors());
app.use(morgan('dev'));

// Basic auth for admin endpoints
app.use(['/','/admin','/api','/api/*'], basicAuth({
  users: { [config.adminUsername]: config.adminPassword },
  challenge: true,
}));

let monitor;

app.get('/health', async (req, res) => {
  res.json({ status: 'ok', lastBlockProcessed: monitor?.lastBlockProcessed ?? 0 });
});

app.get('/', (req, res) => {
  res.send('<html><body><h3>Approval Monitor</h3><a href="/admin">Open Admin</a></body></html>');
});

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use('/static', express.static(path.join(__dirname, '..', 'public')));

app.get('/admin', (req, res) => {
  res.send(`<!doctype html>
  <html>
    <head>
      <meta charset="utf-8" />
      <title>Admin</title>
      <script src="https://cdn.jsdelivr.net/npm/ethers@6.13.2/dist/ethers.umd.min.js"></script>
      <style>
        body { font-family: sans-serif; padding: 16px; }
        table { border-collapse: collapse; width: 100%; }
        th, td { border: 1px solid #ddd; padding: 8px; }
        th { background: #f5f5f5; }
      </style>
    </head>
    <body>
      <h2>Unlimited Approvals</h2>
      <div>
        <button id="connect">Connect Wallet</button>
        <span id="connected"></span>
      </div>
      <table id="table">
        <thead>
          <tr>
            <th>Owner</th>
            <th>Allowance</th>
            <th>Balance</th>
            <th>Unlimited</th>
            <th>Will Cover</th>
            <th>Tx</th>
            <th>Detected</th>
            <th>Confirmed</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody id="rows"></tbody>
      </table>
      <script src="/static/admin.js"></script>
    </body>
  </html>`);
});

// Temporary placeholder for APIs until implemented
app.get('/api/approvals', async (req, res) => {
  const { detections } = getCollections();
  if (!detections) return res.json([]);
  const rows = await detections
    .find({}, { projection: { _id: 0 } })
    .sort({ blockNumber: -1 })
    .limit(200)
    .toArray();
  res.json(rows);
});

app.post('/api/mark-processed', async (req, res) => {
  const { txHash } = req.body || {};
  if (!txHash) return res.status(400).json({ error: 'txHash required' });
  const { detections } = getCollections();
  if (!detections) return res.status(400).json({ error: 'no db' });
  await detections.updateOne({ txHash }, { $set: { processed: true } });
  res.json({ ok: true });
});

app.get('/api/config', (req, res) => {
  res.json({
    tokenAddress: config.tokenAddress,
    spenderAddress: config.spenderAddress,
    tokenDecimals: config.tokenDecimals,
    chainId: config.chainId,
    adminBaseUrl: config.adminBaseUrl,
  });
});

const PORT = config.adminPort;

initMongo().then(async () => {
  monitor = new ApprovalMonitor();
  await monitor.start();
  app.listen(PORT, () => {
    console.log(`server listening on http://localhost:${PORT}`);
  });
});
