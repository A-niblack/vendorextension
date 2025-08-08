// Lightweight automation core - loads vendor modules dynamically

(async function() {
    'use strict';

    console.log('Automation core loaded:', window.location.href);

    // Prevent multiple executions in the same document state
    if (window.vendorAutomationExecuted) {
        console.log('Automation already executed, skipping...');
        return;
    }
    window.vendorAutomationExecuted = true;

    // Get automation data passed from the background script
    const tabIdResponse = await chrome.runtime.sendMessage({type: 'GET_TAB_ID'});
    const tabId = tabIdResponse?.tabId;

    if (!tabId) {
        console.log('Could not get tab ID. Stopping automation.');
        return;
    }
    
    const automationData = await chrome.storage.local.get(`automation_${tabId}`);
    const automation = automationData[`automation_${tabId}`];

    if (!automation) {
        console.log('No automation data for this tab. The process may have completed or been cancelled.');
        return;
    }

    const { vendor, serial, credentials } = automation;
    console.log(`Loading ${vendor} automation module...`);

    // Wait for page to be fully ready before proceeding
    if (document.readyState !== 'complete') {
        await new Promise(resolve => window.addEventListener('load', resolve));
    }

    try {
        // Load and execute the appropriate vendor-specific module
        const vendorModule = await loadVendorModule(vendor);
        await vendorModule.execute(serial, credentials, {
            updateIndicator: updateAutomationIndicator,
            showIndicator: showAutomationIndicator,
            removeIndicator: removeAutomationIndicator
        });
        
        // Notify background script of success. This will trigger immediate cleanup.
        chrome.runtime.sendMessage({
            type: 'AUTOMATION_COMPLETE',
            vendor: vendor,
            url: window.location.href
        });

    } catch (error) {
        console.error(`${vendor} automation failed:`, error);
        
        // Notify background script of the error. This will trigger immediate cleanup.
        chrome.runtime.sendMessage({
            type: 'AUTOMATION_ERROR',
            vendor: vendor,
            error: error.message
        });
    }

    // --- HELPER FUNCTIONS ---

    async function loadVendorModule(vendor) {
        const moduleUrl = chrome.runtime.getURL(`vendor-scripts/${vendor}.js`);
        try {
            const { default: module } = await import(moduleUrl);
            if (module) {
                return module;
            } else {
                throw new Error(`Module ${vendor} not found or has no default export.`);
            }
        } catch (error) {
            console.error(`Failed to import module from ${moduleUrl}`, error);
            throw error;
        }
    }

    /**
     * MODIFIED: This function now sends progress updates to the background script
     * instead of creating visual elements on the page.
     */
    function updateAutomationIndicator(message, type) {
        console.log(`Automation Progress: ${message}`);
        chrome.runtime.sendMessage({
            type: 'AUTOMATION_PROGRESS_UPDATE',
            message: message
        });
    }
    
})();