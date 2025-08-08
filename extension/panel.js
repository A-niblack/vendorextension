document.addEventListener('DOMContentLoaded', () => {
  console.log('Vendor Lookup Browser Extension panel loaded');
  
  const root = document.getElementById('root');
  const shadow = root.attachShadow({ mode: 'open' });

  const AZURE_FUNCTION_URL = 'https://vendor-browser-function-app.azurewebsites.net/api/run';

  // Load vendor search service
  const vendorSearch = new VendorSearchService();

  // Vendor detection rules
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
        --success-bg: #d4edda; --error-bg: #f8d7da; --warning-bg: #fff3cd;
        --tab-inactive: #f8f9fa; --tab-active: #FFFFFF; --tab-border: #dee2e6;
      }
      
      * { box-sizing: border-box; margin: 0; padding: 0; }
      
      .container {
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        background: var(--primary-bg); color: var(--primary-text); height: 100vh;
        display: flex; flex-direction: column;
      }
      
      .header {
        display: flex; align-items: center; gap: 12px; padding: 16px 20px;
        border-bottom: 2px solid var(--accent-color); flex-shrink: 0;
      }
      
      .logo { width: 32px; height: 32px; }
      .header h1 { font-size: 18px; color: var(--primary-text); font-weight: 600; margin: 0; }
      
      /* Tab Navigation */
      .tab-navigation {
        display: flex; background: var(--tab-inactive); border-bottom: 1px solid var(--tab-border);
        flex-shrink: 0; overflow-x: auto;
      }
      
      .tab-button {
        padding: 12px 16px; background: var(--tab-inactive); border: none;
        border-bottom: 3px solid transparent; cursor: pointer; font-size: 12px;
        font-weight: 500; color: var(--primary-text); transition: all 0.2s ease;
        white-space: nowrap; min-width: 80px; text-align: left;
      }
      
      .tab-button:hover {
        background: var(--tab-active); border-bottom-color: var(--accent-color);
      }
      
      .tab-button.active {
        background: var(--tab-active); border-bottom-color: var(--accent-color);
        color: var(--accent-color); font-weight: 600;
      }
      
      /* Tab Content */
      .tab-content {
        flex: 1; overflow-y: auto; position: relative;
      }
      
      .tab-pane {
        display: none; padding: 16px; height: 100%; overflow-y: auto;
      }
      
      .tab-pane.active { display: block; }
      
      /* Form Controls */
      .form-group {
        margin-bottom: 12px;
      }
      
      .form-group label {
        display: block; font-size: 14px; font-weight: 500; margin-bottom: 6px;
        color: var(--primary-text);
      }
      
      .form-input {
        width: 100%; padding: 12px; font-size: 14px; border: 1px solid var(--border-color);
        border-radius: 6px; background: var(--primary-bg); color: var(--primary-text);
        transition: all 0.2s ease-in-out;
      }
      
      .form-input:focus {
        outline: none; border-color: var(--accent-color);
        box-shadow: 0 0 0 3px rgba(236, 172, 37, 0.2);
      }
      
      .btn {
        padding: 12px 20px; border: none; border-radius: 6px; font-size: 14px;
        font-weight: 500; cursor: pointer; transition: all 0.2s ease;
        display: inline-flex; align-items: center; gap: 8px;
      }
      
      .btn-primary {
        background: var(--primary-text); color: var(--button-text);
      }
      
      .btn-primary:hover:not(:disabled) {
        background: var(--accent-color); color: var(--primary-text);
      }
      
      .btn-primary:disabled {
        background: var(--disabled-bg); cursor: not-allowed;
      }
      
      .btn-block { width: 100%; justify-content: center; }
      
      /* Results Display */
      .result-container {
        margin-top: 12px; border-radius: 6px; font-size: 13px; line-height: 1.5;
      }
      
      .result-container.hidden { display: none; }
      
      .result-success {
        background: var(--success-bg); color: #155724; padding: 12px; border-radius: 6px;
        text-align: center;
      }
      
      .result-error {
        background: var(--error-bg); color: #721c24; padding: 12px; border-radius: 6px;
        text-align: center;
      }
      
      /* VIN Results Card */
      .vin-result-card {
        border: 1px solid var(--border-color); border-radius: 6px; overflow: hidden;
        background: var(--primary-bg);
      }
      
      .result-section {
        padding: 16px; border-bottom: 1px solid var(--border-color);
      }
      
      .result-section:last-child { border-bottom: none; }
      
      .result-section h3 {
        font-size: 16px; margin-bottom: 12px; color: var(--primary-text); font-weight: 600;
      }
      
      .data-grid {
        display: grid; grid-template-columns: auto 1fr; gap: 8px 12px;
      }
      
      .data-grid .label {
        font-weight: 500; text-align: right; white-space: nowrap; color: #666;
      }
      
      .data-grid .value { word-break: break-word; }
      
      /* Enhanced Vendor Search Results */
      .vendor-results-container {
        border: 1px solid var(--border-color); border-radius: 6px;
        background: var(--primary-bg);
      }
      
      .vendor-result-item {
        padding: 16px;
        border-bottom: 4px solid #e9ecef;
        animation: fadeInUp 0.3s ease-out;
        margin-bottom: 16px;
        background: #ffffff;
        border-radius: 8px;
        box-shadow: 0 2px 6px rgba(0,0,0,0.1);
      }
      
      .vendor-result-item:last-child {
        border-bottom: none;
        margin-bottom: 0;
      }
      
      .vendor-result-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 16px;
        padding-bottom: 12px;
        border-bottom: 2px solid var(--border-color);
      }
      
      .vendor-name {
        font-weight: 700;
        color: var(--primary-text);
        font-size: 20px;
      }
      
      .vendor-status {
        font-size: 14px;
        padding: 6px 12px;
        border-radius: 16px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        border: 1px solid;
      }
      
      .status-found {
        background: #d4edda;
        color: #155724;
        border-color: #c3e6cb;
      }
      
      .status-error {
        background: #f8d7da;
        color: #721c24;
        border-color: #f5c6cb;
      }
      
      .status-not-found {
        background: #fff3cd;
        color: #856404;
        border-color: #ffeaa7;
      }
      
      /* Enhanced Results Table Styles */
      .vendor-summary-text {
        font-size: 16px;
        color: #666;
        margin-bottom: 12px;
        font-weight: 500;
      }

      .vendor-results-table {
        border: 1px solid var(--border-color);
        border-radius: 6px;
        overflow: hidden;
        font-size: 16px;
        background: #ffffff;
        margin-top: 8px;
        box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        width: 100%;
      }

      .results-table-header {
        display: grid;
        grid-template-columns: 1fr 2fr;
        background: var(--primary-text);
        color: var(--button-text);
        font-weight: 600;
        font-size: 14px;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        border-bottom: 2px solid var(--border-color);
      }

      .results-table-body {
        /* Removed max-height and overflow-y to allow full expansion */
      }

      .results-table-row {
        display: grid;
        grid-template-columns: 1fr 2fr;
        border-bottom: 1px solid #e9ecef;
        background: #ffffff;
        transition: background-color 0.15s ease;
      }

      .results-table-row:hover {
        background: #f8f9fa;
      }

      .results-table-row:last-child {
        border-bottom: none;
      }

      .table-col-part,
      .table-col-desc {
        padding: 14px 12px;
        border-right: 1px solid #e9ecef;
        line-height: 1.5;
        word-break: break-word;
        overflow-wrap: break-word;
        font-size: 16px;
      }

      .results-table-header .table-col-part,
      .results-table-header .table-col-desc {
        padding: 12px;
      }

      .table-col-desc:last-child,
      .results-table-header .table-col-desc:last-child {
        border-right: none;
      }

      .table-col-part {
        font-family: 'Courier New', monospace;
        font-weight: 700;
        color: var(--primary-text);
        background: #fafbfc;
      }

      .table-col-desc {
        color: #495057;
        font-size: 16px;
        background: #ffffff;
      }

      /* Removed scrollbar styles since overflow is removed */

      /* Empty state styling */
      .vendor-summary {
        font-size: 16px;
        color: #6c757d;
        font-style: italic;
        padding: 12px 0;
      }
      
      /* Status Messages */
      .status-message {
        padding: 8px 12px; font-size: 14px; border-radius: 4px; margin-bottom: 8px;
        background: #e3f2fd; color: #1565c0; border-left: 4px solid #2196f3;
      }
      
      /* Vendor Selection */
      .vendor-selection {
        margin-top: 12px; padding: 12px; border: 1px solid var(--border-color);
        border-radius: 6px; background: #f8f9fa;
      }
      
      .vendor-selection h4 {
        font-size: 15px; margin-bottom: 8px; font-weight: 600; color: var(--primary-text);
      }
      
      .vendor-option {
        margin-bottom: 8px; display: flex; align-items: center; gap: 8px;
      }
      
      .vendor-option input[type="radio"] { margin: 0; }
      .vendor-option label { margin: 0; font-size: 14px; cursor: pointer; }
      
      /* Animations */
      @keyframes fadeInUp {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
      }
      
      /* Placeholder Content */
      .placeholder-content {
        text-align: center; padding: 40px 20px; color: #666;
      }
      
      .placeholder-content h3 {
        font-size: 18px; margin-bottom: 12px; color: var(--primary-text);
      }
      
      .placeholder-content p {
        font-size: 14px; line-height: 1.5; max-width: 280px; margin: 0 auto;
      }

      /* Responsive adjustments for extension width */
      @media (max-width: 400px) {
        .results-table-header,
        .results-table-row {
          grid-template-columns: 1fr 2fr;
        }
        
        .table-col-part,
        .table-col-desc {
          padding: 12px 10px;
          font-size: 14px;
        }
        
        .vendor-name {
          font-size: 18px;
        }
      }
    </style>

    <div class="container">
      <!-- Header -->
      <div class="header">
        <h1>M&D Distributors</h1>
      </div>

      <!-- Tab Navigation -->
      <div class="tab-navigation">
        <button class="tab-button active" data-tab="esn-vin">ESN/VIN</button>
        <button class="tab-button" data-tab="cross-ref">Cross Ref</button>
        <button class="tab-button" data-tab="ask-wayne">Ask Wayne</button>
        <button class="tab-button" data-tab="warranty">Warranty</button>
      </div>

      <!-- Tab Content -->
      <div class="tab-content">
        <!-- ESN/VIN Tab -->
        <div id="esn-vin" class="tab-pane active">
          <div class="form-group">
            <label for="vin-input">VIN or Serial Number</label>
            <input id="vin-input" class="form-input" placeholder="Enter VIN or engine serial number..." autocomplete="off">
          </div>
          
          <button id="vin-lookup-btn" class="btn btn-primary btn-block">
            <span></span> Lookup
          </button>
          
          <div id="vin-result" class="result-container hidden"></div>
          <div id="vendor-selection" class="vendor-selection" style="display: none;"></div>
        </div>

        <!-- Cross Reference Tab -->
        <div id="cross-ref" class="tab-pane">
          <div class="form-group">
            <label for="part-search-input">Multi-Vendor Part Search</label>
            <input id="part-search-input" class="form-input" placeholder="Enter part number to search across all vendors..." autocomplete="off">
          </div>
          
          <button id="part-search-btn" class="btn btn-primary btn-block">
            <span>🏭</span> Search All Vendors
          </button>
          
          <div id="part-search-status" class="status-message" style="display: none;"></div>
          <div id="part-search-results" class="result-container hidden"></div>
        </div>

        <!-- Ask Wayne Tab -->
        <div id="AskWayne" class="tab-pane">
          <div class="placeholder-content">
            <h3>AskWayne</h3>
            <p>Look up information for engines and parts.</p>
          </div>
        </div>

        <!-- Warranty Tab -->
        <div id="warranty" class="tab-pane">
          <div class="placeholder-content">
            <h3>Warranty Information</h3>
            <p>Look up warranty status and coverage information for engines and parts.</p>
          </div>
        </div>
      </div>
    </div>
  `;

  // Get DOM references
  const tabButtons = shadow.querySelectorAll('.tab-button');
  const tabPanes = shadow.querySelectorAll('.tab-pane');
  
  // ESN/VIN tab elements
  const vinInput = shadow.getElementById('vin-input');
  const vinLookupBtn = shadow.getElementById('vin-lookup-btn');
  const vinResult = shadow.getElementById('vin-result');
  const vendorSelection = shadow.getElementById('vendor-selection');
  
  // Part search elements
  const partSearchInput = shadow.getElementById('part-search-input');
  const partSearchBtn = shadow.getElementById('part-search-btn');
  const partSearchStatus = shadow.getElementById('part-search-status');
  const partSearchResults = shadow.getElementById('part-search-results');

  // Tab state
  let currentVendorSearch = null;
  let vendorSearchResultsData = [];

  // --- TAB NAVIGATION ---
  function switchTab(targetTab) {
    // Update tab buttons
    tabButtons.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === targetTab);
    });
    
    // Update tab panes
    tabPanes.forEach(pane => {
      pane.classList.toggle('active', pane.id === targetTab);
    });
  }

  tabButtons.forEach(button => {
    button.addEventListener('click', () => {
      switchTab(button.dataset.tab);
    });
  });

  // --- VIN/SERIAL LOOKUP FUNCTIONS ---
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

  const handleVINSubmit = async () => {
    const value = vinInput.value.trim();
    if (!value) {
      showVINError('Please enter a serial number or VIN');
      return;
    }

    try {
      vinLookupBtn.disabled = true;
      vinLookupBtn.innerHTML = '<span></span> Processing...';
      vinResult.classList.add('hidden');
      vendorSelection.style.display = 'none';

      const matches = detectInput(value);
      
      if (matches.length > 1 && !matches.includes('vin')) {
        showVendorSelection(matches, value);
        vinLookupBtn.disabled = false;
        vinLookupBtn.innerHTML = '<span></span> Lookup';
      } else {
        const vendor = matches.includes('vin') ? 'vin' : matches[0];
        if (vendor === 'vin') {
          await handleVINLookup(value);
        } else {
          await handleSerialLookup(vendor, value);
        }
        vinLookupBtn.disabled = false;
        vinLookupBtn.innerHTML = '<span></span> Lookup';
      }
    } catch (err) {
      showVINError(err.message);
      vinLookupBtn.disabled = false;
      vinLookupBtn.innerHTML = '<span></span> Lookup';
    }
  };

  const showVendorSelection = (matches, serial) => {
    let html = `<h4>Multiple vendors found. Please select one:</h4>`;
    matches.forEach((vendor, index) => {
      const vendorName = vendor.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
      html += `<div class="vendor-option">
        <input type="radio" id="${vendor}" name="vendor_choice" value="${vendor}" ${index === 0 ? 'checked' : ''}>
        <label for="${vendor}">${vendorName}</label>
      </div>`;
    });
    html += `<button id="confirm-vendor" class="btn btn-primary" style="margin-top: 12px;">Confirm Selection</button>`;
    
    vendorSelection.innerHTML = html;
    vendorSelection.style.display = 'block';
    
    shadow.getElementById('confirm-vendor').addEventListener('click', () => {
      const selectedVendor = shadow.querySelector('input[name="vendor_choice"]:checked').value;
      vendorSelection.style.display = 'none';
      vinLookupBtn.disabled = true;
      vinLookupBtn.innerHTML = '<span>⏳</span> Processing...';
      handleSerialLookup(selectedVendor, serial);
    });
  };

  const handleVINLookup = async (vin) => {
    try {
      const response = await fetch(AZURE_FUNCTION_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vendor: 'vin', serial: vin })
      });
      
      const apiResponse = await response.json();
      if (apiResponse.error) throw new Error(apiResponse.message || 'API returned an error.');
      
      if (apiResponse.data) {
        showVINResult(apiResponse.data, apiResponse.componentParts);
      } else {
        showVINError('Failed to get VIN information.');
      }
    } catch (error) {
      showVINError(`VIN lookup failed: ${error.message}`);
    }
  };

  const handleSerialLookup = async (vendor, serial) => {
    try {
      const response = await chrome.runtime.sendMessage({ type: 'START_AUTOMATION', vendor, serial });
      if (response.error) throw new Error(response.error);
      
      const vendorName = vendor.charAt(0).toUpperCase() + vendor.slice(1).replace(/-/g, ' ');
      showVINProgress(`Opening ${vendorName}...`);
    } catch (error) {
      showVINError(`Automation failed: ${error.message}`);
      vinLookupBtn.disabled = false;
      vinLookupBtn.innerHTML = '<span></span> Lookup';
    }
  };

  // --- PART SEARCH FUNCTIONS ---
  const handlePartSearch = async () => {
    const partNumber = partSearchInput.value.trim();
    if (!partNumber) {
      showPartSearchError('Please enter a part number');
      return;
    }

    try {
      partSearchBtn.disabled = true;
      partSearchBtn.innerHTML = '<span></span> Searching...';
      vendorSearchResultsData = [];
      partSearchResults.innerHTML = '';
      partSearchResults.classList.add('hidden');
      showPartSearchStatus('Starting multi-vendor search...');

      const { searchId, webSocketUrl } = await vendorSearch.startSearch(partNumber);
      showPartSearchStatus(`Connected to search ${searchId}...`);

      currentVendorSearch = { searchId, partNumber };

      await vendorSearch.connectToResults(searchId, webSocketUrl, {
        onConnected: () => {
          showPartSearchStatus('Waiting for vendor responses...');
        },
        
        onResult: (result) => {
          addVendorResult(result);
        },
        
        onCompleted: () => {
          showPartSearchStatus('Multi-vendor search completed!');
          partSearchBtn.disabled = false;
          partSearchBtn.innerHTML = '<span></span> Search All Vendors';
          VendorSearchService.saveRecentVendorSearch(partNumber, vendorSearchResultsData);
        },
        
        onError: (error) => {
          showPartSearchError(`Search error: ${error}`);
          partSearchBtn.disabled = false;
          partSearchBtn.innerHTML = '<span></span> Search All Vendors';
        }
      });

    } catch (error) {
      showPartSearchError(`Failed to start search: ${error.message}`);
      partSearchBtn.disabled = false;
      partSearchBtn.innerHTML = '<span></span> Search All Vendors';
    }
  };

  const addVendorResult = (result) => {
    console.log(` [UI DEBUG] addVendorResult called with:`, {
      vendor: result?.vendor,
      status: result?.status,
      summary: result?.summary,
      crossReferencesCount: result?.details?.crossReferences?.length || 0,
      fullResult: result
    });

    // Validate result structure
    if (!result || !result.vendor) {
      console.error(` [UI DEBUG] Invalid result structure:`, result);
      return;
    }

    vendorSearchResultsData.push(result);
    
    if (partSearchResults.innerHTML === '') {
      partSearchResults.innerHTML = '<div class="vendor-results-container"></div>';
      partSearchResults.classList.remove('hidden');
      console.log(` [UI DEBUG] Created results container`);
    }

    const container = partSearchResults.querySelector('.vendor-results-container');
    const resultElement = document.createElement('div');
    resultElement.className = 'vendor-result-item';
    
    const statusClass = getVendorStatusClass(result.status);
    const crossReferences = result.details?.crossReferences || [];
    const totalCount = crossReferences.length;
    
    let contentHtml = `
      <div class="vendor-result-header">
        <span class="vendor-name">${result.vendor}</span>
        <span class="vendor-status ${statusClass}">${result.status}</span>
      </div>
    `;

    if (totalCount === 0) {
      // No results found
      contentHtml += `<div class="vendor-summary">${result.summary || 'No cross references found'}</div>`;
    } else {
      // Results found - show summary and compact table
      contentHtml += `
        <div class="vendor-summary-text">${totalCount} cross reference(s) found</div>
        <div class="vendor-results-table">
          <div class="results-table-header">
            <div class="table-col-part">Part Number</div>
            <div class="table-col-desc">Description</div>
          </div>
          <div class="results-table-body">
      `;
      
      // Add all cross-references to the compact table (no vendor column)
      crossReferences.forEach(ref => {
        const partNumber = ref.partNumber || 'N/A';
        const description = ref.description || 'No description available';
        
        contentHtml += `
          <div class="results-table-row">
            <div class="table-col-part">${partNumber}</div>
            <div class="table-col-desc">${description}</div>
          </div>
        `;
      });
      
      contentHtml += `
          </div>
        </div>
      `;
    }

    resultElement.innerHTML = contentHtml;
    container.appendChild(resultElement);
    console.log(` [UI DEBUG] Added result element to DOM for vendor: ${result.vendor} (${totalCount} results)`);
    
    const foundCount = vendorSearchResultsData.filter(r => 
      r.status.toLowerCase().includes('found') && !r.status.toLowerCase().includes('not found')
    ).length;
    
    const totalResults = vendorSearchResultsData.reduce((sum, r) => 
      sum + (r.details?.crossReferences?.length || 0), 0
    );
    
    showPartSearchStatus(`${vendorSearchResultsData.length} vendors responded, ${foundCount} found results (${totalResults} total parts)`);
    console.log(` [UI DEBUG] Updated status: ${vendorSearchResultsData.length} total vendors, ${foundCount} found results, ${totalResults} total parts`);
  };

  // --- DISPLAY FUNCTIONS ---
  const showVINResult = (data, componentParts) => {
    const { year, make, model, type, engine, bodyClass, fuelType } = data;
    let html = '<div class="vin-result-card">';
    
    const vehicleInfo = { 
      year, make, model, 
      type: (type?.toLowerCase() === 'incomplete vehicle' ? 'Cab and Chassis' : type), 
      bodyClass, fuelType 
    };
    
    html += `<div class="result-section">
      <h3>Vehicle Information</h3>
      <div class="data-grid">${generateGridHtml(vehicleInfo)}</div>
    </div>`;
    
    html += `<div class="result-section">
      <h3>Engine Details (from VIN)</h3>
      <div class="data-grid">${generateGridHtml(engine)}</div>
    </div>`;
    
    if (componentParts && Object.keys(componentParts).length > 0) {
      const { description, manufacturer, hpTorque, notes, partNumbers } = componentParts;
      const mainPartInfo = { description, manufacturer, hpTorque };
      
      html += `<div class="result-section">
        <h3>Matched Engine & Part Data</h3>
        <div class="data-grid">${generateGridHtml(mainPartInfo)}</div>`;
      
      if (notes && notes !== 'N/A') {
        html += `<div style="margin-top: 12px; font-style: italic; color: #666;"><strong>Notes:</strong> ${notes}</div>`;
      }
      
      html += `</div><div class="result-section">
        <h3>Component Part Numbers (Reman)</h3>
        <div class="data-grid">${generateGridHtml(partNumbers)}</div>
      </div>`;
    }
    
    html += '</div>';
    vinResult.innerHTML = html;
    vinResult.classList.remove('hidden');
  };

  const showVINProgress = (message) => {
    vinResult.innerHTML = `<div class="result-success"> ${message}</div>`;
    vinResult.classList.remove('hidden');
  };

  const showVINSuccess = (message) => {
    vinResult.innerHTML = `<div class="result-success"> ${message}</div>`;
    vinResult.classList.remove('hidden');
  };

  const showVINError = (message) => {
    vinResult.innerHTML = `<div class="result-error"> ${message}</div>`;
    vinResult.classList.remove('hidden');
  };

  const showPartSearchStatus = (message) => {
    partSearchStatus.textContent = message;
    partSearchStatus.style.display = 'block';
  };

  const showPartSearchError = (message) => {
    partSearchStatus.innerHTML = `<span style="color: #dc3545;"> ${message}</span>`;
    partSearchStatus.style.display = 'block';
  };

  // --- UTILITY FUNCTIONS ---
  const formatLabel = (key) => key.replace(/([A-Z])/g, ' $1').replace(/^./, (str) => str.toUpperCase());

  const generateGridHtml = (dataObject) => {
    return Object.entries(dataObject)
      .filter(([_, value]) => value && value !== 'N/A' && value !== 'Not Applicable')
      .map(([key, value]) => `<div class="label">${formatLabel(key)}:</div><div class="value">${value}</div>`)
      .join('');
  };

  const getVendorStatusClass = (status) => {
    const s = (status || '').toLowerCase();
    if (s.includes('found') && !s.includes('not found')) return 'status-found';
    if (s.includes('not found') || s.includes('no results')) return 'status-not-found';
    return 'status-error';
  };

  // --- EXPORT FUNCTION ---
  const exportResults = () => {
    if (vendorSearchResultsData.length === 0) {
      alert('No results to export');
      return;
    }
    
    let csvContent = 'Vendor,Part Number,Description,Status\n';
    
    vendorSearchResultsData.forEach(vendor => {
      if (vendor.details?.crossReferences?.length > 0) {
        vendor.details.crossReferences.forEach(ref => {
          const line = `"${vendor.vendor}","${ref.partNumber || ''}","${ref.description || ''}","${vendor.status}"\n`;
          csvContent += line;
        });
      } else {
        const line = `"${vendor.vendor}","","","${vendor.status}"\n`;
        csvContent += line;
      }
    });
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vendor-search-results-${Date.now()}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  // --- EVENT LISTENERS ---
  vinInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleVINSubmit();
  });
  
  vinLookupBtn.addEventListener('click', handleVINSubmit);
  
  vinInput.addEventListener('input', () => {
    if (!vinResult.classList.contains('hidden') || vendorSelection.style.display === 'block') {
      vinResult.classList.add('hidden');
      vendorSelection.style.display = 'none';
    }
  });

  partSearchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handlePartSearch();
  });
  
  partSearchBtn.addEventListener('click', handlePartSearch);
  
  partSearchInput.addEventListener('input', () => {
    if (!partSearchResults.classList.contains('hidden')) {
      partSearchResults.classList.add('hidden');
      partSearchStatus.style.display = 'none';
    }
  });

  // --- MESSAGE LISTENERS ---
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'AUTOMATION_STATUS_UPDATE') {
      if (message.status === 'complete' || message.status === 'error') {
        vinLookupBtn.disabled = false;
        vinLookupBtn.innerHTML = '<span></span> Lookup';
      }
      
      switch (message.status) {
        case 'progress':
          showVINProgress(message.message);
          break;
        case 'complete':
          showVINSuccess(`Automation for ${message.vendor.charAt(0).toUpperCase() + message.vendor.slice(1).replace(/-/g, ' ')} completed.`);
          break;
        case 'error':
          showVINError(message.error);
          break;
      }
    }

    if (message.type === 'VENDOR_SEARCH_PROGRESS') {
      showPartSearchStatus(message.message);
    }
    
    if (message.type === 'VENDOR_SEARCH_COMPLETE') {
      showPartSearchStatus('Multi-vendor search completed!');
      partSearchBtn.disabled = false;
      partSearchBtn.innerHTML = '<span></span> Search All Vendors';
    }
    
    if (message.type === 'VENDOR_SEARCH_ERROR') {
      showPartSearchError(message.error);
      partSearchBtn.disabled = false;
      partSearchBtn.innerHTML = '<span></span> Search All Vendors';
    }
  });

  // Focus the first input on load
  vinInput.focus();

  // Add global function for testing
  window.testVendorResult = () => {
    console.log(`[TEST] Simulating vendor result...`);
    const testResult = {
      vendor: 'Test Vendor',
      status: 'Results Found',
      summary: 'Test part number found',
      details: { 
        crossReferences: [
          { partNumber: 'TEST123', description: 'Test part description' },
          { partNumber: 'TEST456', description: 'Another test part' }
        ] 
      }
    };
    addVendorResult(testResult);
  };

  // Add global export function
  window.exportVendorResults = exportResults;
});