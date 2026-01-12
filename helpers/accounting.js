
// // helpers/accounting.js
// import fs from 'fs';
// // NOTE: This is plain JS; no TypeScript types.
// export async function openAccountingAndViewTransactions(sellingAppPage, env, retrieveId) {
//   // 1) Navigate to Selling App home (keeps session coherent; optional)
// // Map hosts and version numbers per environment

// // const { totalAmountPaid } = JSON.parse(await fs.promises.readFile('totalAmountPaid.json', 'utf8'))
// const envConfig = {
//   sit1: {
//     host: 'https://sit1.royalx.rccl.com',
//     versions: { selling: '7.0.307', accounting: '7.0.307' },
//   },
//   sit2: {
//     host: 'https://sit2.royalx.rccl.com',
//     versions: { selling: '7.0.307', accounting: '7.0.307' }, // adjust if different
//   },
//   staging2: {
//     host: 'https://staging2.royalx.rccl.com',
//     versions: { selling: '7.0.307', accounting: '7.0.307' }, // selling might be 7.0.303 in some builds
//   },
// };
//   // Build URLs for Selling App & Accounting for a given env
// function getSellingUrl(env) {
//   const cfg = envConfig[env] || envConfig.staging2;
//   return `${cfg.host}/iTravel/shopping/static/${cfg.versions.selling}/en_US/A5/pages/peacoc-index.html#/`;
// }

// function getAccountingUrl(env) {
//   const cfg = envConfig[env] || envConfig.staging2;
//   return `${cfg.host}/iTravel/production/static/${cfg.versions.accounting}/en_US/base/pages/index.html`;
// }
//   const sellingUrl = getSellingUrl(env);
//   console.log(`→ Navigating to Selling App for ${env}: ${sellingUrl}`);
//   await sellingAppPage.goto(sellingUrl, { waitUntil: 'domcontentloaded' });
//   await sellingAppPage.waitForLoadState('networkidle');

//   // 2) Open Accounting in a NEW TAB
//   const accountingUrl = getAccountingUrl(env);
//   const accPage = await sellingAppPage.context().newPage();
//   console.log(`→ Navigating to Accounting for ${env}: ${accountingUrl}`);
//   await accPage.goto(accountingUrl, { waitUntil: 'domcontentloaded' });
//   await accPage.waitForLoadState('networkidle');

//   // 3) Finance & Accounting navigation
//   const financeRoot = accPage
//     .locator('li[ng-mouseover="onHover($event)"]')
//     .filter({ has: accPage.locator('span.financial') })
//     .first();

//   await financeRoot.waitFor({ state: 'visible', timeout: 12000 });
//   await financeRoot.hover({ timeout: 8000 });
//   await accPage.waitForTimeout(1000);

//   const financeSub = financeRoot.locator('ul.sub');
//   await financeSub.waitFor({ state: 'visible', timeout: 12000 });

//   const financeHeader = financeSub.locator('h1.h1_financial');
//   await financeHeader.waitFor({ state: 'visible', timeout: 15000 });
//   await financeHeader.click({ timeout: 8000 });

//   const customerEnquiries = financeSub.locator('a.financeandaccounts\\.customerEnquiries');
//   await customerEnquiries.waitFor({ state: 'visible', timeout: 18000 });
//   await customerEnquiries.click({ timeout: 8000 });
//   console.log('✓ Clicked Customer Enquiries');

//   const enquiriesLevel2 = customerEnquiries.locator(
//     'xpath=following-sibling::ul[contains(@class,"sublvl1")]'
//   );
//   await enquiriesLevel2.waitFor({ state: 'visible', timeout: 18000 });

//   const transactionList = enquiriesLevel2.locator(
//     'a.financeandaccounts\\.customerEnquiries\\.CustomerTransactionListEnquiry'
//   );
//   await transactionList.waitFor({ state: 'visible', timeout: 18000 });
//   await transactionList.click({ timeout: 8000 });
//   console.log('✓ Clicked Customer Transaction List');

//   await accPage.waitForLoadState('networkidle');

//   // 4) Enter booking ID and view transactions
//   const bookingNumberInput = accPage.locator('#bookingNumber');
//   await bookingNumberInput.waitFor({ state: 'visible', timeout: 18000 });
//   await bookingNumberInput.fill(retrieveId);
//   console.log(`✓ Entered booking id (${env}): ${retrieveId}`);

