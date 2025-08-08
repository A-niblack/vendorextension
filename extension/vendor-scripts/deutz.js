// deutz.js - Content Script for Deutz Automation
// Compatible with automation-core.js ES module import
// Runs on https://se.deutzusa.com/deutz/

const deutzModule = {
  async execute(serial = '21012806', credentials, ui) {
    console.log('🔧 Starting Deutz automation module...');

    try {
      // Wait for DOM to be fully loaded
      await new Promise(resolve => {
        if (document.readyState === 'complete' || document.readyState === 'interactive') {
          resolve();
        } else {
          document.addEventListener('DOMContentLoaded', resolve);
        }
      });

      ui.updateIndicator('Entering serial...', 'info');
      const serialInput = await deutzModule.findElement('app-container > div:nth-of-type(2) input', 10000);
      if (!serialInput) throw new Error('Could not find the serial input field.');
      await deutzModule.fillElement(serialInput, serial);

      ui.updateIndicator('Searching...', 'info');
      const searchButton = await deutzModule.findElement('div.search-btn-wrapper > button', 5000);
      if (!searchButton) throw new Error('Could not find the search button.');
      await deutzModule.clickElement(searchButton, 'Search Button');

      ui.updateIndicator('Waiting for results modal...', 'info');
      await deutzModule.findElement('engine-modal', 15000);

      ui.updateIndicator('Clicking "Manuals" link...', 'info');
      const manualsLink = await deutzModule.findElement('app-container > div:nth-of-type(2) a', 15000);
      if (!manualsLink) throw new Error('Could not find the "Manuals" link after searching.');
      await deutzModule.clickElementAndWait(manualsLink, 'Manuals Link', 'se-section a');

      ui.updateIndicator('Selecting manual...', 'info');
      const manualLink = await deutzModule.findElement('se-section a', 15000);
      if (!manualLink) throw new Error('Could not find the manual link.');
      await deutzModule.clickElementAndWait(manualLink, 'Manual Link', 'a.m_drill-menu-item');

      // --- NEW STATE-BASED LOGIC ---
      ui.updateIndicator('Interacting with dynamic menu...', 'info');

      // 1. Find the initial drill-down link and store its text.
      const getFirstMenuItem = () => deutzModule.findElement('a.m_drill-menu-item');
      let menuItem = await getFirstMenuItem();
      if (!menuItem) throw new Error('Could not find the initial drill-down menu item.');
      let labelSpan = menuItem.querySelector('span.label');
      if (!labelSpan) throw new Error('Could not find label within menu item.');
      const initialText = labelSpan.textContent.trim();
      console.log(`Initial menu text found: "${initialText}"`);

      // 2. Perform the first click (standard navigation click).
      ui.updateIndicator(`Clicking on "${initialText}"...`, 'info');
      await deutzModule.clickElement(menuItem, `Menu Item: ${initialText}`);

      // 3. Wait for the element's text to change.
      ui.updateIndicator('Waiting for menu to update...', 'info');
      const startTime = Date.now();
      let newText = initialText;
      while (newText === initialText && Date.now() - startTime < 10000) {
        await deutzModule.sleep(250);
        const currentItem = await getFirstMenuItem();
        if (currentItem) {
          const currentSpan = currentItem.querySelector('span.label');
          if (currentSpan) {
            newText = currentSpan.textContent.trim();
          }
        }
      }

      if (newText === initialText) throw new Error('Timeout: Menu text did not change after the first click.');
      console.log(`Menu text updated to: "${newText}"`);

      // 4. Perform the final, non-bubbling click on the updated element's span.
      ui.updateIndicator(`Performing final click on "${newText}"...`, 'info');
      // Re-find the span to ensure we have the correct reference.
      const finalSpan = (await getFirstMenuItem()).querySelector('span.label');
      if (!finalSpan || finalSpan.textContent.trim() !== newText) throw new Error('Could not find final span element to click.');
      await deutzModule.clickToExpand(finalSpan, `Final Menu Item: ${newText}`);
      // --- END OF STATE-BASED LOGIC ---

      console.log('Deutz automation completed!');
      ui.updateIndicator('Automation complete, control returned to user.', 'success');
    } catch (error) {
      console.error('Deutz automation error:', error);
      ui.updateIndicator(`Error: ${error.message}`, 'error');
      throw error;
    } finally {
      await deutzModule.sleep(1000); // Ensure final actions settle
    }
  },

  async clickToExpand(element, elementName = 'Element') {
    try {
      element.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
      await deutzModule.sleep(500);
      element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, composed: true }));
      await deutzModule.sleep(50);
      element.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, composed: true }));
      element.dispatchEvent(new MouseEvent('click', { bubbles: false, composed: true }));
      console.log(`Dispatched non-bubbling click on ${elementName}.`);
    } catch (e) {
      console.error(`Error in clickToExpand for ${elementName}:`, e);
      throw e;
    }
  },

  async clickElement(element, elementName = 'Element') {
    try {
      element.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
      await deutzModule.sleep(500);
      element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, composed: true }));
      await deutzModule.sleep(50);
      element.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, composed: true }));
      element.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
      console.log(`Clicked ${elementName}`);
    } catch (e) {
      console.error(`Error clicking ${elementName}:`, e);
      throw e;
    }
  },

  async clickElementAndWait(element, elementName = 'Element', nextElementSelector = null, timeout = 15000) {
    await deutzModule.clickElement(element, elementName);
    if (nextElementSelector) {
        await deutzModule.findElement(nextElementSelector, timeout);
    }
  },

  async findElement(criteria, timeout = 5000, options = {}) {
    const endTime = Date.now() + timeout;
    const selector = typeof criteria === 'string' ? criteria : criteria.selector;
    const textToFind = typeof criteria === 'object' ? criteria.text : null;
    while (Date.now() < endTime) {
      const allMatches = deutzModule.querySelectorAllDeep(selector);
      for (const element of allMatches) {
        const isVisible = element.offsetWidth > 0 || element.offsetHeight > 0 || element.getClientRects().length > 0;
        const isDisabled = element.hasAttribute('disabled');
        const textMatch = !textToFind || element.textContent.trim().includes(textToFind);
        if (isVisible && (options.ignoreDisabled || !isDisabled) && textMatch) {
          return element;
        }
      }
      await deutzModule.sleep(100);
    }
    return null;
  },

  querySelectorAllDeep(selector, rootNode = document) {
    const results = [];
    function search(currentRoot) {
      try {
        results.push(...Array.from(currentRoot.querySelectorAll(selector)));
      } catch (e) { console.error('Error in querySelectorAllDeep:', e); }
      const allChildren = currentRoot.querySelectorAll('*');
      for (const child of allChildren) {
        if (child.shadowRoot) search(child.shadowRoot);
      }
    }
    search(rootNode);
    return results;
  },

  async fillElement(element, value) {
    try {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      await deutzModule.sleep(300);
      element.focus();
      element.value = value;
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
      await deutzModule.sleep(300);
      element.blur();
      console.log(`Filled element with value: ${value}`);
    } catch (e) {
      console.error('Error filling element:', e);
      throw e;
    }
  },

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
};

export default deutzModule;