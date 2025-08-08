// Detroit Diesel automation module (Final Version with Conditional Login)
export default {
    async execute(serial, credentials, ui) {
        console.log('🔧 Starting Detroit Diesel intelligent automation...');

        const storageData = await chrome.storage.local.get('detroit_diesel_step');
        const currentStep = storageData.detroit_diesel_step || '0';
        console.log(`Current automation step: ${currentStep}`);

        try {
            // First, handle the initial page load (Step 0) or an already logged-in state.
            if (currentStep === '0') {
                ui.updateIndicator('Checking login status...', 'info');
                await this.sleep(1000); // Allow page to settle

                const signInLink = await this.findElement('.navbar__right-section [href="login"]', 3000);

                if (signInLink) {
                    // --- PATH A: USER IS LOGGED OUT ---
                    console.log('"Sign In" link found. Starting login process...');
                    await chrome.storage.local.set({ 'detroit_diesel_step': '1' });
                    await this.clickElement(signInLink, 'Sign In Link');
                } else {
                    // --- PATH B: USER IS LIKELY ALREADY LOGGED IN ---
                    console.log('"Sign In" link not found. Assuming user is already logged in.');
                    ui.updateIndicator('Already logged in. Starting vehicle search...', 'info');
                    // Execute the post-login logic directly.
                    await this.performVehicleSearch(serial, ui);
                    // Since the search is the last step, we clean up and finish.
                    await chrome.storage.local.remove('detroit_diesel_step');
                }
                return; // End the current execution after deciding the path.
            }

            // If we are past step 0, continue with the state machine for the login process.
            switch (currentStep) {
                case '1':
                    // --- STEP 1: Login Page -> Click DTNA Connect ---
                    ui.updateIndicator('Selecting DTNA Connect...', 'info');
                    const dtnaConnectLink = await this.findElement('[href="/samlsinglesignon/saml/daimler-sso/siteminder"]', 10000);
                    if (!dtnaConnectLink) throw new Error('Could not find "DTNA Connect" option.');
                    await chrome.storage.local.set({ 'detroit_diesel_step': '2' });
                    await this.clickElement(dtnaConnectLink, 'DTNA Connect Link');
                    break;

                case '2':
                    // --- STEP 2: SSO Page -> Fill Credentials and Login ---
                    ui.updateIndicator('Finding login form...', 'info');
                    const userIdField = await this.findElement('#signInName', 10000);
                    if (!userIdField) throw new Error('Could not find User ID field.');
                    const passwordField = await this.findElement('#password', 1000);
                    if (!passwordField) throw new Error('Could not find Password field.');
                    
                    ui.updateIndicator('Filling credentials...', 'info');
                    await this.fillElement(userIdField, credentials.user);
                    await this.fillElement(passwordField, credentials.pass);

                    ui.updateIndicator('Logging in...', 'info');
                    const loginBtn = await this.findElement('#next', 3000);
                    if (!loginBtn) throw new Error('Could not find Login button (#next).');
                    
                    // After clicking login, we expect the vehicle search logic to run.
                    // We can set the state to a final step or just let it run.
                    await chrome.storage.local.set({ 'detroit_diesel_step': '3' });
                    await this.clickElement(loginBtn, 'Login Button');
                    break;

                case '3':
                    // --- STEP 3: Post-Login -> Search for Vehicle ---
                    await this.performVehicleSearch(serial, ui);
                    // This is the end of the automation.
                    console.log('🎉 Detroit Diesel automation completed!');
                    await chrome.storage.local.remove('detroit_diesel_step'); // FINAL CLEANUP
                    break;
                    
                default:
                    throw new Error(`Unknown automation step: ${currentStep}`);
            }

        } catch (error) {
            console.error('Detroit Diesel automation error:', error);
            await chrome.storage.local.remove('detroit_diesel_step');
            throw error;
        }
    },

    /**
     * NEW HELPER FUNCTION for the post-login vehicle search actions.
     * This logic is now called from two different places.
     */
    async performVehicleSearch(serial, ui) {
        ui.updateIndicator('Waiting for dashboard...', 'info');
        const shopByVehicleBtn = await this.findElement('#shopByVehicleId', 15000);
        if (!shopByVehicleBtn) throw new Error('Could not find "Shop by Vehicle" button.');
        
        await this.clickElement(shopByVehicleBtn, 'Shop by Vehicle Button');
        await this.sleep(2000);

        ui.updateIndicator('Entering serial...', 'info');
        const vinInput = await this.findElement('#parts-pro-search-input', 5000);
        if (!vinInput) throw new Error('Could not find VIN/Serial input field.');
        await this.fillElement(vinInput, serial);

        ui.updateIndicator('Searching...', 'info');
        const searchBtn = await this.findElement('.js-pro-serial-search-table .table__submit', 3000);
        if (!searchBtn) throw new Error('Could not find Search button.');
        await this.clickElement(searchBtn, 'Search Button');
        await this.sleep(4000);

        ui.updateIndicator('Selecting vehicle link...', 'info');
        const vehicleResultLink = await this.findElement({ selector: 'a.js-details-url', text: serial }, 10000);
        if (!vehicleResultLink) throw new Error(`Could not find the final result link for "${serial}"`);
        await this.clickElement(vehicleResultLink, `Vehicle Result Link for ${serial}`);
    },

    // --- GENERIC HELPER FUNCTIONS (No changes needed) ---
    async clickElement(element, elementName = 'Element') {
        element.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
        await this.sleep(500);
        const innerElement = element.shadowRoot?.querySelector('button, a, div, img') || element;
        innerElement.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, composed: true }));
        await this.sleep(50);
        innerElement.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, composed: true }));
        innerElement.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    },
    async findElement(criteria, timeout = 5000, options = {}) {
        const endTime = Date.now() + timeout;
        const selector = typeof criteria === 'string' ? criteria : criteria.selector;
        const textToFind = typeof criteria === 'object' ? criteria.text : null;
        while (Date.now() < endTime) {
            const allMatches = this.querySelectorAllDeep(selector);
            for (const element of allMatches) {
                const isVisible = element.offsetWidth > 0 || element.offsetHeight > 0 || element.getClientRects().length > 0;
                const isDisabled = element.hasAttribute('disabled');
                const textMatch = !textToFind || element.textContent.trim().includes(textToFind);
                if (isVisible && (options.ignoreDisabled || !isDisabled) && textMatch) return element;
            }
            await this.sleep(100);
        }
        return null;
    },
    querySelectorAllDeep(selector, rootNode = document) {
        const results = [];
        function search(currentRoot) {
            try { results.push(...Array.from(currentRoot.querySelectorAll(selector))); } catch (e) {}
            const allChildren = currentRoot.querySelectorAll('*');
            for (const child of allChildren) { if (child.shadowRoot) search(child.shadowRoot); }
        }
        search(rootNode);
        return results;
    },
    async fillElement(element, value) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await this.sleep(300);
        element.focus();
        element.value = value;
        element.dispatchEvent(new Event('input', { bubbles: true }));
        element.dispatchEvent(new Event('change', { bubbles: true }));
        await this.sleep(300);
        element.blur();
    },
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
};