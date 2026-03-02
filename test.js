const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();
  
  // Try port 3000 first, then 3001
  let url = 'http://localhost:3000';
  try {
    await page.goto(url, { timeout: 5000 });
  } catch (e) {
    url = 'http://localhost:3001';
    await page.goto(url, { timeout: 5000 });
  }  
  // utility to query data-test-id
  const hasSelector = async (sel) => !!(await page.$(sel));

  console.log('Checking required elements...');
  const required = ['editor-container', 'editor-input', 'event-dashboard', 'event-log-list'];
  for (const id of required) {
    const exists = await hasSelector(`[data-test-id="${id}"]`);
    console.log(id, exists ? 'found' : 'MISSING');
  }

  // focus editor and press 'a'
  await page.click('[data-test-id="editor-input"]');
  await page.press('[data-test-id="editor-input"]', 'a');
  // wait a bit for event log
  await page.waitForTimeout(100);
  const logs = await page.$$eval('[data-test-id="event-log-entry"]', els => els.map(e => e.textContent));
  console.log('Logs after pressing a:', logs.slice(-3));

  // save shortcut
  await page.keyboard.down('Control');
  await page.press('[data-test-id="editor-input"]', 's');
  await page.keyboard.up('Control');
  await page.waitForTimeout(100);
  const logs2 = await page.$$eval('[data-test-id="event-log-entry"]', els => els.map(e => e.textContent));
  console.log('Last log entry after Ctrl+S:', logs2[logs2.length - 1]);

  // indent/outdent test
  await page.evaluate(() => {
    const ta = document.querySelector('[data-test-id="editor-input"]');
    ta.value = 'hello world';
    const event = new Event('input', { bubbles: true });
    ta.dispatchEvent(event);
    ta.setSelectionRange(0,0);
  });
  await page.press('[data-test-id="editor-input"]', 'Tab');
  await page.waitForTimeout(50);
  const content1 = await page.$eval('[data-test-id="editor-input"]', el => el.value);
  console.log('Content after Tab:', JSON.stringify(content1));
  await page.keyboard.down('Shift');
  await page.press('[data-test-id="editor-input"]', 'Tab');
  await page.keyboard.up('Shift');
  await page.waitForTimeout(50);
  const content2 = await page.$eval('[data-test-id="editor-input"]', el => el.value);
  console.log('Content after Shift+Tab:', JSON.stringify(content2));

  // undo/redo history test via window APIs
  const state1 = await page.evaluate(() => window.getEditorState());
  console.log('State before typing:', state1);
  await page.type('[data-test-id="editor-input"]', 'foo');
  await page.waitForTimeout(50);
  const state2 = await page.evaluate(() => window.getEditorState());
  console.log('State after typing foo:', state2);
  await page.keyboard.down('Control');
  await page.press('[data-test-id="editor-input"]', 'z');
  await page.keyboard.up('Control');
  await page.waitForTimeout(50);
  const state3 = await page.evaluate(() => window.getEditorState());
  console.log('State after undo:', state3);
  await page.keyboard.down('Control');
  await page.keyboard.down('Shift');
  await page.press('[data-test-id="editor-input"]', 'z');
  await page.keyboard.up('Shift');
  await page.keyboard.up('Control');
  await page.waitForTimeout(50);
  const state4 = await page.evaluate(() => window.getEditorState());
  console.log('State after redo:', state4);

  // highlight debounce test
  const beforeHighlight = await page.evaluate(() => window.getHighlightCallCount());
  console.log('Highlight count before rapid typing:', beforeHighlight);
  for (let i = 0; i < 10; i++) {
    await page.press('[data-test-id="editor-input"]', 'a');
  }
  await page.waitForTimeout(300);
  const afterHighlight = await page.evaluate(() => window.getHighlightCallCount());
  console.log('Highlight count after rapid typing:', afterHighlight);

  await browser.close();
})();