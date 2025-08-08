document.addEventListener('DOMContentLoaded', () => {
  console.log('🚀 Vendor Lookup Browser Extension panel loaded');
  
  const root = document.getElementById('root');
  const shadow = root.attachShadow({ mode: 'open' });

  const AZURE_FUNCTION_URL = 'https://vendor-browser-function-app.azurewebsites.net/api/run';

  // --- NEW: Ruleset from panelupdate.txt for more robust detection ---
  const vendorRules = [
    { vendor: 'vin', regex: /^([A-HJ-NPR-Z0-9]{17})$/, length: [17,17] },
    { vendor: 'mercedes-benz', regex: /^\d{3}\.\d{3}-\d{2}-\d{6}$/, length: [null,null] },
    { vendor: 'perkins', regex: /^[A-Z]{2}\d{5}U\d{6}[A-Z]$/, length: [15,17] },
    { vendor: 'john-deere', regex: /^[A-Z]{2}\d{4}[A-Z]\d{6,}$/, length: [13,Infinity] },
    { vendor: 'navistar', regex: /^\d{3,4}[A-Z]{1,2}2U\d{7}$/, length: [12,14] },
    { vendor: 'detroit-diesel', regex: /^\d{1,3}[A-Z]\d{7}$/, length: [10,10] },
    { vendor: 'detroit-diesel', regex: /^47\d{4}[A-Z]\d{7}$/, length: [14,14] },
    { vendor: 'caterpillar', regex: /^[A-Z0-9]{3}\d{5}$/, length: [8,8], extra: (v) => /[A-Z]/.test(v.slice(0,3)) },
    { vendor: 'cummins', regex: /^\d{8}$/, length: [8,8] },
    { vendor: 'paccar', regex: /^[A-Z]\d{6}$/, length: [7,7] },
    { vendor: 'deutz', regex: /^\d{7,12}$/, length: [7,12] }
  ];

  shadow.innerHTML = `
    <style>
      :host {
        --primary-bg: #FFFFFF; --primary-text: #102647; --accent-color: #ECAC25;
        --border-color: #DBDEE3; --button-text: #FFFFFF; --disabled-bg: #9fa4ab;
      }
      * { box-sizing: border-box; margin: 0; padding: 0; }
      .container {
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        padding: 20px; background: var(--primary-bg); color: var(--primary-text); min-height: 100vh;
      }
      .header {
        display: flex; align-items: center; gap: 12px; padding-bottom: 12px;
        margin-bottom: 24px; border-bottom: 2px solid var(--accent-color);
      }
      .logo { width: 36px; height: 36px; }
      .header h1 { font-size: 20px; color: var(--primary-text); font-weight: 600; margin: 0; }
      #input-section { margin-bottom: 16px; }
      #input {
        width: 100%; padding: 10px 12px; font-size: 14px; border: 1px solid var(--border-color);
        border-radius: 6px; background: var(--primary-bg); color: var(--primary-text);
        transition: all 0.2s ease-in-out;
      }
      #input:focus {
        outline: none; border-color: var(--primary-text);
        box-shadow: 0 0 0 3px rgba(236, 172, 37, 0.4);
      }
      #go, #confirm-vendor {
        width: 100%; padding: 10px; margin-top: 12px; border: none; border-radius: 6px;
        background: var(--primary-text); color: var(--button-text); font-size: 16px;
        font-weight: 500; cursor: pointer; transition: background-color 0.2s ease, color 0.2s ease;
      }
      #go:hover:not(:disabled), #confirm-vendor:hover { background: var(--accent-color); color: var(--primary-text); }
      #go:disabled { background: var(--disabled-bg); color: var(--button-text); cursor: not-allowed; }
      #result { padding: 0; border-radius: 6px; font-size: 13px; line-height: 1.5; display: none; margin-top: 4px; }
      .result-vin-card {
        text-align: left; background-color: var(--primary-bg); border: 1px solid var(--border-color);
        border-radius: 6px; overflow: hidden;
      }
      .result-section { padding: 16px; }
      .result-section:not(:last-child) { border-bottom: 1px solid var(--border-color); }
      .result-section h3 { font-size: 16px; margin-bottom: 12px; color: var(--primary-text); font-weight: 600; }
      .result-section strong { color: var(--primary-text); font-weight: 500; }
      .data-grid { display: grid; grid-template-columns: auto 1fr; gap: 8px 12px; }
      .data-grid .label { font-weight: 500; text-align: right; white-space: nowrap; }
      .data-grid .value { word-break: break-word; }
      .part-notes { margin-top: 12px; font-style: italic; color: #555; }
      .success, .error {
        color: var(--primary-text); background-color: rgba(219, 222, 227, 0.8);
        text-align: center; padding: 12px; border-radius: 6px;
      }
      .error { color: #FFFFFF; background-color: #dc3545; }
      #vendor-selection-container { 
        margin-top: 20px; padding: 16px; border: 1px solid var(--border-color);
        border-radius: 6px; text-align: left; background-color: var(--primary-bg);
      }
      #vendor-selection-container h3 { font-size: 15px; margin-bottom: 12px; font-weight: 600; color: var(--primary-text); }
      #vendor-selection-container label { font-size: 14px; margin-left: 8px; vertical-align: middle; color: var(--primary-text); }
      #vendor-selection-container input[type="radio"] { vertical-align: middle; }
      #vendor-selection-container div { margin-bottom: 8px; }
      #confirm-vendor { font-size: 15px; margin-top: 16px; }
    </style>

    <div class="container">
      <div class="header">
        <svg class="logo" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
          <rect width="100" height="100" rx="20" fill="#102647"/>
          <path d="M25 75 L50 25 L75 75 M40 60 H60" stroke="#ECAC25" stroke-width="12" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <h1>Engine Search</h1>
      </div>
      <div id="input-section">
        <input id="input" placeholder="Enter VIN or serial number...">
        <button id="go">Lookup</button>
      </div>
      <div id="result"></div>
      <div id="vendor-selection-container" style="display: none;"></div>
    </div>
  `;

  const input = shadow.getElementById('input');
  const goBtn = shadow.getElementById('go');
  const result = shadow.getElementById('result');
  const selectionContainer = shadow.getElementById('vendor-selection-container');

  const detectInput = (raw_value) => {
    const value = raw_value.trim().toUpperCase().replace(/ /g, "");
    const special_value = raw_value.trim();
    const matches = new Set();
    vendorRules.forEach(rule => {
      const targetValue = (rule.vendor === 'mercedes-benz') ? special_value : value;
      const len = targetValue.length;
      const [minLen, maxLen] = rule.length;
      const lengthMatch = (minLen === null) || (len >= (minLen || -Infinity) && len <= (maxLen || Infinity));
      if (lengthMatch && rule.regex.test(targetValue)) {
          if (!rule.extra || rule.extra(targetValue)) {
            matches.add(rule.vendor);
          }
      }
    });
    if (matches.size === 0) throw new Error('Unknown vendor or invalid input format');
    return Array.from(matches);
  };

  const handleSubmit = async () => {
    const value = input.value;
    if (!value.trim()) { showError('Please enter a serial number or VIN'); return; }
    try {
      goBtn.disabled = true; goBtn.textContent = 'Processing...';
      result.style.display = 'none'; selectionContainer.style.display = 'none';
      const matches = detectInput(value);
      if (matches.length > 1 && !matches.includes('vin')) {
        showVendorSelection(matches, value.trim());
        goBtn.disabled = false; goBtn.textContent = 'Lookup';
      } else {
        const vendor = matches.includes('vin') ? 'vin' : matches[0];
        if (vendor === 'vin') { await handleVINLookup(value.trim()); } 
        else { await handleSerialLookup(vendor, value.trim()); }
        goBtn.disabled = false; goBtn.textContent = 'Lookup';
      }
    } catch (err) {
      showError(err.message);
      goBtn.disabled = false; goBtn.textContent = 'Lookup';
    }
  };
  
  const showVendorSelection = (matches, serial) => {
    let html = `<h3>Multiple vendors found. Please select one:</h3>`;
    matches.forEach((vendor, index) => {
      const vendorName = vendor.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
      html += `<div><input type="radio" id="${vendor}" name="vendor_choice" value="${vendor}" ${index === 0 ? 'checked' : ''}><label for="${vendor}">${vendorName}</label></div>`;
    });
    html += `<button id="confirm-vendor">Confirm Selection</button>`;
    selectionContainer.innerHTML = html;
    selectionContainer.style.display = 'block';
    shadow.getElementById('confirm-vendor').addEventListener('click', () => {
      const selectedVendor = shadow.querySelector('input[name="vendor_choice"]:checked').value;
      selectionContainer.style.display = 'none';
      goBtn.disabled = true; goBtn.textContent = 'Processing...';
      handleSerialLookup(selectedVendor, serial);
    });
  };

  const handleVINLookup = async (vin) => {
    try {
      const response = await fetch(AZURE_FUNCTION_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ vendor: 'vin', serial: vin }) });
      const apiResponse = await response.json();
      if (apiResponse.error) throw new Error(apiResponse.message || 'API returned an error.');
      if (apiResponse.data) { showVINResult(apiResponse.data, apiResponse.componentParts); } 
      else { showError('Failed to get VIN information.'); }
    } catch (error) {
      showError(`VIN lookup failed: ${error.message}`);
    }
  };

  const handleSerialLookup = async (vendor, serial) => {
    try {
      const response = await chrome.runtime.sendMessage({ type: 'START_AUTOMATION', vendor, serial });
      if (response.error) throw new Error(response.error);
      const vendorName = vendor.charAt(0).toUpperCase() + vendor.slice(1).replace(/-/g, ' ');
      showProgress(`Opening ${vendorName}...`);
    } catch (error) {
      showError(`Automation failed: ${error.message}`);
      goBtn.disabled = false; goBtn.textContent = 'Lookup';
    }
  };
  
  const formatLabel = (key) => key.replace(/([A-Z])/g, ' $1').replace(/^./, (str) => str.toUpperCase());

  const generateGridHtml = (dataObject) => {
      return Object.entries(dataObject)
        .filter(([_, value]) => value && value !== 'N/A' && value !== 'Not Applicable')
        .map(([key, value]) => `<div class="label">${formatLabel(key)}:</div><div class="value">${value}</div>`)
        .join('');
  };

  const showVINResult = (data, componentParts) => {
    const { year, make, model, type, engine, bodyClass, fuelType } = data;
    let html = '<div class="result-vin-card">';
    const vehicleInfo = { year, make, model, type: (type?.toLowerCase() === 'incomplete vehicle' ? 'Cab and Chassis' : type), bodyClass, fuelType };
    html += `<div class="result-section"><h3>Vehicle Information</h3><div class="data-grid">${generateGridHtml(vehicleInfo)}</div></div>`;
    html += `<div class="result-section"><h3>Engine Details (from VIN)</h3><div class="data-grid">${generateGridHtml(engine)}</div></div>`;
    if (componentParts && Object.keys(componentParts).length > 0) {
        const { description, manufacturer, hpTorque, notes, partNumbers } = componentParts;
        const mainPartInfo = { description, manufacturer, hpTorque };
        html += `<div class="result-section"><h3>Matched Engine & Part Data</h3><div class="data-grid">${generateGridHtml(mainPartInfo)}</div>`;
        if (notes && notes !== 'N/A') { html += `<div class="part-notes"><strong>Notes:</strong> ${notes}</div>`; }
        html += `</div><div class="result-section"><h3>Component Part Numbers (Reman)</h3><div class="data-grid">${generateGridHtml(partNumbers)}</div></div>`;
    }
    html += '</div>';
    result.className = ''; result.innerHTML = html; result.style.display = 'block';
  };

  const showProgress = (message) => { result.className = 'success'; result.innerHTML = `⚙️ ${message}`; result.style.display = 'block'; };
  const showSuccess = (message) => { result.className = 'success'; result.innerHTML = `✅ ${message}`; result.style.display = 'block'; };
  const showError = (message) => { result.className = 'error'; result.innerHTML = `❌ ${message}`; result.style.display = 'block'; };

  input.addEventListener('keypress', (e) => { if (e.key === 'Enter') handleSubmit(); });
  goBtn.addEventListener('click', handleSubmit);
  input.addEventListener('input', () => {
    if (result.style.display === 'block' || selectionContainer.style.display === 'block') {
      result.style.display = 'none'; result.className = ''; selectionContainer.style.display = 'none';
    }
  });

  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'AUTOMATION_STATUS_UPDATE') {
      console.log('Panel received status update:', message);
      if (message.status === 'complete' || message.status === 'error') { goBtn.disabled = false; goBtn.textContent = 'Lookup'; }
      switch (message.status) {
        case 'progress': showProgress(message.message); break;
        case 'complete': showSuccess(`Automation for ${message.vendor.charAt(0).toUpperCase() + message.vendor.slice(1).replace(/-/g, ' ')} completed.`); break;
        case 'error': showError(message.error); break;
      }
    }
  });

  input.focus();
});