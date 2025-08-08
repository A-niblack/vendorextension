const AZURE_FUNCTION_BASE_URL = 'https://vendor-browser-function-app.azurewebsites.net/api';

// Extension startup
chrome.runtime.onStartup.addListener(() => {
  console.log('Vendor Lookup Browser Extension started');
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
});

chrome.runtime.onInstalled.addListener((details) => {
  console.log('Vendor Lookup Browser Extension installed:', details.reason);
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
});

// Open side panel when extension icon is clicked
chrome.action.onClicked.addListener((tab) => {
  chrome.sidePanel.open({ tabId: tab.id });
});

// Handle messages from content scripts and panel
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Background received message:', message.type);
  
  switch (message.type) {
    // Existing automation messages
    case 'AUTOMATION_COMPLETE':
      handleAutomationComplete(message, sender);
      break;
      
    case 'AUTOMATION_ERROR':
      handleAutomationError(message, sender);
      break;

    case 'AUTOMATION_PROGRESS_UPDATE':
      handleAutomationProgress(message);
      break;
      
    case 'START_AUTOMATION':
      startVendorAutomation(message.vendor, message.serial)
        .then(result => sendResponse(result))
        .catch(error => sendResponse({ error: error.message }));
      return true; // Indicates an async response
      
    case 'GET_TAB_ID':
      sendResponse({ tabId: sender.tab?.id });
      break;

    // NEW: Vendor search messages
    case 'VENDOR_SEARCH_PROGRESS':
      handleVendorSearchProgress(message);
      break;

    case 'VENDOR_SEARCH_RESULT':
      handleVendorSearchResult(message);
      break;

    case 'VENDOR_SEARCH_COMPLETE':
      handleVendorSearchComplete(message);
      break;

    case 'VENDOR_SEARCH_ERROR':
      handleVendorSearchError(message);
      break;

    case 'VENDOR_SEARCH_DISCONNECTED':
      handleVendorSearchDisconnected(message);
      break;
  }
});

// --- EXISTING AUTOMATION FUNCTIONS ---

function handleAutomationComplete(message, sender) {
  console.log(`Automation completed for ${message.vendor}`);
  
  const tabId = sender.tab.id;
  chrome.storage.local.remove(`automation_${tabId}`).then(() => {
    console.log(`🧹 Cleaned up automation data for tab ${tabId}.`);
  });
  
  chrome.runtime.sendMessage({
    type: 'AUTOMATION_STATUS_UPDATE',
    status: 'complete',
    vendor: message.vendor,
    url: message.url,
    timestamp: new Date().toISOString()
  }).catch(() => {});
}

function handleAutomationError(message, sender) {
  console.error(`Automation failed for ${message.vendor}:`, message.error);
  
  const tabId = sender.tab.id;
  chrome.storage.local.remove(`automation_${tabId}`).then(() => {
    console.log(`Cleaned up automation data on error for tab ${tabId}.`);
  });

  chrome.runtime.sendMessage({
    type: 'AUTOMATION_STATUS_UPDATE',
    status: 'error',
    vendor: message.vendor,
    error: message.error,
    timestamp: new Date().toISOString()
  }).catch(() => {});
}

function handleAutomationProgress(message) {
  console.log(`Automation progress: ${message.message}`);
  chrome.runtime.sendMessage({
    type: 'AUTOMATION_STATUS_UPDATE',
    status: 'progress',
    message: message.message
  }).catch(() => {});
}

// --- NEW: VENDOR SEARCH FUNCTIONS ---

function handleVendorSearchProgress(message) {
  console.log(`Vendor search progress: ${message.message}`);
  // Forward progress messages to panel
  chrome.runtime.sendMessage({
    type: 'VENDOR_SEARCH_PROGRESS',
    message: message.message
  }).catch(() => {});
}

function handleVendorSearchResult(message) {
  console.log(`Vendor search result from ${message.vendor}:`, message.status);
  // Forward result messages to panel
  chrome.runtime.sendMessage({
    type: 'VENDOR_SEARCH_RESULT',
    vendor: message.vendor,
    status: message.status,
    summary: message.summary,
    details: message.details
  }).catch(() => {});
}

function handleVendorSearchComplete(message) {
  console.log(`Vendor search completed: ${message.searchId}`);
  // Forward completion message to panel
  chrome.runtime.sendMessage({
    type: 'VENDOR_SEARCH_COMPLETE',
    searchId: message.searchId
  }).catch(() => {});
}