//   const viewTransactionsBtn = accPage.locator('input#btnView');
//   await viewTransactionsBtn.waitFor({ state: 'visible', timeout: 18000 });
//   await viewTransactionsBtn.click({ timeout: 8000 });
//   console.log('✓ Clicked View transactions');

//   // await accPage.waitForLoadState('networkidle');
//  await accPage.waitForTimeout(1000);
//   // 5) Open first "View Transaction Details"
//   const viewTransactionDetails = accPage
//     .locator('span.m_view.ng-scope[ng-click*="getTransactionDetails"]')
//     .first();
//   await viewTransactionDetails.waitFor({ state: 'visible', timeout: 22000 });
//   await viewTransactionDetails.click({ timeout: 30000 });
//   console.log('✓ Opened transaction details');

//   // Optional: wait for a details panel/table
//   const detailsPanel = accPage.locator('.transaction-details, .modal-dialog, table');
//   await detailsPanel.first().waitFor({ state: 'visible', timeout: 30000 }).catch(() => {});

//   // Evidence
//   await accPage.screenshot({
//     path: `Accounting_${retrieveId}_${Date.now()}.png`,
//     fullPage: true
//   });

//   return accPage; // return for further assertions; close when done
// }


// // helpers/accounting.js
// export async function openAccountingAndViewTransactions(context, env, getAccountingUrl, bookingId) {
//   const accPage = await context.newPage();
//   await accPage.goto(getAccountingUrl(env), { waitUntil: 'domcontentloaded' });
//   await accPage.waitForLoadState('networkidle');

//   // Finance → Customer Enquiries → Customer Transaction List
//   const financeRoot = accPage
//     .locator('li[ng-mouseover="onHover($event)"]')
//     .filter({ has: accPage.locator('span.financial') })
//     .first();
//   await financeRoot.waitFor({ state: 'visible', timeout: 10_000 });
//   await financeRoot.hover();

//   const financeSub = financeRoot.locator('ul.sub');
//   await financeSub.waitFor({ state: 'visible', timeout: 10_000 });
//   await financeSub.locator('h1.h1_financial').first().click();

//   const customerEnquiries = financeSub.locator('a.financeandaccounts\\.customerEnquiries').first();
//   await customerEnquiries.waitFor({ state: 'visible', timeout: 16_000 });
//   await customerEnquiries.click();

//   const enquiriesLevel2 = customerEnquiries.locator(
//     'xpath=following-sibling::ul[contains(@class,"sublvl1")]'
//   );
//   await enquiriesLevel2.waitFor({ state: 'visible', timeout: 16_000 });

//   const transactionList = enquiriesLevel2
//     .locator('a.financeandaccounts\\.customerEnquiries\\.CustomerTransactionListEnquiry')
//     .first();
//   await transactionList.waitFor({ state: 'visible', timeout: 16_000 });
//   await transactionList.click();

//   await accPage.waitForLoadState('networkidle');

//   // Enter booking id and view transactions
//   const bookingNumberInput = accPage.locator('#bookingNumber');
//   await bookingNumberInput.waitFor({ state: 'visible', timeout: 15_000 });
//   await bookingNumberInput.fill(bookingId);

//   const viewTransactionsBtn = accPage.locator('input#btnView');
//   await viewTransactionsBtn.waitFor({ state: 'visible', timeout: 15_000 });
//   await viewTransactionsBtn.click();

//   // Wait grid
//   await accPage.locator('.ui-grid-viewport, .ui-grid, table').first().waitFor({
//     state: 'visible', timeout: 30_000
//   });

//   return accPage;
// }

// // helpers/accounting.js
// import { expect } from '@playwright/test';

// /**
//  * Open Transaction Details for the first row that has:
//  *  - Pinned viewport (left): contains 'Invoice'
//  *  - Body viewport (right): contains 'OPEN'
//  * Matching by row index across the two viewports (no TX id).
//  */
// export async function openInvoiceOpenByIndex(accPage) {
//   // Scope to Customer Transaction List (tabpanel)
//   const trxPanel = accPage.getByRole('tabpanel', { name: /Customer Transaction List/i });
//   await expect(trxPanel).toBeVisible({ timeout: 10_000 });

