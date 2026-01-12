
 import { test, expect } from '@playwright/test';
 import { ensureAuth } from '../helpers/auth.js';
 import dotenv from 'dotenv';
 import fs from 'fs'; // ESM-compatible. Or: import { writeFile } from 'fs/promises';
import { StepRecorder } from '../helpers/perf-helper.js';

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

// Booking IDs per env (use your known IDs)
const bookingIdsByEnv = {
  sit1: ['F762A2', 'F3222C'],
  sit2: ['10029536'],
  staging2: ['10008787','10008472',' 10008467','10008459', ], // 10008472
};

 const env = (process.env.TEST_ENV || 'sit2').toLowerCase();
const globaltimeout = Number(process.env.GLOBAL_TIMEOUT || 3000);
 const rec = new StepRecorder(env)


// test.setTimeout(20000); // 2 minutes
test(' Retrieve Booking → Amend Hotel (Cash) → Cancel amended → Accounting → GL validation', async ({ page })  => {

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
  rec.start('Open Selling App');
        // 3) Open Selling App (new tab)
  const sellingAppTile = page.locator('div.widget-item_name:has-text("Selling App")');
  await expect(sellingAppTile).toBeVisible();

  const [sellingAppPage] = await Promise.all([
    page.context().waitForEvent('page'),
    sellingAppTile.click(),
  ]);

  console.log('Selling App URL:', sellingAppPage.url());
  rec.end('Open Selling App');

    rec.start(' Click Retrieve Booking Tab');
   // 4) Click "Retrieve Bookings" tab if present
   const retrieveTab = sellingAppPage.getByRole('tab', { name: /Retrieve\s*Bookings/i });
   const tabCount = await retrieveTab.count();
   console.log('Retrieve Bookings tab count =', tabCount);
 
   if (tabCount > 0) {
     await retrieveTab.first().click();
       rec.end(' Click Retrieve Booking Tab');
     console.log('✓ Clicked on Retrieve Bookings tab');
    //  await page.waitForTimeout(globaltimeout);
   } else {
     console.log('Retrieve Bookings tab not found by role. Check UI / privileges.');
   }
  //  await page.waitForTimeout(globaltimeout);
   // 5) Pick booking ID for this environment
     rec.start('Enter Booking ID');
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
   rec.end('Enter Booking ID');

   // 7) Click Search + wait for bookingConfirmationPageV1.html in Network (SPA)
     rec.start('Click search');
   const searchButton = sellingAppPage.getByRole('button', { name: 'Search' });
 
   await Promise.all([
     sellingAppPage.waitForResponse((response) =>
       response.url().includes('bookingConfirmationPageV1.html') &&
       response.ok()
     ),
     searchButton.click(),
   ]);
  rec.end('Click search');

    rec.start('Click add items');
// 8) Click on "Add Item" button (use sellingAppPage, not page)
await sellingAppPage.locator('span[sp-label="label.bookingConfirmation.button.addItem"]').click();
 rec.end('Click add items');

 rec.start('Wait for hotel option appear');
// Wait for the Hotel option to appear
await sellingAppPage
  .locator('span.width_100_imp.mar_0.no-border.ng-binding')
  .filter({ hasText: 'Hotel' })
  .first()
  .waitFor({ state: 'visible', timeout: 60000 });
rec.end('Wait for hotel option appear');
// await sellingAppPage.waitForTimeout(globaltimeout);

rec.start('Click on hotel');
// Click on "Hotel"
await sellingAppPage
  .locator('span.width_100_imp.mar_0.no-border.ng-binding', { hasText: 'Hotel' })
  .first()
  .click();
rec.end('Click on hotel');

  rec.start('choose location by env ');
// --- Choose location by environment (with optional override) ---

const locationsByEnv = {
  sit1: 'Miami',
  sit2: 'Lisbon',     // TODO: adjust if you need a different location for SIT2
  staging2: 'Baltra',
};

// Allow override from CI or local env without changing code
const targetLocation =
  (process.env.TEST_LOCATION?.trim()) ||
  locationsByEnv[env];

if (!targetLocation) {
  throw new Error(`No location configured for env "${env}". Set TEST_LOCATION or update locationsByEnv.`);
}
rec.end('choose location by env');

rec.start('Fill locaton');
// Fill location (use sellingAppPage, not page)
const locationInput = sellingAppPage.locator('#htl_location');
await expect(locationInput).toBeVisible({ timeout: 10000 });
await locationInput.fill(targetLocation);

rec.end('Fill locaton');
rec.start('Try to read the popup ID the input owns');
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
rec.end('Try to read the popup ID the input owns');

rec.start('Click matching suggestion or the first item');

// Click matching suggestion or the first item
const matchingSuggestion = listbox
  .locator('li', { hasText: new RegExp(targetLocation, 'i') })
  .first();

if (await matchingSuggestion.count()) {
  await matchingSuggestion.click();
} else {
  await listbox.locator('li').first().click();
  rec.end('Click matching suggestion or the first item');
}
console.log(`✓ Selected Location: ${targetLocation}`);


// Wait for Search button to be enabled, then click
  rec.start('Hotel Search initated');
const searchBtn = sellingAppPage.locator('button[sp-label="label.hotel.Search"]');
await expect(searchBtn).toBeEnabled({ timeout: 15000 });
await searchBtn.click();
console.log('✓ Hotel search initiated');
  rec.end('Hotel Search initated');

  rec.start('Click book');
// Wait for the first Book button and click it
const bookButton = sellingAppPage.locator('button.btn.btn-default.btn-orange.right.mar_b_10.ng-scope').first();
await expect(bookButton).toBeVisible({ timeout: 20000 });
await bookButton.click();
console.log('✓ Clicked Book button');
rec.end('click book');

rec.start('capture hotel deatils');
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
rec.end('capture hotel details');





rec.start('Click continue on select passenger');
// Click CONTINUE on select passenger
const continueButton = sellingAppPage.locator('button[ng-click="submitPassForAddItem()"]');
await expect(continueButton).toBeVisible({ timeout: 19000 });
await continueButton.click();
console.log('✓ Clicked CONTINUE button for Add Item');
rec.end('Click continue on select passenger');

rec.start('Click save and continue on pass.info');
// Click "Save and Continue" in passenger info
const saveAndContinueBtn = sellingAppPage.locator('button.btn.btn-orange.ga-nbcpi__saveandcontinue-btn');
await expect(saveAndContinueBtn).toBeVisible({ timeout: 19000 });
await expect(saveAndContinueBtn).toBeEnabled({ timeout: 19000 });
await saveAndContinueBtn.click();
console.log('✓ Clicked Save and Continue');

rec.end('Click save and continue on pass.info');

// 9) Handle inconsistency or proceed to booking (Selling App page)
// await sellingAppPage.waitForTimeout(globaltimeout);

rec.start(' Click on procced to booking');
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
  rec.end(' Click on procced to booking');
} catch {
  // Proceed button not visible quickly; try inconsistency path
  rec.start(' Inconsistency popup detected');
  try {
    await proceedInconsistencyBtn.waitFor({ state: 'visible', timeout: 30000 });
    console.log('Inconsistency Popup detected');
      rec.end(' Inconsistency popup detected');
        rec.start('procced with Inconsistency');
    await expect(proceedInconsistencyBtn).toBeEnabled();
    await proceedInconsistencyBtn.click();
     rec.end('procced with Inconsistency');
    console.log('Clicked proceed with inconsistencies');

     rec.start('procced to booking ');
    await expect(proceedToBookingBtn).toBeVisible({ timeout: 60000 });
    await proceedToBookingBtn.click();
      rec.end('procced to booking ');
    console.log('Clicked Proceed to Booking after inconsistencies');
  } catch {
    throw new Error('Neither Proceed to Booking nor Inconsistency button was found.');
  }
}

await sellingAppPage.waitForTimeout(globaltimeout);

// 10) Payment page handling (Cash)
 
const paymentHeader = sellingAppPage.locator('h5[sp-label="label.Form.of.Payment"]');
// let paymentFlowDone = false;

try {
   rec.start('payment header detected ');
  await paymentHeader.waitFor({ state: 'visible', timeout: 6000 });
  console.log('✓ Payment page detected');
 rec.end('payment header detected ');

  // Select "Cash" option
  // Prefer role-based selector; fallback to text-based if needed
  const cashOption =
    sellingAppPage.getByRole('link', { name: /^Cash$/ }).first();
  // Fallback: const cashOption = sellingAppPage.locator('a:has-text("Cash")').first();
 rec.start(' select cash option ');
  await expect(cashOption).toBeVisible({ timeout: 15000 });
  await cashOption.click();
   rec.end(' select cash option ');
  console.log('✓ Selected Cash payment method');

   rec.start(' add cash option ');
  // Click Add button in popup
  const addButton = sellingAppPage.locator('button[ng-click="handleAddFromPopup()"]');
  await expect(addButton).toBeVisible({ timeout: 15000 });
  await addButton.click();
   rec.end(' add cash option ');
  console.log('✓ Clicked Add button in popup');

   rec.start(' add cash popup ');
  // Click Add inside payment popup (CA = Cash)
  const addPaymentBtn = sellingAppPage.locator('button[ng-click="addOrUpdatePayment(\'CA\')"]');
  await addPaymentBtn.waitFor({ state: 'visible', timeout: 15000 });
  await addPaymentBtn.click();
   rec.end(' add cash popup ');
  console.log('✓ Clicked Add button inside payment popup');

  // Optionally remove a Payment Card entry if present (stabilized selector)
   rec.start(' remove payment card ');
  const removePaymentLink = sellingAppPage.locator(
    'div:has(span:has-text("Payment Card")) a.clse.ng-scope[title="Remove Payment"]'
  ).first();
  if (await removePaymentLink.isVisible()) {
    await removePaymentLink.click();
     rec.end(' remove payment card ');
    console.log('✓ Removed first Payment Card entry');
  }

  // Proceed to Booking (after payment)
   rec.start(' Proceed to Booking (after payment) ');
  const proceedBookingBtn = sellingAppPage.locator('button.ga-nbcpyi__proceedbooking-btn');
  await expect(proceedBookingBtn).toBeVisible({ timeout: 15000 });
  await expect(proceedBookingBtn).toBeEnabled({ timeout: 15000 });
  await proceedBookingBtn.click();
   rec.end(' Proceed to Booking (after payment) ');
  console.log('✓ Clicked Proceed to Booking after payment');

  // Confirm overpayment popup if shown
   rec.start('Confirm ');
  const confirmPopupBtn = sellingAppPage.locator('button[ng-click="confirmOverPayment()"]');
  try {
    await confirmPopupBtn.waitFor({ state: 'visible', timeout: 10000 });
    await confirmPopupBtn.click();
    rec.end('Confirm ');
    console.log('✓ Clicked Confirm button in popup');
  } catch {
    // no popup; continue
  }

  paymentFlowDone = true;
} catch {
  console.log('⚠ Payment page not detected, skipping payment flow');
}


// 11) Confirm & Exit
rec.start(' click on Confirm  and exit');
const confirmExitBtn = sellingAppPage.locator(
  'span[sp-label="label.bookingConfirmation.lastbuttons.confirmExit"]'
);
await confirmExitBtn.waitFor({ state: 'visible', timeout: 160000 });
await confirmExitBtn.click();
console.log('✓ Clicked Confirm & Exit');
rec.end(' click on Confirm  and exit');
await sellingAppPage.waitForTimeout(2000);

// ... after your Confirm & Exit block:
rec.start(' wait for selling app');
// await sellingAppPage.waitForLoadState('networkidle');


await sellingAppPage.waitForTimeout(2000);
rec.end(' click on Confirm  and exit');

// 12) Retrieve Bookings again
rec.start(' click Retrieve Bookings again ');
const retrieveBookingTab = sellingAppPage.getByRole('tab', { name: /Retrieve\s*Bookings/i });
await expect(retrieveBookingTab).toBeVisible({ timeout: 10000 });
await retrieveBookingTab.click();
rec.end(' click Retrieve Bookings again ');
console.log('✓ Clicked on Retrieve Bookings tab');

await sellingAppPage.waitForTimeout(2000);

rec.start(' Fill Booking ID  ');
// Fill Booking ID (choose based on env or set explicitly)
const bookingIdInput2 = sellingAppPage.locator('input[placeholder="Booking Ref No/CartID"]');
await expect(bookingIdInput2).toBeVisible({ timeout: 10000 });

// Example: use environment-based ID (from your map) or hardcode
const retrieveId = (bookingIdsByEnv[env] && bookingIdsByEnv[env][0]) || '10008275';
await bookingIdInput2.fill(retrieveId);
rec.end(' Fill Booking ID  ');
console.log(`✓ Booking ID entered: ${retrieveId}`);

await sellingAppPage.waitForTimeout(2000);

// Search and wait for booking confirmation page response
rec.start(' Search and wait  ');
const searchButton2 = sellingAppPage.getByRole('button', { name: 'Search' });
await expect(searchButton2).toBeVisible({ timeout: 30000 });

await Promise.all([
  sellingAppPage.waitForResponse((response) =>
    response.url().includes('bookingConfirmationPageV1.html') && response.ok()
  ),
  searchButton2.click(),
  
]);
console.log('✓ Search button clicked and booking details loaded');
rec.end(' Search and wait  ');
// 13) (Optional) Load amended item details from JSON (ESM-safe)
rec.start('load amended items  ');
let amendedItemFromFile = null;
try {
  const jsonText = await fs.promises.readFile('amendedItems.json', 'utf8');
  amendedItemFromFile = JSON.parse(jsonText);
  console.log('✓ Loaded amended item from JSON:', amendedItemFromFile);
  rec.end('load amended items  ');
} catch (e) {
  console.warn('⚠ Could not load amendedItems.json:', e.message);
}

// --- 14) Cancel the amended hotel item on the Selling App page ---
await sellingAppPage.waitForLoadState('networkidle');
rec.start('finds hotel ');
const hotelName = (amendedItemFromFile?.name ?? amendedItem?.name ?? '').trim();
if (!hotelName) {
  console.warn('⚠ Hotel name is not available; skipping cancellation by name match.');
} else {
  // Find rows for the hotel item
  const hotelRows = sellingAppPage.locator(
    `xpath=//span[contains(text(),"${hotelName}")]/ancestor::div[contains(@class,"grad_wrp")]`
  );

  await hotelRows.first().waitFor({ state: 'visible', timeout: 60000 });
  const rowCount = await hotelRows.count();

  if (rowCount === 0) {
    console.log(`⚠ No rows found for ${hotelName}`);
  } else {
    // Use the last row (latest booking item)
    const latestRow = hotelRows.nth(rowCount - 1);
    await latestRow.waitFor({ state: 'visible', timeout: 20000 });
    await latestRow.scrollIntoViewIfNeeded();

    // Confirm the item is in 'confirmed' state
    const statusIcon = latestRow.locator('i.con');
    await statusIcon.waitFor({ state: 'visible', timeout: 10000 });

    if (await statusIcon.isVisible()) {
      console.log(`✓ Item ${hotelName} is confirmed`);
rec.end('load amended items  ');
rec.start('cancel amended items  ');
      // Click Cancel Item
      const cancelLink = latestRow.locator('a.bkg_a_holdr.act_08');
      await expect(cancelLink).toBeVisible({ timeout: 10000 });
      await cancelLink.click();
      console.log(`✓ Clicked Cancel Item for ${hotelName}`);

rec.end('cancel amended items  ');

      // Save & Continue the cancellation
      
rec.start('save and continue the cancellation  ');
      const saveCancelBtn = sellingAppPage.locator('button[ng-click="saveCancelItem()"]');
      await expect(saveCancelBtn).toBeVisible({ timeout: 16000 });
      await sellingAppPage.waitForTimeout(2000);
      await saveCancelBtn.click();
      rec.end('save and continue the cancellation  ');
      console.log('✓ Clicked Save & Continue after cancelling item');
       await sellingAppPage.waitForTimeout(3000);
      await sellingAppPage.waitForLoadState('networkidle');

      await sellingAppPage.screenshot({ path: 'AfterCancellingItems.png' });

 
    
    } else {
      console.log(`⚠ Item ${hotelName} is not confirmed; skipping cancellation`);
    }
  }
}



// ... continue with your GL validation / accounting steps next

 
// After Confirm & Exit
await sellingAppPage.waitForLoadState('networkidle');


//1) Navigate to Selling App (env-aware)
rec.start('Navigate to Selling App  ');
const sellingUrl = getSellingUrl(env);
console.log(`→ Navigating to Selling App for ${env}: ${sellingUrl}`);
await sellingAppPage.goto(sellingUrl, { waitUntil: 'domcontentloaded' });
await sellingAppPage.waitForLoadState('networkidle');
rec.end('Navigate to Selling App  ');
// (Optional) Verify Selling App home is loaded
// await expect(sellingAppPage.getByRole('tab', { name: /Retrieve\s*Bookings/i })).toBeVisible({ timeout: 20000 });

// 2) Open Accounting (same env) in a NEW TAB
rec.start('Navigate accounting ');
const accountingUrl = getAccountingUrl(env);
const accPage = await sellingAppPage.context().newPage();
console.log(`→ Navigating to Accounting for ${env}: ${accountingUrl}`);

await accPage.goto(accountingUrl, { waitUntil: 'domcontentloaded' });
rec.end('Navigate to Selling App  ');
await accPage.waitForLoadState('networkidle');

rec.start('Navigate to Accounting module ');
// 3) Finance & Accounting navigation
const financeRoot = accPage
  .locator('li[ng-mouseover="onHover($event)"]')
  .filter({ has: accPage.locator('span.financial') })
  .first();

await expect(financeRoot).toBeVisible({ timeout: 10000 });
await financeRoot.hover({ timeout: 8000 });
await accPage.waitForTimeout(1500);



const financeSub = financeRoot.locator('ul.sub');
await expect(financeSub).toBeVisible({ timeout: 10000 });

const financeHeader = financeSub.locator('h1.h1_financial');
await expect(financeHeader).toBeVisible({ timeout: 10000 });
await financeHeader.click({ timeout: 8000 });
rec.end('Navigate to Accounting module ');

rec.start('Navigate to customer enquiries');
const customerEnquiries = financeSub.locator('a.financeandaccounts\\.customerEnquiries');
await expect(customerEnquiries).toBeVisible({ timeout: 16000 });
await customerEnquiries.click({ timeout: 8000 });
rec.end('Navigate to customer enquiries');
console.log('✓ Clicked Customer Enquiries');

rec.start('Navigate to customer transaction list');
const enquiriesLevel2 = customerEnquiries.locator(
  'xpath=following-sibling::ul[contains(@class,"sublvl1")]'
);
await enquiriesLevel2.waitFor({ state: 'visible', timeout: 16000 });

const transactionList = enquiriesLevel2.locator(
  'a.financeandaccounts\\.customerEnquiries\\.CustomerTransactionListEnquiry'
);
await expect(transactionList).toBeVisible({ timeout: 16000 });
await transactionList.click({ timeout: 8000 });
rec.end('Navigate to customer transaction list');
console.log('✓ Clicked Customer Transaction List');

await accPage.waitForLoadState('networkidle');

// 4) Enter booking ID for current env and view transactions
// const retrieveId =
//   (bookingIdsByEnv[env] && bookingIdsByEnv[env][0]) ||
//   process.env.DEFAULT_BOOKING_ID ||
//   '10008275';
rec.start('entering booking id');
const bookingNumberInput = accPage.locator('#bookingNumber');
await expect(bookingNumberInput).toBeVisible({ timeout: 15000 });
await bookingNumberInput.fill(retrieveId);
rec.end('Navigate to customer transaction list');
console.log(`✓ Entered booking id (${env}): ${retrieveId}`);

rec.start('Click view transaction list');
const viewTransactionsBtn = accPage.locator('input#btnView');
await expect(viewTransactionsBtn).toBeVisible({ timeout: 15000 });
await viewTransactionsBtn.click({ timeout: 8000 });
rec.end('Click view transaction list');
console.log('✓ Clicked View transactions');

await accPage.waitForTimeout(10000);
// await accPage.waitForLoadState('networkidle');




rec.start(' view transaction details');
 const invoiceOpenRow = accPage.locator('.ui-grid-row, [role="row"]').filter({
    has: accPage.locator('div.ui-grid-cell-contents', { hasText: 'Invoice' }),
  }).filter({
    has: accPage.locator('div.ui-grid-cell-contents', { hasText: 'OPEN' }),
  }).first();

  await expect(invoiceOpenRow).toBeVisible({ timeout: 30_000 });

  // Click the "View Transaction Details" icon inside that row
  const viewIcon = invoiceOpenRow.locator(
    'span.m_view.ng-scope[ng-click*="getTransactionDetails"]'
  ).first();
  await expect(viewIcon).toBeVisible({ timeout: 20_000 });
  await viewIcon.click();
  rec.end('Click view transaction details');
 console.log('✓ View Transaction Details ');


 await accPage.waitForTimeout(30000);
 

  // Screenshot (attach + persist)
  const amendShot = await accPage.screenshot({ fullPage: true });
  await test.info().attach('GL Accounting Validation.png', {
    body: amendShot,
    contentType: 'image/png',
  });
  await fs.promises.writeFile('GL Accounting Validation-png', amendShot);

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
console.log('✓GL DISSECTION AND AUDIT DETAILS');
await expect(
  accPage.locator('span[sp-label="lbl.customerTransactionDetailEnquiryWidgetModel.glAccount"]')
).toBeVisible();
console.log('✓GL ACCOUNT/Name');
await expect(
  accPage.locator('span[sp-label="lbl.customerTransactionDetailEnquiryWidgetModel.glAmt"]')
).toBeVisible();
console.log('✓GL Amount');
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



  // Save raw rows for this env run
  const rawPath = await rec.saveRaw();
  console.log('📦 Saved raw step timings to:', rawPath)
  

// Locate the row that contains BOTH "Invoice" and "CANCELLED" (without requiring focus class)
// const invoiceCancelledRow = accPage
//   .locator('.ui-grid-row, [role="row"]')
//   .filter({
//     has: accPage.locator('div.ui-grid-cell-contents', { hasText: /^Invoice$/ }),
//   })
//   .filter({
//     has: accPage.locator('div.ui-grid-cell-contents', { hasText: /^CANCELLED$/ }),
//   })
//   .first(); // change to .nth(1) to skip the first match

// await expect(invoiceCancelledRow).toBeVisible({ timeout: 30_000 });

// const viewIconCancelled = invoiceCancelledRow
//   .locator('span.m_view.ng-scope[ng-click*="getTransactionDetails"]')
//   .first();

// await expect(viewIconCancelled).toBeVisible({ timeout: 20_000 });
// await viewIconCancelled.click();

// await accPage.waitForTimeout(6000);

// const cancelledShot = await accPage.screenshot({ fullPage: true });
// await test.info().attach('GL-AfterCancellation-Invoice-CANCELLED.png', {
//   body: cancelledShot,
//   contentType: 'image/png',
// });
// await fs.promises.writeFile('GL-AfterCancellation-Invoice-CANCELLED.png', cancelledShot);

// console.log('✓ Viewed GL for CANCELLED Invoice and captured screenshot');


// // Locate the row that contains BOTH "Invoice" and "CANCELLED" cells
// const invoiceCancelledRow = accPage
//   .locator('.ui-grid-row, [role="row"]')
//   .filter({
//     has: accPage.locator(
//       'div.ui-grid-cell-contents.ng-binding.ng-scope.ui-grid-cell-focus',
//       { hasText: /^Invoice$/ } // Transaction Type cell
//     ),
//   })
//   .filter({
//     has: accPage.locator(
//       'div.ui-grid-cell-contents.ng-binding.ng-scope.ui-grid-cell-focus',
//       { hasText: /^CANCELLED$/ } // Transaction Status cell
//     ),
//   })
//   .first(); // use .nth(1) if you want to skip the first match

// await expect(invoiceCancelledRow).toBeVisible({ timeout: 30_000 });

// // Open "View Transaction Details" on that row
// const viewIconCancelled = invoiceCancelledRow
//   .locator('span.m_view.ng-scope[ng-click*="getTransactionDetails"]')
//   .first();

// await expect(viewIconCancelled).toBeVisible({ timeout: 20_000 });
// await viewIconCancelled.click();

// // (optional) small wait if the details panel loads asynchronously
// await accPage.waitForTimeout(2000);

// // Screenshot (attach + persist)
// const cancelledShot = await accPage.screenshot({ fullPage: true });
// await test.info().attach('GL-AfterCancellation-Invoice-CANCELLED.png', {
//   body: cancelledShot,
//   contentType: 'image/png',
// });
// await fs.promises.writeFile('GL-AfterCancellation-Invoice-CANCELLED.png', cancelledShot);

// console.log('✓ Viewed GL for CANCELLED Invoice and captured screenshot');


// // 5) Click first "View Transaction Details" icon (no arbitrary 90s sleep)
// const viewTransactionDetails = accPage.locator('span.m_view.ng-scope[ng-click*="getTransactionDetails"]').first();
// await expect(viewTransactionDetails).toBeVisible({ timeout: 20000 });
// await viewTransactionDetails.click({ timeout: 30000 });
// console.log('✓ Opened transaction details');

// // Wait for a details panel/table to appear (adjust selector to your UI)
// const detailsPanel = accPage.locator('.transaction-details, .modal-dialog, table'); // fallback selectors
// await detailsPanel.first().waitFor({ state: 'visible', timeout: 30000 });

// Evidence
// await accPage.screenshot({ path: 'GLValidation.png', fullPage: true });

});

  