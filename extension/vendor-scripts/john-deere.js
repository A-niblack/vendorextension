// John Deere automation module (Translated from Puppeteer)
export default {
    async execute(serial, credentials, ui) {
        console.log('🔧 Starting John Deere automation module...');
        
        if (!credentials?.user || !credentials?.pass) {
            throw new Error('John Deere requires username and password, but they were not provided from the backend.');
        }

        const storageData = await chrome.storage.local.get('john_deere_step');
        const currentStep = storageData.john_deere_step || '0';
        console.log(`Current automation step: ${currentStep}`);

        try {
            switch (currentStep) {
                case '0':
                    // --- STEP 0: SSO Page - Enter Username ---
                    ui.updateIndicator('👤 Entering username...', 'info');
                    // Puppeteer used a dynamic ID (#input28). We use the stable 'name' attribute instead.
                    const usernameField = await this.findElement('input[name="identifier"]', 10000);
                    if (!usernameField) throw new Error('Could not find the Username field.');
                    await this.fillElement(usernameField, credentials.user);

                    const nextButton = await this.findElement('.button', 3000);
                    if (!nextButton) throw new Error('Could not find the "Next" button after entering username.');
                    
                    await chrome.storage.local.set({ 'john_deere_step': '1' });
                    await this.clickElement(nextButton, 'Next Button');
                    break;

                case '1':
                    // --- STEP 1: SSO Page - Enter Password ---
                    ui.updateIndicator('Entering password...', 'info');
                    // Puppeteer used a dynamic ID (#input54). We use the stable 'name' attribute.
                    const passwordField = await this.findElement('input[name="credentials.passcode"]', 10000);
                    if (!passwordField) throw new Error('Could not find the Password field.');
                    await this.fillElement(passwordField, credentials.pass);

                    const loginButton = await this.findElement('.button', 3000);
                    if (!loginButton) throw new Error('Could not find the "Sign In" button after entering password.');
                    
                    await chrome.storage.local.set({ 'john_deere_step': '2' });
                    await this.clickElement(loginButton, 'Sign In Button');
                    break;

                case '2':
                    // --- STEP 2: Main Application - Search for Serial ---
                    ui.updateIndicator('Entering serial...', 'info');
                    const searchInput = await this.findElement('#searchESN', 15000); // Long wait for app to load
                    if (!searchInput) throw new Error('Could not find the ESN search input (#searchESN) after login.');
                    await this.fillElement(searchInput, serial);
                    
                    ui.updateIndicator('Searching...', 'info');
                    const searchButton = await this.findElement('#Search', 3000);
                    if (!searchButton) throw new Error('Could not find the final Search button (#Search).');
                    await this.clickElement(searchButton, 'Search Button');
                    
                    console.log('🎉 John Deere automation completed!');
                    await chrome.storage.local.remove('john_deere_step'); // FINAL CLEANUP
                    break;
                    
                default:
                    throw new Error(`Unknown automation step: ${currentStep}`);
            }

        } catch (error) {
            console.error('John Deere automation error:', error);
            await chrome.storage.local.remove('john_deere_step');
            throw error;
        }
    },

    // --- PASTE THE PROVEN, WORKING HELPERS FROM PREVIOUS MODULES ---
    async clickElement(element, elementName = 'Element') {
        element.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
        await this.sleep(500);
        const innerElement = element.shadowRoot?.querySelector('button, a, div, img, span, i') || element;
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