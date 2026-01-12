
 import { test, expect } from '@playwright/test';
 import { ensureAuth } from '../helpers/auth.js';
 import dotenv from 'dotenv';
 import fs from 'fs'; // ESM-compatible. Or: import { writeFile } from 'fs/promises';
//  import { openAccountingAndViewTransactions ,} from '../helpers/accounting.js';

 dotenv.config();

// Map hosts and version numbers per environment
const envConfig = {
  sit1: {
    host: 'https://sit1.royalx.rccl.com',
    versions: { selling: '7.0.307', accounting: '7.0.307' },
  },
  sit2: {
    host: 'https://sit2.royalx.rccl.com',
    versions: { selling: '7.0.307', accounting: '7.0.307' }, // adjust if different
  },
  staging2: {
    host: 'https://staging2.royalx.rccl.com',
    versions: { selling: '7.0.307', accounting: '7.0.307' }, // selling might be 7.0.303 in some builds  
  },
};

// Build URLs for Selling App & Accounting for a given env
function getSellingUrl(env) {
  const cfg = envConfig[env] || envConfig.staging2;
  return `${cfg.host}/iTravel/shopping/static/${cfg.versions.selling}/en_US/A5/pages/peacoc-index.html#/`;
}

function getAccountingUrl(env) {
  const cfg = envConfig[env] || envConfig.staging2;
  return `${cfg.host}/iTravel/production/static/${cfg.versions.accounting}/en_US/base/pages/index.html`;
}

// helpers/accounting.js is already implemented


// Booking IDs per env (use your known IDs)
const bookingIdsByEnv = {
  sit1: [' K952A2','K3222E','J8222E','G22276','AA5S22','BHA2A2'], // A2AE25
  sit2: [' 10030288'],
  staging2: ['10000461','10008790',], 
};

 const env = (process.env.TEST_ENV || 'sit2').toLowerCase();
const globaltimeout = Number(process.env.GLOBAL_TIMEOUT || 3000);



