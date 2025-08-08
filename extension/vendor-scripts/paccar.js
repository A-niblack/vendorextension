// Paccar automation module (Translated from Puppeteer)
export default {
    async execute(serial, credentials, ui) {
        console.log('🔧 Starting PACCAR automation module...');
        
        if (!credentials?.user || !credentials?.pass) {
            throw new Error('PACCAR requires username and password, but they were not provided from the backend.');
        }

        const storageData = await chrome.storage.local.get('paccar_step');
        const currentStep = storageData.paccar_step || '0';
        console.log(`Current automation step: ${currentStep}`);

        try {
            switch (currentStep) {
                case '0':
                    // --- STEP 0: Login Page ---
                    ui.updateIndicator('Filling credentials...', 'info');
                    const usernameField = await this.findElement('#eid-username-input', 10000);
                    if (!usernameField) throw new Error('Could not find the Username field (#eid-username-input).');
                    const passwordField = await this.findElement('#eid-password-input', 1000);
                    if (!passwordField) throw new Error('Could not find the Password field (#eid-password-input).');
                    
                    await this.fillElement(usernameField, credentials.user);
                    await this.fillElement(passwordField, credentials.pass);

                    ui.updateIndicator('Logging in...', 'info');
                    const loginBtn = await this.findElement('.eid-large-button', 3000);
                    if (!loginBtn) throw new Error('Could not find the Login button (.eid-large-button).');
                    
                    // Set state for the next page before clicking.
                    await chrome.storage.local.set({ 'paccar_step': '1' });
                    await this.clickElement(loginBtn, 'Login Button');
                    break;

                case '1':
                    // --- STEP 1: Post-Login Dashboard - Close Modal and Search ---
                    ui.updateIndicator('Waiting for dashboard to load...', 'info');
                    // Wait for the serial input field to appear as a sign the page is ready.
                    // This is a fragile selector, we look for any input with an id starting with "mat-input-".
                    const serialInput = await this.findElement('input[id^="mat-input-"]', 15000);
                    if (!serialInput) throw new Error('Could not find the serial input field on the dashboard.');

                    // Optional: Look for and close a pop-up modal.
                    ui.updateIndicator('... closing pop-up modal if present.', 'info');
                    const modalCloseBtn = await this.findElement('#buttonCloseModal', 3000);
                    if (modalCloseBtn) {
                        await this.clickElement(modalCloseBtn, 'Modal Close Button');
                        await this.sleep(1000);
                    } else {
                        console.log('No pop-up modal found.');
                    }
                    
                    ui.updateIndicator('Entering serial...', 'info');
                    await this.fillElement(serialInput, serial);

                    ui.updateIndicator('Searching...', 'info');
                    const searchBtn = await this.findElement('.search-button', 3000);
                    if (!searchBtn) throw new Error('Could not find the Search button (.search-button).');
                    
                    // Set state for the final results page.
                    await chrome.storage.local.set({ 'paccar_step': '2' });
                    await this.clickElement(searchBtn, 'Search Button');
                    break;

                case '2':
                    // --- STEP 2: Search Results Page - Click the Engine Link ---
                    ui.updateIndicator('Selecting Engine link...', 'info');
                    // The aria-label is too specific. We find an 'a' tag whose aria-label CONTAINS '/Engine'.
                    const engineLink = await this.findElement('a[aria-label*="/Engine"]', 10000);
                    if (!engineLink) throw new Error('Could not find the "Engine" link in the search results.');
                    
                    await this.clickElement(engineLink, 'Engine Link');

                    console.log('PACCAR automation completed!');
                    await chrome.storage.local.remove('paccar_step'); // FINAL CLEANUP
                    break;
                    
                default:
                    throw new Error(`Unknown automation step: ${currentStep}`);
            }

        } catch (error) {
            console.error('PACCAR automation error:', error);
            await chrome.storage.local.remove('paccar_step');
            throw error;
        }
    },

    // --- PASTE THE PROVEN, WORKING HELPERS FROM PREVIOUS MODULES ---
    async clickElement(element, elementName = 'Element') {
        element.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
        await this.sleep(500);
        const innerElement = element.shadowRoot?.querySelector('button, a, div, img, span') || element;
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