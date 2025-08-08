// Cummins automation module (Final Hardened Version with Full Cleanup)
export default {
    async execute(serial, credentials, ui) {
        console.log('Starting Cummins automation module (Hardened)');

        // Run cleanup at the very beginning to remove any data from a previous run.
        // Since this script is a single-page workflow, we can clear everything.
        console.log('Performing initial state cleanup...');
        this.finalCleanup();

        try {           
            ui.updateIndicator('Finding search field...', 'info');
            const searchInput = await this.findElement('input[placeholder*="Search ESN/ATSN/GSN/Part"]', 2000);
            if (!searchInput) throw new Error('ESN search box not found.');
            
            ui.updateIndicator('Filling serial...', 'info');
            await this.fillElement(searchInput, serial);
            await this.sleep(500);

            // Step 3: Find and click the search button
            ui.updateIndicator('Clicking search button...', 'info');
            const searchBtn = await this.findElement('button[name="search"][type="submit"]', 2000);
            if (searchBtn) {
                await this.clickElement(searchBtn, 'Search Button');
                await this.sleep(2500); 
            } else {
                throw new Error('Could not find the search button.');
            }
            ui.updateIndicator('Handling cookies...', 'info');
            const cookieBtn = await this.findElement({ selector: 'button', text: 'Accept' }, 2000);
            if (cookieBtn) {
                await this.clickElement(cookieBtn, 'Cookie Accept Button');
                await this.sleep(1500);
            } else {
                console.log('Cookie banner not found.');
            }
            // Step 4: Click "Parts Catalog - System View"
            ui.updateIndicator('Expanding Parts Catalog...', 'info');
            const systemView = await this.findElement({ selector: 'div.treenode-root', text: 'Parts Catalog - 			System View' }, 5000);
            
            if (systemView) {
                await this.clickElement(systemView, 'Parts Catalog - System View');
            } else {
                throw new Error('Could not find "Parts Catalog - System View".');
            }
            
            console.log('Cummins automation completed! Handing off to user.');
            this.finalCleanup(); // Perform final cleanup on success.
            
        } catch (error) {
            console.error('Cummins automation error:', error);
            this.finalCleanup(); // GUARANTEE cleanup happens even on failure.
            // On failure, navigate to a simple search results page as a fallback.
            window.location.href = `https://parts.cummins.com/search?query=${serial}`;
            throw error;
        }
    },

    // --- HELPER FUNCTIONS (Copied from the proven Caterpillar script) ---

    /**
     * Performs a comprehensive cleanup of all site data.
     */
    finalCleanup() {
        console.log('Performing comprehensive cleanup of all site data...');
        localStorage.clear();
        sessionStorage.clear();
        this.clearSiteCookies();
        console.log('Cleanup complete.');
    },

    /**
     * Clears all non-HttpOnly cookies for the current domain.
     */
    clearSiteCookies() {
        const cookies = document.cookie.split(";");
        for (let i = 0; i < cookies.length; i++) {
            const cookie = cookies[i];
            const eqPos = cookie.indexOf("=");
            const name = eqPos > -1 ? cookie.substr(0, eqPos) : cookie;
            document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/";
        }
    },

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