// test.setTimeout(20000); // 2 minutes
test(' Retrieve Booking → Amend Hotel (Cash) → Cancel amended → Accounting → GL validation', async ({ page }) => {

     // 1) Ensure you are logged in
      await ensureAuth(page, env);
    
      // 2) Go to dashboard for SIT1 (others may be handled inside ensureAuth)
      if (env === 'sit1') {
        const dashboard = process.env.SIT1_DASHBOARD_URL;
        await page.goto(dashboard);
        await page.waitForResponse(response =>
          response.url().includes('suppliermanifestUrl') && 
          response.ok()
          
        );
      }

        // 3) Open Selling App (new tab)
  const sellingAppTile = page.locator('div.widget-item_name:has-text("Selling App")');
  await expect(sellingAppTile).toBeVisible();

  const [sellingAppPage] = await Promise.all([
    page.context().waitForEvent('page'),
    sellingAppTile.click(),
  ]);

  console.log('Selling App URL:', sellingAppPage.url());

   // 4) Click "Retrieve Bookings" tab if present
   const retrieveTab = sellingAppPage.getByRole('tab', { name: /Retrieve\s*Bookings/i });
   const tabCount = await retrieveTab.count();
   console.log('Retrieve Bookings tab count =', tabCount);
 
   if (tabCount > 0) {
     await retrieveTab.first().click();
     console.log('✓ Clicked on Retrieve Bookings tab');
    //  await page.waitForTimeout(globaltimeout);
   } else {
     console.log('Retrieve Bookings tab not found by role. Check UI / privileges.');
   }
  //  await page.waitForTimeout(globaltimeout);
   // 5) Pick booking ID for this environment
   const envBookings = bookingIdsByEnv[env] || [];
   if (envBookings.length === 0) {
     throw new Error(`No booking IDs configured for env: ${env}`);
   }
   const bookingId = envBookings[0];
   console.log(`Using booking ID: ${bookingId} for env: ${env}`);
 
   // 6) Fill booking reference
   const bookingIdInput = sellingAppPage.locator(
     'input[placeholder="Booking Ref No/CartID"]'
   );
   await expect(bookingIdInput).toBeVisible({ timeout: 150000 });
   await bookingIdInput.fill(bookingId);
  //  await page.waitForTimeout(globaltimeout);
   console.log('✓ Booking ID entered');
 
   // 7) Click Search + wait for bookingConfirmationPageV1.html in Network (SPA)
   const searchButton = sellingAppPage.getByRole('button', { name: 'Search' });
 
   await Promise.all([
     sellingAppPage.waitForResponse((response) =>
       response.url().includes('bookingConfirmationPageV1.html') &&
       response.ok()
     ),
     searchButton.click(),
   ]);

// 8) Click on "Add Item" button (use sellingAppPage, not page)
await sellingAppPage.locator('span[sp-label="label.bookingConfirmation.button.addItem"]').click();

// Wait for the Hotel option to appear
await sellingAppPage
  .locator('span.width_100_imp.mar_0.no-border.ng-binding')
  .filter({ hasText: 'Hotel' })
  .first()
  .waitFor({ state: 'visible', timeout: 60000 });

// await sellingAppPage.waitForTimeout(globaltimeout);

// Click on "Hotel"
await sellingAppPage
  .locator('span.width_100_imp.mar_0.no-border.ng-binding', { hasText: 'Hotel' })
  .first()
  .click();



// --- Choose location by environment (with optional override) ---
const locationsByEnv = {
  sit1: 'New York',
  sit2: 'Miami',     // TODO: adjust if you need a different location for SIT2
  staging2: 'Miami',
};

// Allow override from CI or local env without changing code
const targetLocation =
  (process.env.TEST_LOCATION?.trim()) ||
  locationsByEnv[env];

if (!targetLocation) {
  throw new Error(`No location configured for env "${env}". Set TEST_LOCATION or update locationsByEnv.`);
}

// Fill location (use sellingAppPage, not page)
const locationInput = sellingAppPage.locator('#htl_location');
await expect(locationInput).toBeVisible({ timeout: 10000 });
await locationInput.fill(targetLocation);


// Try to read the popup ID the input owns (typeahead pattern)
const popupId = await locationInput.getAttribute('aria-owns');
let listbox;

if (popupId) {
  listbox = sellingAppPage.locator(`#${popupId}`);
  // Some UIs still set aria-hidden="true" before rendering; wait for visible state:
  await listbox.waitFor({ state: 'visible', timeout: 30_000 });
} else {
  // Fallback to the visible listbox selector
  listbox = sellingAppPage.locator('ul[role="listbox"][aria-hidden="false"]').first();
  await expect(listbox).toBeVisible({ timeout: 30_000 });
}

// Click matching suggestion or the first item
const matchingSuggestion = listbox
  .locator('li', { hasText: new RegExp(targetLocation, 'i') })
  .first();

if (await matchingSuggestion.count()) {
  await matchingSuggestion.click();
} else {
  await listbox.locator('li').first().click();
}
console.log(`✓ Selected Location: ${targetLocation}`);


// Wait for Search button to be enabled, then click
const searchBtn = sellingAppPage.locator('button[sp-label="label.hotel.Search"]');
await expect(searchBtn).toBeEnabled({ timeout: 15000 });
await searchBtn.click();
console.log('✓ Hotel search initiated');

// Wait for the first Book button and click it
const bookButton = sellingAppPage.locator('button.btn.btn-default.btn-orange.right.mar_b_10.ng-scope').first();
await expect(bookButton).toBeVisible({ timeout: 20000 });
await bookButton.click();
console.log('✓ Clicked Book button');

// Capture amended item details (run on the Selling App page context)
const amendedItem = await sellingAppPage.evaluate(() => {
  const name = document.querySelector('span.tiltletext_01.dblack.fz14.dot-view.width_100.left.ng-binding')?.innerText;
  const code = document.querySelector('div.gray.fz14.ng-binding')?.innerText;
  return {
    name: name || 'Unknown',
    code: code || 'Unknown',
    type: 'Hotel',
  };
});
console.log('Captured Amended Item:', amendedItem);

// Save to JSON file (ESM-safe). Prefer async I/O inside tests.
await fs.promises.writeFile('amendedItems.json', JSON.stringify(amendedItem), 'utf8');


console.log('✓ Saved amended item to JSON');

// Click CONTINUE on select passenger
const continueButton = sellingAppPage.locator('button[ng-click="submitPassForAddItem()"]');
await expect(continueButton).toBeVisible({ timeout: 19000 });
await continueButton.click();
console.log('✓ Clicked CONTINUE button for Add Item');

// Click "Save and Continue" in passenger info
const saveAndContinueBtn = sellingAppPage.locator('button.btn.btn-orange.ga-nbcpi__saveandcontinue-btn');
await expect(saveAndContinueBtn).toBeVisible({ timeout: 19000 });
await expect(saveAndContinueBtn).toBeEnabled({ timeout: 19000 });
await saveAndContinueBtn.click();
console.log('✓ Clicked Save and Continue');

// 9) Handle inconsistency or proceed to booking (Selling App page)
// await sellingAppPage.waitForTimeout(globaltimeout);

const proceedToBookingBtn = sellingAppPage.locator(
  'button[sp-label="label.additemrevisionsummary.ProceedToBooking"]'
);
const proceedInconsistencyBtn = sellingAppPage.locator(
  'button[sp-label="label.bookingConfirmation.SkipInconsistencyPopup"]'
);

// Try Proceed to Booking first (short timeout); if not, handle inconsistency popup
try {
  await proceedToBookingBtn.waitFor({ state: 'visible', timeout: 6000 });
  console.log('Proceed to Booking button is visible');
  await expect(proceedToBookingBtn).toBeEnabled();
  await proceedToBookingBtn.click();
  console.log('Clicked Proceed to Booking');
} catch {
  // Proceed button not visible quickly; try inconsistency path
  try {
    await proceedInconsistencyBtn.waitFor({ state: 'visible', timeout: 30000 });
    console.log('Inconsistency Popup detected');
    await expect(proceedInconsistencyBtn).toBeEnabled();
    await proceedInconsistencyBtn.click();
    console.log('Clicked proceed with inconsistencies');

    await expect(proceedToBookingBtn).toBeVisible({ timeout: 60000 });
    await proceedToBookingBtn.click();
    console.log('Clicked Proceed to Booking after inconsistencies');
  } catch {
    throw new Error('Neither Proceed to Booking nor Inconsistency button was found.');
  }
}

await sellingAppPage.waitForTimeout(2000);

// 10) Payment page handling (Cash)
const paymentHeader = sellingAppPage.locator('h5[sp-label="label.Form.of.Payment"]');
let paymentFlowDone = false;

try {
  await paymentHeader.waitFor({ state: 'visible', timeout: 6000 });
  console.log('✓ Payment page detected');

  // await sellingAppPage.waitForTimeout(globaltimeout);



  // Select "Cash" option
  // Prefer role-based selector; fallback to text-based if needed
  const cashOption =
    sellingAppPage.getByRole('link', { name: /^Cash$/ }).first();
  // Fallback: const cashOption = sellingAppPage.locator('a:has-text("Cash")').first();

  await expect(cashOption).toBeVisible({ timeout: 15000 });
  await cashOption.click();
  console.log('✓ Selected Cash payment method');

  // Click Add button in popup
  const addButton = sellingAppPage.locator('button[ng-click="handleAddFromPopup()"]');
  await expect(addButton).toBeVisible({ timeout: 15000 });
  await addButton.click();
  console.log('✓ Clicked Add button in popup');

  // Click Add inside payment popup (CA = Cash)
  const addPaymentBtn = sellingAppPage.locator('button[ng-click="addOrUpdatePayment(\'CA\')"]');
  await addPaymentBtn.waitFor({ state: 'visible', timeout: 15000 });
  await addPaymentBtn.click();
  console.log('✓ Clicked Add button inside payment popup');

  // Optionally remove a Payment Card entry if present (stabilized selector)
  const removePaymentLink = sellingAppPage.locator(
    'div:has(span:has-text("Payment Card")) a.clse.ng-scope[title="Remove Payment"]'
  ).first();
  if (await removePaymentLink.isVisible()) {
    await removePaymentLink.click();
    console.log('✓ Removed first Payment Card entry');
  }

  // Proceed to Booking (after payment)
  const proceedBookingBtn = sellingAppPage.locator('button.ga-nbcpyi__proceedbooking-btn');
  await expect(proceedBookingBtn).toBeVisible({ timeout: 15000 });
  await expect(proceedBookingBtn).toBeEnabled({ timeout: 15000 });
  await proceedBookingBtn.click();
  console.log('✓ Clicked Proceed to Booking after payment');

  // Confirm overpayment popup if shown
  const confirmPopupBtn = sellingAppPage.locator('button[ng-click="confirmOverPayment()"]');
  try {
    await confirmPopupBtn.waitFor({ state: 'visible', timeout: 10000 });
    await confirmPopupBtn.click();
    console.log('✓ Clicked Confirm button in popup');
  } catch {
    // no popup; continue
  }

  paymentFlowDone = true;
} catch {
  console.log('⚠ Payment page not detected, skipping payment flow');
}


// 11) Confirm & Exit
const confirmExitBtn = sellingAppPage.locator(
  'span[sp-label="label.bookingConfirmation.lastbuttons.confirmExit"]'
);
await confirmExitBtn.waitFor({ state: 'visible', timeout: 160000 });
await confirmExitBtn.click();
console.log('✓ Clicked Confirm & Exit');

await sellingAppPage.waitForTimeout(2000);

// ... after your Confirm & Exit block:
await sellingAppPage.waitForLoadState('networkidle');


// === AFTER Confirm & Exit ===
// ADD THIS RIGHT AFTER:
const retrieveId = ((bookingIdsByEnv[env] && bookingIdsByEnv[env][0]) || process.env.DEFAULT_BOOKING_ID || '10008275').trim();
console.log(`[Config] Using booking id for this run: ${retrieveId}`);

// Navigate to Accounting and open transactions for the booking
await test.step('Accounting: open transactions (post-amendment)', async () => {
  const accountingUrl = getAccountingUrl(env);
  const accPage = await sellingAppPage.context().newPage();
  await accPage.goto(accountingUrl, { waitUntil: 'domcontentloaded' });
  console.log('✓Navigated to Finance & Accounting Module');
  await accPage.waitForLoadState('networkidle');

  // Navigate: Finance → Customer Enquiries → Customer Transaction List
  const financeRoot = accPage
    .locator('li[ng-mouseover="onHover($event)"]')
    .filter({ has: accPage.locator('span.financial') })
    .first();
  await expect(financeRoot).toBeVisible({ timeout: 10_000 });
  await financeRoot.hover();

  const financeSub = financeRoot.locator('ul.sub');
  await expect(financeSub).toBeVisible({ timeout: 10_000 });
  await financeSub.locator('h1.h1_financial').first().click();

  const customerEnquiries = financeSub.locator('a.financeandaccounts\\.customerEnquiries').first();
  await expect(customerEnquiries).toBeVisible({ timeout: 16_000 });
  await customerEnquiries.click();
  console.log('✓ Select Customer Enquiries');

  const enquiriesLevel2 = customerEnquiries.locator(
    'xpath=following-sibling::ul[contains(@class,"sublvl1")]'
  );
  await enquiriesLevel2.waitFor({ state: 'visible', timeout: 16_000 });

  const transactionList = enquiriesLevel2
    .locator('a.financeandaccounts\\.customerEnquiries\\.CustomerTransactionListEnquiry')
    .first();
  await expect(transactionList).toBeVisible({ timeout: 16_000 });
  await transactionList.click();
  console.log('✓ View Customer Transaction List');

  await accPage.waitForLoadState('networkidle');

  // Enter booking id and view transactions
  const bookingNumberInput = accPage.locator('#bookingNumber');
  await expect(bookingNumberInput).toBeVisible({ timeout: 15_000 });
  await bookingNumberInput.fill(retrieveId);
  console.log('✓ Entered booking ID');

  const viewTransactionsBtn = accPage.locator('input#btnView');
  await expect(viewTransactionsBtn).toBeVisible({ timeout: 15_000 });
  await viewTransactionsBtn.click();
  console.log('✓ View Transactions');

  // Wait for transactions table/grid to render
  const grid = accPage.locator('.ui-grid-viewport, .ui-grid, table');
  await expect(grid.first()).toBeVisible({ timeout: 30_000 });

// await accPage.waitForTimeout(6000);
  // Find the row with:
  // <div class="ui-grid-cell-contents">Invoice</div>
  // <div class="ui-grid-cell-contents">OPEN</div>
//   const invoiceOpenRow = accPage.locator('.ui-grid-row, [role="row"]').filter({
//     has: accPage.locator('div.ui-grid-cell-contents', { hasText: 'Invoice' }),
//   }).filter({
//     has: accPage.locator('div.ui-grid-cell-contents', { hasText: 'OPEN' }),
//   }).first();

//   await expect(invoiceOpenRow).toBeVisible({ timeout: 30_000 });

//   // Click the "View Transaction Details" icon inside that row
//   const viewIcon = invoiceOpenRow.locator(
//     'span.m_view.ng-scope[ng-click*="getTransactionDetails"]'
//   ).first();
//   await expect(viewIcon).toBeVisible({ timeout: 20_000 });
//   await viewIcon.click();
//  console.log('✓ View Transaction Details ');


// Scope to the correct tab/panel to avoid matching multiple grids/pagers
const trxPanel = accPage.getByRole('tabpanel', { name: /Customer Transaction List/i });
await expect(trxPanel).toBeVisible({ timeout: 10_000 });

// Target row: must contain both "Invoice" and "OPEN" cells (within this panel only)
const invoiceOpenRow = trxPanel
  .locator('.ui-grid-row, [role="row"]')
  .filter({ has: trxPanel.locator('div.ui-grid-cell-contents', { hasText: 'Invoice' }) })
  .filter({ has: trxPanel.locator('div.ui-grid-cell-contents', { hasText: 'OPEN' }) });

// Viewports **inside** this panel (UI-Grid renders multiple: main + pinned/etc.)
const viewports = trxPanel.locator('.ui-grid-viewport');

// Helper: scroll all panel viewports until target appears
async function tryScrollSearch() {
  await expect(viewports.first()).toBeVisible({ timeout: 10_000 });

  // Start from top
  await viewports.evaluateAll(els => els.forEach(el => (el.scrollTop = 0)));

  // Initial check
  if (await invoiceOpenRow.count() > 0) return true;

  // Incremental scrolling
  for (let i = 0; i < 30; i++) {
    await viewports.evaluateAll(els =>
      els.forEach(el => (el.scrollTop = Math.min(el.scrollTop + 800, el.scrollHeight)))
    );
    await accPage.waitForTimeout(150);
    if (await invoiceOpenRow.count() > 0) return true;
  }
  return (await invoiceOpenRow.count()) > 0;
}

// 1) Search current page via scroll
if (!(await tryScrollSearch())) {
  // 2) Results per page: pick **visible** pager inside this panel and set to 100
  const pagerSelect = trxPanel.locator(
    '.ui-grid-pager-panel:not(.ng-hide) .ui-grid-pager-row-count-picker select'
  ).first();

  await pagerSelect.scrollIntoViewIfNeeded();
  await expect(pagerSelect).toBeVisible({ timeout: 10_000 });

  // You can use label or value; label '100' is typically fine in UI-Grid
  try {
    await pagerSelect.selectOption({ label: '100' });
  } catch {
    await pagerSelect.selectOption('number:100');
  }
  await accPage.waitForTimeout(300);

  // Try again after increasing page size
  if (!(await tryScrollSearch())) {
    // 3) Paginate next within this panel until found
    const nextBtn = trxPanel.locator('.ui-grid-pager-next');
    for (let i = 0; i < 50; i++) {
      // Stop if "Next" is missing or disabled
      if ((await nextBtn.count()) === 0 || (await nextBtn.getAttribute('disabled')) !== null) break;

      await nextBtn.click();
      await accPage.waitForTimeout(350);
      if (await tryScrollSearch()) break;
    }
  }
}

// 4) Interact with the row once found
// await expect(invoiceOpenRow.first()).toBeVisible({ timeout: 30_000 });
  const invoiceOpen = accPage.locator('.ui-grid-row, [role="row"]').filter({
    has: accPage.locator('div.ui-grid-cell-contents', { hasText: 'Invoice' }),
  }).filter({
    has: accPage.locator('div.ui-grid-cell-contents', { hasText: 'OPEN' }),
  }).first();

  await expect(invoiceOpen).toBeVisible({ timeout: 30_000 });
const viewIcon = invoiceOpen
  .first()
  .locator('span.m_view[ng-click*="getTransactionDetails"]')
  .first();

await expect(viewIcon).toBeVisible({ timeout: 20_000 });
await viewIcon.click();
console.log('✓ View Transaction Details');

//  await accPage.waitForTimeout(15000);
 

  // Screenshot (attach + persist)
  const amendShot = await accPage.screenshot({ fullPage: true });
  await test.info().attach('GL-Amendment-Invoice-OPEN.png', {
    body: amendShot,
    contentType: 'image/png',
  });
  await fs.promises.writeFile('GL-Amendment-Invoice-OPEN.png', amendShot);

  console.log('✓ Viewed GL for Invoice (OPEN) and captured screenshot');

    
// Already clicked the "View Transaction Details" icon above
console.log('✓ View Transaction Details');

// Optional: brief wait if the details panel animates into view
await accPage.waitForTimeout(500);

/* ---------------------------------------------
   GL Dissection and Audit Details (inline capture)
   --------------------------------------------- */

// 1) Assert GL section labels are visible
await expect(
  accPage.locator('span[sp-label="lbl.customerTransactionDetailEnquiryWidgetModel.gl.heading"]')
).toBeVisible({ timeout: 20_000 });

await expect(
  accPage.locator('span[sp-label="lbl.customerTransactionDetailEnquiryWidgetModel.glAccount"]')
).toBeVisible();

await expect(
  accPage.locator('span[sp-label="lbl.customerTransactionDetailEnquiryWidgetModel.glAmt"]')
).toBeVisible();

// 2) Collect GL rows: Account Name + Amount
// Based on your DOM: each row is a dl.two_dl under glAccountList where glAcc.glAccId1 != null
const glRows = accPage.locator(
  'div[ng-repeat="glAcc in glAccountList"] div[ng-if="glAcc.glAccId1 != null"] dl.two_dl'
);
await expect(glRows.first()).toBeVisible({ timeout: 20_000 });

const glLines = [];
for (let i = 0; i < await glRows.count(); i++) {
  const row = glRows.nth(i);

  // Left column: GL Account ID/Name (e.g., "DR - 9404 / J,Rony" or "CR - 2801 / Internal Accrual Account")
  const name = (await row.locator('dt.auto_height.wid_70 input.text-small').inputValue()).trim();

  // Right column: GL Amount (e.g., "26,625.34")
  const amountText = (await row.locator('dt.auto_height.wid_30 input.text-small').inputValue()).trim();
  const amount = parseFloat(amountText.replace(/,/g, '')); // normalize "26,625.34" -> 26625.34

  // Infer DR/CR from the prefix in the name
  const upper = name.toUpperCase();
  const drcr = upper.startsWith('DR') ? 'DR' : upper.startsWith('CR') ? 'CR' : 'UNK';

  glLines.push({ accountName: name, drcr, amountText, amount });
}

if (!glLines.length) {
  throw new Error('No GL lines found in Transaction Details (glAccountList).');
}
const invalid = glLines.find(l => Number.isNaN(l.amount));
if (invalid) {
  throw new Error(`Failed to parse GL amount: ${invalid.amountText} for ${invalid.accountName}`);
}

// 3) Totals & (optional) balance assertion
const totalDR = glLines.filter(l => l.drcr === 'DR').reduce((s, l) => s + l.amount, 0);
const totalCR = glLines.filter(l => l.drcr === 'CR').reduce((s, l) => s + l.amount, 0);

// Assert double-entry balance (enable if required in your flow)
expect(Math.round(totalDR * 100), `DR total (${totalDR}) must equal CR total (${totalCR})`)
  .toBe(Math.round(totalCR * 100));

// 4) Audit fields (exact inputs by name per your snippet)
const journalDate   = await accPage.locator('input[name="widgetmodel_transactionVO_txnDateFormat"]').inputValue();
const datePosted    = await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_datePosted"]').inputValue();
const timePosted    = await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_timePosted"]').inputValue();
const postedBy      = await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_postedBy"]').inputValue();
const postedLocIp   = await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_postedLocation"]').inputValue();
const txnPeriodYear = await accPage.locator('input[name="widgetmodel_transactionVO_txnPeriod"]').inputValue();

// Minimal audit assertions (tighten if needed)
expect(journalDate, 'Journal Date should be present').not.toEqual('');
expect(postedBy, 'Posted By should be present').not.toEqual('');

// 5) Print to console
const tag = 'Invoice-OPEN'; // change to 'Invoice-CANCELLED' when capturing that case
console.log(`\n===== GL Dissection and Audit Details (${tag}) =====`);
console.table(glLines.map(l => ({ DRCR: l.drcr, Account: l.accountName, Amount: l.amountText })));
console.log(`Totals → DR: ${totalDR.toFixed(2)} | CR: ${totalCR.toFixed(2)}`);
console.log('Audit:', {
  journalDate, datePosted, timePosted, postedBy, postedLocationIP: postedLocIp, transactionPeriodYear: txnPeriodYear,
});

// 6) Persist JSON (attach to report too)
const payload = {
  tag,
  glLines,
  totals: { totalDR, totalCR },
  audit: {
    journalDate,
    datePosted,
    timePosted,
    postedBy,
    postedLocationIP: postedLocIp,
    transactionPeriodYear: txnPeriodYear,
  },
};
const jsonText = JSON.stringify(payload, null, 2);
await fs.promises.writeFile(`GL-${tag}.json`, jsonText, 'utf8');
await test.info().attach(`GL-${tag}.json`, {
  body: Buffer.from(jsonText, 'utf8'),
  contentType: 'application/json',
});

console.log(`✓ Saved GL & Audit JSON: GL-${tag}.json`);

// --- Capture GL panel (Invoice + OPEN) ---

});

await sellingAppPage.waitForTimeout(2000);



// Return to Selling App in the original tab
await test.step('Return to Selling App (reuse original tab)', async () => {
  const sellingUrl = getSellingUrl(env);
  await sellingAppPage.bringToFront();
  console.log(`→ Navigating to Selling App for ${env}: ${sellingUrl}`);
  await sellingAppPage.goto(sellingUrl, { waitUntil: 'domcontentloaded' });
  await sellingAppPage.waitForLoadState('networkidle');
});

// 12) Retrieve Bookings again (RUN ON sellingAppPage)
await test.step('Retrieve Bookings again', async () => {
  const retrieveBookingTab = sellingAppPage.getByRole('tab', { name: /Retrieve\s*Bookings/i });
  await expect(retrieveBookingTab).toBeVisible({ timeout: 10_000 });
  await retrieveBookingTab.click();
  console.log('✓ Clicked on Retrieve Bookings tab');

  await sellingAppPage.waitForTimeout(2_000);

  const bookingIdInput2 = sellingAppPage.locator('input[placeholder="Booking Ref No/CartID"]');
  await expect(bookingIdInput2).toBeVisible({ timeout: 10_000 });

  await bookingIdInput2.fill(retrieveId);
  console.log(`✓ Booking ID entered: ${retrieveId}`);

  await sellingAppPage.waitForTimeout(2_000);

  const searchButton2 = sellingAppPage.getByRole('button', { name: 'Search' });
  await expect(searchButton2).toBeVisible({ timeout: 30_000 });

  await Promise.all([
    sellingAppPage.waitForResponse(r => r.url().includes('bookingConfirmationPageV1.html') && r.ok()),
    searchButton2.click(),
  ]);
  console.log('✓ Search button clicked and booking details loaded');
});

// 14) Cancel the amended hotel item (RUN ON sellingAppPage)
await test.step('Cancel amended hotel item', async () => {
  await sellingAppPage.waitForLoadState('networkidle');

  
// 13) (Optional) Load amended item details from JSON (ESM-safe)

let amendedItemFromFile = null;
try {
  const jsonText = await fs.promises.readFile('amendedItems.json', 'utf8');
  amendedItemFromFile = JSON.parse(jsonText);
  console.log('✓ Loaded amended item from JSON:', amendedItemFromFile);
} catch (e) {
  console.warn('⚠ Could not load amendedItems.json:', e.message);
}

  const hotelName = (amendedItemFromFile?.name ?? amendedItem?.name ?? '').trim();
  if (!hotelName) {
    console.warn('⚠ Hotel name not available; skipping cancellation by name match.');
    return;
  }

  const hotelRows = sellingAppPage.locator(
    `xpath=//span[contains(text(),"${hotelName}")]/ancestor::div[contains(@class,"grad_wrp")]`
  );

  await hotelRows.first().waitFor({ state: 'visible', timeout: 60_000 });
  const rowCount = await hotelRows.count();
  if (rowCount === 0) {
    console.log(`⚠ No rows found for ${hotelName}`);
    return;
  }

  const latestRow = hotelRows.nth(rowCount - 1);
  await latestRow.scrollIntoViewIfNeeded();

  const statusIcon = latestRow.locator('i.con');
  await statusIcon.waitFor({ state: 'visible', timeout: 10_000 });

  if (await statusIcon.isVisible()) {
    console.log(`✓ Item ${hotelName} is confirmed`);

    const cancelLink = latestRow.locator('a.bkg_a_holdr.act_08');
    await expect(cancelLink).toBeVisible({ timeout: 10_000 });
    await cancelLink.click();
      await sellingAppPage.waitForTimeout(1500);
    console.log(`✓ Clicked Cancel Item for ${hotelName}`);

    const saveCancelBtn = sellingAppPage.locator('button[ng-click="saveCancelItem()"]');
    await expect(saveCancelBtn).toBeVisible({ timeout: 16_000 });
    await sellingAppPage.waitForTimeout(2_000);
    await saveCancelBtn.click();
    console.log('✓ Clicked Save & Continue after cancelling item');
      await sellingAppPage.waitForTimeout(2_000);

    await sellingAppPage.waitForLoadState('networkidle');
    await sellingAppPage.screenshot({ path: 'AfterCancellingItems.png' });
  } else {
    console.log(`⚠ Item ${hotelName} is not confirmed; skipping cancellation`);
  }
});



// ... continue with your GL validation / accounting steps next

// After Confirm & Exit
await sellingAppPage.waitForLoadState('networkidle');


// === AFTER cancelling the amended item and returning to Accounting ===
await test.step('Accounting: open transactions (post-cancellation)', async () => {
  const accountingUrl = getAccountingUrl(env);
  const accPage2 = await sellingAppPage.context().newPage();
  await accPage2.goto(accountingUrl, { waitUntil: 'domcontentloaded' });
  await accPage2.waitForLoadState('networkidle');

  // Finance → Customer Enquiries → Customer Transaction List
  const financeRoot2 = accPage2
    .locator('li[ng-mouseover="onHover($event)"]')
    .filter({ has: accPage2.locator('span.financial') })
    .first();
  await expect(financeRoot2).toBeVisible({ timeout: 10_000 });
  await financeRoot2.hover();

  const financeSub2 = financeRoot2.locator('ul.sub');
  await expect(financeSub2).toBeVisible({ timeout: 10_000 });
  await financeSub2.locator('h1.h1_financial').first().click();

  const customerEnquiries2 = financeSub2.locator('a.financeandaccounts\\.customerEnquiries').first();
  await expect(customerEnquiries2).toBeVisible({ timeout: 16_000 });
  await customerEnquiries2.click();
console.log('✓ Select Customer Enquiries');

  const enquiriesLevel2b = customerEnquiries2.locator(
    'xpath=following-sibling::ul[contains(@class,"sublvl1")]'
  );
  await enquiriesLevel2b.waitFor({ state: 'visible', timeout: 16_000 });

  const transactionList2 = enquiriesLevel2b
    .locator('a.financeandaccounts\\.customerEnquiries\\.CustomerTransactionListEnquiry')
    .first();
  await expect(transactionList2).toBeVisible({ timeout: 16_000 });
  await transactionList2.click();
console.log('✓ View  Customer Transactions List');

  await accPage2.waitForLoadState('networkidle');

  // Enter booking id and view transactions
  const bookingNumberInput2 = accPage2.locator('#bookingNumber');
  await expect(bookingNumberInput2).toBeVisible({ timeout: 15_000 });
  await bookingNumberInput2.fill(retrieveId);
 console.log('✓ Entered Booking ID');

  const viewTransactionsBtn2 = accPage2.locator('input#btnView');
  await expect(viewTransactionsBtn2).toBeVisible({ timeout: 15_000 });
  await viewTransactionsBtn2.click();
console.log('✓ View Transactions');

  const grid2 = accPage2.locator('.ui-grid-viewport, .ui-grid, table');
  await expect(grid2.first()).toBeVisible({ timeout: 30_000 });
     

  
  //  await accPage2.waitForTimeout(30000);
  // Find the row with:
  // <div class="ui-grid-cell-contents">Invoice Cancellation</div>
  // status cell may be empty
  // const invoiceCancellationRow = accPage2.locator('.ui-grid-row, [role="row"]').filter({
  //   has: accPage2.locator('div.ui-grid-cell-contents', { hasText: 'Invoice Cancellation' }),
  // }).first();

  // await expect(invoiceCancellationRow).toBeVisible({ timeout: 30_000 });

  // // Click its "View Transaction Details"
  // const viewIcon2 = invoiceCancellationRow.locator(
  //   'span.m_view.ng-scope[ng-click*="getTransactionDetails"]'
  // ).first();
  // await expect(viewIcon2).toBeVisible({ timeout: 20_000 });
  // await viewIcon2.click();

  // // Screenshot (attach + persist)
  // const cancelShot = await accPage2.screenshot({ fullPage: true });
  // await test.info().attach('GL-Cancellation-Invoice-Cancellation.png', {
  //   body: cancelShot,
  //   contentType: 'image/png',
  // });
  // await fs.promises.writeFile('GL-Cancellation-Invoice-Cancellation.png', cancelShot);

  // console.log('✓ Viewed GL for Invoice Cancellation and captured screenshot');


// AFTER CANCELLATION: ensure the grid has refreshed (optional, adjust to your app's behavior)
// await accPage2.waitForLoadState('networkidle', { timeout: 15_000 });
// If your app shows a loader/spinner, wait for it to disappear here instead.


// const invoiceOpenRowAfterCancel = accPage2.locator('.ui-grid-row, [role="row"]').filter({
//     has: accPage2.locator('div.ui-grid-cell-contents', { hasText: 'Invoice' }),
//   }).filter({
//     has: accPage2.locator('div.ui-grid-cell-contents', { hasText: 'OPEN' }),
//   }).first();

//   await expect(invoiceOpenRowAfterCancel).toBeVisible({ timeout: 30_000 });
// Scope to the correct tab/panel to avoid matching multiple grids/pagers
const trxPanel = accPage2.getByRole('tabpanel', { name: /Customer Transaction List/i });
await expect(trxPanel).toBeVisible({ timeout: 10_000 });

// Target row: must contain both "Invoice" and "OPEN" cells (within this panel only)
const invoiceOpenRow = trxPanel
  .locator('.ui-grid-row, [role="row"]')
  .filter({ has: trxPanel.locator('div.ui-grid-cell-contents', { hasText: 'Invoice' }) })
  .filter({ has: trxPanel.locator('div.ui-grid-cell-contents', { hasText: 'OPEN' }) });

// Viewports **inside** this panel (UI-Grid renders multiple: main + pinned/etc.)
const viewports = trxPanel.locator('.ui-grid-viewport');

// Helper: scroll all panel viewports until target appears
async function tryScrollSearch() {
  await expect(viewports.first()).toBeVisible({ timeout: 10_000 });

  // Start from top
  await viewports.evaluateAll(els => els.forEach(el => (el.scrollTop = 0)));

  // Initial check
  if (await invoiceOpenRow.count() > 0) return true;

  // Incremental scrolling
  for (let i = 0; i < 30; i++) {
    await viewports.evaluateAll(els =>
      els.forEach(el => (el.scrollTop = Math.min(el.scrollTop + 800, el.scrollHeight)))
    );
    await accPage2.waitForTimeout(150);
    if (await invoiceOpenRow.count() > 0) return true;
  }
  return (await invoiceOpenRow.count()) > 0;
}

// 1) Search current page via scroll
if (!(await tryScrollSearch())) {
  // 2) Results per page: pick **visible** pager inside this panel and set to 100
  const pagerSelect = trxPanel.locator(
    '.ui-grid-pager-panel:not(.ng-hide) .ui-grid-pager-row-count-picker select'
  ).first();

  await pagerSelect.scrollIntoViewIfNeeded();
  await expect(pagerSelect).toBeVisible({ timeout: 10_000 });

  // You can use label or value; label '100' is typically fine in UI-Grid
  try {
    await pagerSelect.selectOption({ label: '100' });
  } catch {
    await pagerSelect.selectOption('number:100');
  }
  await accPage2.waitForTimeout(300);

  // Try again after increasing page size
  if (!(await tryScrollSearch())) {
    // 3) Paginate next within this panel until found
    const nextBtn = trxPanel.locator('.ui-grid-pager-next');
    for (let i = 0; i < 50; i++) {
      // Stop if "Next" is missing or disabled
      if ((await nextBtn.count()) === 0 || (await nextBtn.getAttribute('disabled')) !== null) break;

      await nextBtn.click();
      await accPage2.waitForTimeout(350);
      if (await tryScrollSearch()) break;
    }
  }
}

// 4) Interact with the row once found
// await expect(invoiceOpenRow.first()).toBeVisible({ timeout: 30_000 });
  const invoiceOpen = accPage2.locator('.ui-grid-row, [role="row"]').filter({
    has: accPage2.locator('div.ui-grid-cell-contents', { hasText: 'Invoice' }),
  }).filter({
    has: accPage2.locator('div.ui-grid-cell-contents', { hasText: 'OPEN' }),
  }).first();

  await expect(invoiceOpen).toBeVisible({ timeout: 30_000 });
const viewIcon = invoiceOpen
  .first()
  .locator('span.m_view[ng-click*="getTransactionDetails"]')
  .first();

// await expect(invoiceOpenRowAfterCancel).toBeVisible({ timeout: 30_000 });

// Open "View Transaction Details" on that row
const viewIconOpenAfterCancel = invoiceOpen.locator(
  'span.m_view.ng-scope[ng-click*="getTransactionDetails"]'
).first();

await expect(viewIconOpenAfterCancel).toBeVisible({ timeout: 20_000 });
await viewIconOpenAfterCancel.click();


// await accPage2.waitForTimeout(30000);
//  await accPage2.waitForTimeout(15000);

// Screenshot (attach + persist)
const openAfterCancelShot = await accPage2.screenshot({ fullPage: true });
await test.info().attach('GL-AfterCancellation-Invoice-OPEN.png', {
  body: openAfterCancelShot,
  contentType: 'image/png',
});
await fs.promises.writeFile('GL-AfterCancellation-Invoice-OPEN.png', openAfterCancelShot);

console.log('✓ Viewed GL for OPEN Invoice (post-cancellation) and captured screenshot');

// Already clicked the "View Transaction Details" icon above
console.log('✓ View Transaction Details');


await accPage2.waitForTimeout(500);

/* ---------------------------------------------
   GL Dissection and Audit Details (inline capture)
   --------------------------------------------- */

// 1) Assert GL section labels are visible
await expect(
  accPage2.locator('span[sp-label="lbl.customerTransactionDetailEnquiryWidgetModel.gl.heading"]')
).toBeVisible({ timeout: 20_000 });

await expect(
  accPage2.locator('span[sp-label="lbl.customerTransactionDetailEnquiryWidgetModel.glAccount"]')
).toBeVisible();

await expect(
  accPage2.locator('span[sp-label="lbl.customerTransactionDetailEnquiryWidgetModel.glAmt"]')
).toBeVisible();

// 2) Collect GL rows: Account Name + Amount
// Based on your DOM: each row is a dl.two_dl under glAccountList where glAcc.glAccId1 != null
const glRows = accPage2.locator(
  'div[ng-repeat="glAcc in glAccountList"] div[ng-if="glAcc.glAccId1 != null"] dl.two_dl'
);
await expect(glRows.first()).toBeVisible({ timeout: 20_000 });

const glLines = [];
for (let i = 0; i < await glRows.count(); i++) {
  const row = glRows.nth(i);

  // Left column: GL Account ID/Name (e.g., "DR - 9404 / J,Rony" or "CR - 2801 / Internal Accrual Account")
  const name = (await row.locator('dt.auto_height.wid_70 input.text-small').inputValue()).trim();

  // Right column: GL Amount (e.g., "26,625.34")
  const amountText = (await row.locator('dt.auto_height.wid_30 input.text-small').inputValue()).trim();
  const amount = parseFloat(amountText.replace(/,/g, '')); // normalize "26,625.34" -> 26625.34

  // Infer DR/CR from the prefix in the name
  const upper = name.toUpperCase();
  const drcr = upper.startsWith('DR') ? 'DR' : upper.startsWith('CR') ? 'CR' : 'UNK';

  glLines.push({ accountName: name, drcr, amountText, amount });
}

if (!glLines.length) {
  throw new Error('No GL lines found in Transaction Details (glAccountList).');
}
const invalid = glLines.find(l => Number.isNaN(l.amount));
if (invalid) {
  throw new Error(`Failed to parse GL amount: ${invalid.amountText} for ${invalid.accountName}`);
}

// 3) Totals & (optional) balance assertion
const totalDR = glLines.filter(l => l.drcr === 'DR').reduce((s, l) => s + l.amount, 0);
const totalCR = glLines.filter(l => l.drcr === 'CR').reduce((s, l) => s + l.amount, 0);

// Assert double-entry balance (enable if required in your flow)
expect(Math.round(totalDR * 100), `DR total (${totalDR}) must equal CR total (${totalCR})`)
  .toBe(Math.round(totalCR * 100));

// 4) Audit fields (exact inputs by name per your snippet)
const journalDate   = await accPage2.locator('input[name="widgetmodel_transactionVO_txnDateFormat"]').inputValue();
const datePosted    = await accPage2.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_datePosted"]').inputValue();
const timePosted    = await accPage2.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_timePosted"]').inputValue();
const postedBy      = await accPage2.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_postedBy"]').inputValue();
const postedLocIp   = await accPage2.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_postedLocation"]').inputValue();
const txnPeriodYear = await accPage2.locator('input[name="widgetmodel_transactionVO_txnPeriod"]').inputValue();

// Minimal audit assertions (tighten if needed)
expect(journalDate, 'Journal Date should be present').not.toEqual('');
expect(postedBy, 'Posted By should be present').not.toEqual('');

// 5) Print to console
const tag = 'Invoice-OPEN'; // change to 'Invoice-CANCELLED' when capturing that case
console.log(`\n===== GL Dissection and Audit Details (${tag}) =====`);
console.table(glLines.map(l => ({ DRCR: l.drcr, Account: l.accountName, Amount: l.amountText })));
console.log(`Totals → DR: ${totalDR.toFixed(2)} | CR: ${totalCR.toFixed(2)}`);
console.log('Audit:', {
  journalDate, datePosted, timePosted, postedBy, postedLocationIP: postedLocIp, transactionPeriodYear: txnPeriodYear,
});

// 6) Persist JSON (attach to report too)
const payload = {
  tag,
  glLines,
  totals: { totalDR, totalCR },
  audit: {
    journalDate,
    datePosted,
    timePosted,
    postedBy,
    postedLocationIP: postedLocIp,
    transactionPeriodYear: txnPeriodYear,
  },
};
const jsonText = JSON.stringify(payload, null, 2);
await fs.promises.writeFile(`GL-${tag}.json`, jsonText, 'utf8');
await test.info().attach(`GL-${tag}.json`, {
  body: Buffer.from(jsonText, 'utf8'),
  contentType: 'application/json',
});

console.log(`✓ Saved GL & Audit JSON: GL-${tag}.json`);


});

});

  