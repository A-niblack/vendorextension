// Caterpillar automation module (Final Version with Modal Handling)
export default {
    async execute(serial, credentials, ui) {
        console.log('Starting Caterpillar automation module (v8 - Modal Handling)');

        const isStep1Complete = sessionStorage.getItem('caterpillar_step1_complete') === 'true';

        if (!isStep1Complete) {
            // --- PART 1: SERIAL ENTRY ---
            console.log('Starting Part 1: Serial Entry...');
            try {                            
                ui.updateIndicator('Finding serial field...', 'info');
                const serialField = await this.findElement('[data-testid="serial_input_form"]', 3000);
                if (!serialField) throw new Error('Could not find serial input field.');

                ui.updateIndicator('Filling serial...', 'info');
                await this.fillCustomElement(serialField, serial);
		
		ui.updateIndicator('Handling cookies...', 'info');
                const cookieBtn = await this.findElement({ selector: 'button', text: 'I Accept' }, 2000);
                if (cookieBtn) await this.clickElement(cookieBtn, 'Cookie Button');

                ui.updateIndicator('Waiting for validation...', 'info');
                const validationIcon = await this.findElement('cat-icon-success-filled[data-					testid="serial_validation"]', 8000);
                if (!validationIcon) throw new Error('Serial validation icon never appeared.');

                ui.updateIndicator('Finding Add button...', 'info');
                const addBtn = await this.findElement('div[slot="footer"] cat-button[aria-label="Add"]', 5000, 			{ ignoreDisabled: true });
                if (!addBtn) throw new Error('Could not find Add button.');
                
                const isEnabled = await this.waitForElementEnabled(addBtn, 5000);
                if (isEnabled) {
                    await this.clickElement(addBtn, 'Add Button');
                    await this.sleep(3000);
                } else {
                    throw new Error('Timed out waiting for Add button to become enabled.');
                }

                ui.updateIndicator('Clicking Shop Parts...', 'info');
                const shopBtn = await this.findElement('button[data-track-attr-nltext="Shop Parts"]', 5000);
                if (shopBtn) {
                    sessionStorage.setItem('caterpillar_step1_complete', 'true');
                    await this.clickElement(shopBtn, 'Shop Parts Button');
                } else {
                    throw new Error('Could not find "Shop Parts" button.');
                }

            } catch (error) {
                sessionStorage.removeItem('caterpillar_step1_complete');
                throw error;
            }

        } else {
            // --- PART 2: CATEGORY AND MODAL HANDLING ---
            console.log('Starting Part 2: Category & Modal...');
            try {
                ui.updateIndicator('Finding Engine category...', 'info');
                const engineCard = await this.findElement('cat-card[data-testid="CategoryListItem"] 				img[alt="Engine"]', 5000);
                if (!engineCard) throw new Error('Could not find the "Engine" category card.');
                
                await this.clickElement(engineCard, 'Engine Category Card');
                console.log('Clicked Engine category. Waiting for modal...');
                await this.sleep(2500); // Explicit wait for the "Top Selling" modal to appear.

                ui.updateIndicator('Finding "View All Parts" in modal...', 'info');
                // The button is a <cat-button> inside the modal's footer.
                const viewAllBtn = await this.findElement({ selector: 'cat-modal cat-button', text: 'View All 			Parts' }, 5000);

                if (viewAllBtn) {
                    await this.clickElement(viewAllBtn, 'View All Parts Button');
                } else {
                    throw new Error('Could not find "View All Parts" button inside the modal.');
                }

                // FINAL CLEANUP
                console.log('Caterpillar automation completed successfully!');
                sessionStorage.removeItem('caterpillar_step1_complete');
                localStorage.clear();

            } catch (error) {
                sessionStorage.removeItem('caterpillar_step1_complete');
                throw error;
            }
        }
    },
    
    // --- HELPER FUNCTIONS ---

    async clickElement(element, elementName = 'Element') {
        console.log(`Clicking ${elementName}...`);
        element.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
        await this.sleep(500);
        const innerElement = element.shadowRoot?.querySelector('button, a, div, img') || element;
        innerElement.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, composed: true }));
        await this.sleep(50);
        innerElement.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, composed: true }));
        innerElement.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    },

    async waitForElementEnabled(element, timeout = 5000) {
        const endTime = Date.now() + timeout;
        while (Date.now() < endTime) {
            if (!element.hasAttribute('disabled')) return true;
            await this.sleep(100);
        }
        return false;
    },

    /**
     * Finds the first visible and enabled element that matches criteria, searching shadow DOMs.
     */
    async findElement(criteria, timeout = 5000, options = {}) {
        const endTime = Date.now() + timeout;
        const selector = typeof criteria === 'string' ? criteria : criteria.selector;
        const textToFind = typeof criteria === 'object' ? criteria.text : null;
        while (Date.now() < endTime) {
            const allMatches = this.querySelectorAllDeep(selector); // Using the robust version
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

    /**
     * RESTORED: Finds all elements matching a selector, recursively searching shadow DOMs.
     */
    querySelectorAllDeep(selector, rootNode = document) {
        const results = [];
        function search(currentRoot) {
            try {
                results.push(...Array.from(currentRoot.querySelectorAll(selector)));
            } catch (e) {} // Ignore errors in roots that don't support querySelectorAll
            
            const allChildren = currentRoot.querySelectorAll('*');
            for (const child of allChildren) {
                if (child.shadowRoot) {
                    search(child.shadowRoot);
                }
            }
        }
        search(rootNode);
        return results;
    },

    async fillCustomElement(element, value) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await this.sleep(500);
        const internalInput = element.querySelector('input') || element.shadowRoot?.querySelector('input');
        if (internalInput) {
            internalInput.focus();
            internalInput.value = value;
            internalInput.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
            internalInput.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
            internalInput.blur();
        } else {
            throw new Error("Could not find internal input to fill serial.");
        }
    },

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
};