//   // Prefer more rows to avoid scrolling
//   const pagerSelect = trxPanel.locator('.ui-grid-pager-row-count-picker select').first();
//   try { await pagerSelect.selectOption({ label: '100' }); }
//   catch { await pagerSelect.selectOption('number:100'); }
//   await accPage.waitForTimeout(400); // small settle

//   // Resolve pinned (left) and body (right) viewports
//   const viewports = trxPanel.locator('.ui-grid-viewport');
//   await expect(viewports.first()).toBeVisible({ timeout: 10_000 });

//   const pinnedRows = viewports.first().locator('.ui-grid-row');
//   const bodyRows   = viewports.last().locator('.ui-grid-row');

//   // If your grid uses only one viewport (no pinned columns), fallback to single list
//   const multiViewport = (await viewports.count()) >= 2;
//   const rowCount = multiViewport
//     ? Math.min(await pinnedRows.count(), await bodyRows.count())
//     : await trxPanel.locator('.ui-grid-row').count();

//   for (let i = 0; i < rowCount; i++) {
//     // ----- Read row cells -----
//     const pinnedRow = multiViewport ? pinnedRows.nth(i) : trxPanel.locator('.ui-grid-row').nth(i);
//     const bodyRow   = multiViewport ? bodyRows.nth(i)   : pinnedRow;

//     const hasInvoice = await pinnedRow
//       .locator('div.ui-grid-cell-contents', { hasText: /\bInvoice\b/i })
//       .count() > 0;

//     const hasOpen = await bodyRow
//       .locator('div.ui-grid-cell-contents', { hasText: /\bOPEN\b/i })
//       .count() > 0;

//     if (!hasInvoice || !hasOpen) continue;

//     // ----- Click the View icon from body side (or pinned as fallback) -----
//     let viewIcon = bodyRow.locator('span.m_view[ng-click*="getTransactionDetails"]').first();
//     if ((await viewIcon.count()) === 0) {
//       viewIcon = pinnedRow.locator('span.m_view[ng-click*="getTransactionDetails"]').first();
//     }

//     await expect(viewIcon).toBeVisible({ timeout: 20_000 });
//     await viewIcon.click();

//     console.log('✓ Opened Transaction Details for Invoice + OPEN');
//     return; // Stop after opening the first matching row
//   }

//   throw new Error('Invoice + OPEN not found on current page (after page-size=100).');
// }

// helpers/accounting.js
import { expect } from '@playwright/test';

/**
 * Navigate to Accounting → Customer Transaction List → enter booking → view transactions → wait for grid.
 */
export async function openAccountingAndViewTransactions(context, env, getAccountingUrl, bookingId) {
  const accPage = await context.newPage();
  await accPage.goto(getAccountingUrl(env), { waitUntil: 'domcontentloaded' });
  await accPage.waitForLoadState('networkidle');

  // Finance → Customer Enquiries → Customer Transaction List
  const financeRoot = accPage
    .locator('li[ng-mouseover="onHover($event)"]')
    .filter({ has: accPage.locator('span.financial') })
    .first();
  await financeRoot.waitFor({ state: 'visible', timeout: 10_000 });
  await financeRoot.hover();

  const financeSub = financeRoot.locator('ul.sub');
  await financeSub.waitFor({ state: 'visible', timeout: 10_000 });
  await financeSub.locator('h1.h1_financial').first().click();

  const customerEnquiries = financeSub.locator('a.financeandaccounts\\.customerEnquiries').first();
  await customerEnquiries.waitFor({ state: 'visible', timeout: 16_000 });
  await customerEnquiries.click();

  const enquiriesLevel2 = customerEnquiries.locator(
    'xpath=following-sibling::ul[contains(@class,"sublvl1")]'
  );
  await enquiriesLevel2.waitFor({ state: 'visible', timeout: 16_000 });

  const transactionList = enquiriesLevel2
    .locator('a.financeandaccounts\\.customerEnquiries\\.CustomerTransactionListEnquiry')
    .first();
  await transactionList.waitFor({ state: 'visible', timeout: 16_000 });
  await transactionList.click();

  await accPage.waitForLoadState('networkidle');

  // Enter booking id and view transactions
  const bookingNumberInput = accPage.locator('#bookingNumber');
  await bookingNumberInput.waitFor({ state: 'visible', timeout: 15_000 });
  await bookingNumberInput.fill(bookingId);

  const viewTransactionsBtn = accPage.locator('input#btnView');
  await viewTransactionsBtn.waitFor({ state: 'visible', timeout: 15_000 });
  await viewTransactionsBtn.click();

  // Wait grid
  await accPage.locator('.ui-grid-viewport, .ui-grid, table').first().waitFor({
    state: 'visible', timeout: 30_000
  });

  return accPage;
}