function handleVendorSearchError(message) {
  console.error(`Vendor search error: ${message.error}`);
  // Forward error message to panel
  chrome.runtime.sendMessage({
    type: 'VENDOR_SEARCH_ERROR',
    error: message.error
  }).catch(() => {});
}

function handleVendorSearchDisconnected(message) {
  console.log(`Vendor search disconnected: ${message.searchId}`);
  // Forward disconnection message to panel
  chrome.runtime.sendMessage({
    type: 'VENDOR_SEARCH_DISCONNECTED',
    searchId: message.searchId
  }).catch(() => {});
}

// --- EXISTING VENDOR AUTOMATION FUNCTIONS (unchanged) ---

// Start vendor automation in a new tab
async function startVendorAutomation(vendor, serial) {
  console.log(`Starting automation for ${vendor} with serial ${serial}`);
  
  try {
    const credentials = await getVendorCredentials(vendor);
    console.log(`Retrieved credentials for ${vendor}:`, credentials.user ? 'Yes' : 'No');
    
    const vendorConfig = getVendorConfig(vendor);
    if (!vendorConfig) throw new Error(`Unknown vendor: ${vendor}`);

    const tab = await chrome.tabs.create({ url: vendorConfig.url, active: true });
    console.log(`Created tab ${tab.id} for ${vendor} automation`);

    const automationData = { vendor, serial, credentials, config: vendorConfig, startTime: Date.now(), tabId: tab.id };
    await chrome.storage.local.set({ [`automation_${tab.id}`]: automationData });
    console.log(`Stored automation data for tab ${tab.id}`);

    return { success: true, tabId: tab.id, vendor: vendor, url: vendorConfig.url };

  } catch (error) {
    console.error('Failed to start automation:', error);
    throw error;
  }
}

// Get vendor credentials from Azure Key Vault
async function getVendorCredentials(vendor) {
  try {
    console.log(`Requesting credentials for ${vendor}`);
    const response = await fetch(`${AZURE_FUNCTION_BASE_URL}/get-credentials`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vendor })
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    const data = await response.json();
    console.log(`Credentials retrieved for ${vendor}:`, data.retrieved ? 'Success' : 'Not found');
    return data.credentials || {};
  } catch (error) {
    console.warn(`Could not get credentials for ${vendor}:`, error.message);
    return {};
  }
}

// Get vendor configuration
function getVendorConfig(vendor) {
  const configs = {
    'caterpillar': { url: 'https://parts.cat.com/en/catcorp', requiresLogin: false, name: 'Caterpillar' },
    'cummins': { url: 'https://parts.cummins.com', requiresLogin: false, name: 'Cummins' },
    'john-deere': { url: 'https://signin.johndeere.com/oauth2/ausabzzga86EIeR4l1t7/v1/authorize?client_id=0oaavpqzpnASRPvJ71t7&redirect_uri=https://jdpsproductdata.deere.com/jdpspdsweb/login&response_type=code&scope=openid%20profile&state=oviqxO', requiresLogin: true, name: 'John Deere' },
    'detroit-diesel': { url: 'https://exceleratorparts.com/dtna/en/', requiresLogin: true, name: 'Detroit Diesel' },
    'paccar': { url: 'https://sso.paccar.net/WebIdPWSFederation/Login/EXTRANETADFS?wa=wsignin1.0&wtrealm=https%3a%2f%2fsts.us.lob.paccar.net%2fadfs%2fservices%2ftrust&wctx=dc972658-c1ac-46f8-93a6-b61a84863051&client-request-id=9a5ced2f-4c19-0000-7c5e-be031a4cda01', requiresLogin: true, name: 'Paccar' },
    'deutz': { url: 'https://se.deutzusa.com/', requiresLogin: true, name: 'Deutz' }
  };
  return configs[vendor];
}

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status !== 'complete') return;

  const storageKey = `automation_${tabId}`;
  const data = await chrome.storage.local.get(storageKey);
  const automationData = data[storageKey];

  if (!automationData) return;
  
  console.log(`Tab ${tabId} is ready. Injecting automation core...`);
  
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tabId },
      files: ['automation-core.js']
    });
    console.log(`Injection successful for tab ${tabId}.`);
  } catch (err) {
    console.error(`Failed to inject script into tab ${tabId}:`, err);
    handleAutomationError({ vendor: automationData.vendor, error: `Failed to inject script: ${err.message}` }, { tab: { id: tabId }});
  }
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  try {
    await chrome.storage.local.remove(`automation_${tabId}`);
    console.log(`Cleaned up automation data for closed tab ${tabId}`);
  } catch (error) {
    console.warn('Failed to clean up automation data for closed tab:', error);
  }
});