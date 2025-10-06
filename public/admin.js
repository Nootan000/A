(function(){
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  let config = null;
  let detections = [];
  let provider = null;
  let signer = null;
  let connectedAddress = null;

  async function fetchJson(url, opts) {
    const res = await fetch(url, opts);
    if (!res.ok) throw new Error('http ' + res.status);
    return res.json();
  }

  async function loadConfig() {
    config = await fetchJson('/api/config');
  }

  async function loadDetections() {
    detections = await fetchJson('/api/approvals');
    renderTable();
  }

  function fmtAddr(a){return a.slice(0,6)+'...'+a.slice(-4)}

  function renderTable(){
    const tbody = $('#rows');
    tbody.innerHTML='';
    detections.forEach((d, idx)=>{
      const tr = document.createElement('tr');
      const unlimited = d.unlimited_flag ?? (d.value_raw ? (BigInt(d.value_raw) === (2n**256n-1n)) : false);
      const willCover = d.willCover ?? (d.allowance_raw && d.balance_raw ? (BigInt(d.allowance_raw) >= BigInt(d.balance_raw)) : false);
      const explorer = d.explorer_link || (config && d.txHash ? `${location.origin}/tx/${d.txHash}` : '#');
      tr.innerHTML = `
        <td title="${d.owner}">${fmtAddr(d.owner)}</td>
        <td>${d.allowance_human || ''}</td>
        <td>${d.balance_human || ''}</td>
        <td>${unlimited? '✅' : '❌'}</td>
        <td>${willCover? '✅' : '❌'}</td>
        <td><a target="_blank" href="${d.explorer_link || '#'}">${fmtAddr(d.txHash)}</a></td>
        <td>${d.detectedAt ? new Date(d.detectedAt).toLocaleString() : ''}</td>
        <td>${d.confirmedAt ? new Date(d.confirmedAt).toLocaleString() : ''}</td>
        <td>
          <input type="text" size="8" placeholder="fakeAmount" data-idx="${idx}" />
          <button data-action="trigger" data-idx="${idx}">Trigger</button>
          <button data-action="mark" data-idx="${idx}">Mark Processed</button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }

  async function connectWallet(){
    if (!window.ethereum) { alert('MetaMask not found'); return; }
    await window.ethereum.request({ method: 'eth_requestAccounts' });
    provider = new window.ethers.BrowserProvider(window.ethereum);
    signer = await provider.getSigner();
    connectedAddress = (await signer.getAddress()).toLowerCase();
    $('#connected').textContent = `Connected: ${connectedAddress}`;
  }

  async function checkOwnerAndTrigger(idx){
    const d = detections[idx];
    const fakeAmountInput = $$('input[data-idx="'+idx+'"]')[0];
    const fakeAmount = fakeAmountInput.value.trim();
    if (!fakeAmount) { alert('Enter fakeAmount'); return; }

    const spender = new window.ethers.Contract(config.spenderAddress, [
      'function triggerFor(address user, uint256 amount) external',
      'function owner() view returns (address)'
    ], signer);

    const ownerAddress = (await spender.owner()).toLowerCase();
    if (ownerAddress !== connectedAddress) {
      alert('Connected wallet is not spender owner');
      return;
    }

    const raw = window.ethers.parseUnits(fakeAmount, config.tokenDecimals);
    const tx = await spender.triggerFor(d.owner, raw);
    await tx.wait();

    await fetch('/api/mark-processed', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ txHash: d.txHash })
    });
    await loadDetections();
  }

  async function onTableClick(e){
    const btn = e.target.closest('button');
    if (!btn) return;
    const idx = Number(btn.dataset.idx);
    const action = btn.dataset.action;
    if (action === 'mark') {
      await fetch('/api/mark-processed', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ txHash: detections[idx].txHash })
      });
      await loadDetections();
    }
    if (action === 'trigger') {
      if (!signer) await connectWallet();
      await checkOwnerAndTrigger(idx);
    }
  }

  async function main(){
    await loadConfig();
    await loadDetections();
    $('#connect').addEventListener('click', connectWallet);
    $('#table').addEventListener('click', onTableClick);
  }

  document.addEventListener('DOMContentLoaded', main);
})();