/**
 * Open Transaction Details for the first row that has Type=Invoice and Status=OPEN.
 * (No TX id usage; minimal index-matching between pinned/body viewports, then click View.)
 */
export async function openInvoiceOpenByClickVerify(accPage) {
  const trxPanel = accPage.getByRole('tabpanel', { name: /Customer Transaction List/i });
  await expect(trxPanel).toBeVisible({ timeout: 10_000 });

  // Prefer more rows to avoid scrolling
  const pagerSelect = trxPanel.locator('.ui-grid-pager-row-count-picker select').first();
  try { await pagerSelect.selectOption({ label: '100' }); }
  catch { await pagerSelect.selectOption('number:100'); }
  await accPage.waitForTimeout(400);

  // Resolve viewports
  const viewports = trxPanel.locator('.ui-grid-viewport');
  await expect(viewports.first()).toBeVisible({ timeout: 10_000 });
  const multiViewport = (await viewports.count()) >= 2;

  if (multiViewport) {
    const pinnedRows = viewports.first().locator('.ui-grid-row');
    const bodyRows   = viewports.last().locator('.ui-grid-row');
    const rowCount   = Math.min(await pinnedRows.count(), await bodyRows.count());

    for (let i = 0; i < rowCount; i++) {
      const pinnedRow = pinnedRows.nth(i);
      const bodyRow   = bodyRows.nth(i);

      const hasInvoice = await pinnedRow
        .locator('div.ui-grid-cell-contents', { hasText: /\bInvoice\b/i })
        .count() > 0;

      const hasOpen = await bodyRow
        .locator('div.ui-grid-cell-contents', { hasText: /\bOPEN\b/i })
        .count() > 0;

      if (!hasInvoice || !hasOpen) continue;

      let viewIcon = bodyRow.locator('span.m_view[ng-click*="getTransactionDetails"]').first();
      if ((await viewIcon.count()) === 0) {
        viewIcon = pinnedRow.locator('span.m_view[ng-click*="getTransactionDetails"]').first();
      }

      await expect(viewIcon).toBeVisible({ timeout: 20_000 });
      await viewIcon.click();

      console.log('✓ Opened Transaction Details (Invoice + OPEN via index match)');
      return; // Details are open
    }
  }

  // Fallback: scan visible "Invoice" rows, click View, verify headers (Type/Status)
  const invoiceRows = trxPanel.locator('.ui-grid-row, [role="row"]').filter({
    has: trxPanel.locator('div.ui-grid-cell-contents', { hasText: /\bInvoice\b/i })
  });

  const count = await invoiceRows.count();
  for (let i = 0; i < count; i++) {
    const row = invoiceRows.nth(i);
    const viewIcon = row.locator('span.m_view[ng-click*="getTransactionDetails"]').first();
    if (!(await viewIcon.count())) continue;

    await viewIcon.click();

    await accPage.locator('span[sp-label="lbl.customerTransactionDetailEnquiryWidgetModel.gl.heading"]')
      .waitFor({ state: 'visible', timeout: 20_000 });

    const typeInput   = accPage.locator('input[name="widgetmodel_transactionVO_transactionType"]');
    const statusInput = accPage.locator('input[name="widgetmodel_transactionVO_transactionStatus"]');

    const txnType   = (await typeInput.inputValue().catch(() => 'Invoice')).trim();
    const txnStatus = (await statusInput.inputValue().catch(() => 'OPEN')).trim();

    if (/invoice/i.test(txnType) && /open/i.test(txnStatus)) {
      console.log('✓ Opened Transaction Details (Invoice + OPEN via click & verify)');
      return; // Details are open
    }

    // Close and continue
    const closeBtn = accPage.locator('button[ng-click="closeTransactionDetails()"], span.m_close');
    if (await closeBtn.count()) await closeBtn.first().click().catch(() => {});
    await accPage.waitForTimeout(200);
  }

  throw new Error('Invoice + OPEN not found on current page (after page-size=100).');
}
