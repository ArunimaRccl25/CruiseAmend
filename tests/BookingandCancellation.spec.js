
// // spec.js — Playwright test for Cruise Amendment with STANDARD validation (structure + balanced) + Enhanced Excel reporting
// import { test, expect } from '@playwright/test';
// import { ensureAuth } from '../helpers/auth.js';
// import dotenv from 'dotenv';
// import fs from 'fs';
// import * as XLSX from 'xlsx';

// dotenv.config();

// /* -------------------------
//    Environment configuration
//    ------------------------- */

// const envConfig = {
//   sit1: { host: 'https://sit1.royalx.rccl.com', versions: { selling: '7.0.307', accounting: '7.0.307' } },
//   sit2: { host: 'https://sit2.royalx.rccl.com', versions: { selling: '7.0.307', accounting: '7.0.307' } },
//   staging2: { host: 'https://staging2.royalx.rccl.com', versions: { selling: '7.0.307', accounting: '7.0.307' } },
// };

// function getSellingUrl(env) {
//   const cfg = envConfig[env] || envConfig.staging2;
//   return `${cfg.host}/iTravel/shopping/static/${cfg.versions.selling}/en_US/A5/pages/peacoc-index.html#/`;
// }

// function getAccountingUrl(env) {
//   const cfg = envConfig[env] || envConfig.staging2;
//   return `${cfg.host}/iTravel/production/static/${cfg.versions.accounting}/en_US/base/pages/index.html`;
// }

// const bookingIdsByEnv = {
//   sit1: ['AB542A', 'A49N22', 'G22276', 'AA5S22', 'BHA2A2'],
//   sit2: ['10030288'], // set your Cruise booking ids here
//   staging2: ['10000461', '10008790'],
// };

// /* -----------------------------------
//    Logger helpers (console/terminal)
//    ----------------------------------- */
// function ts() { return new Date().toISOString(); }
// function action(msg)  { console.log(`🟧 [ACTION ${ts()}] ${msg}`); }
// function info(msg)    { console.log(`ℹ️ [INFO  ${ts()}] ${msg}`); }
// function success(msg) { console.log(`✅ [PASS  ${ts()}] ${msg}`); }
// function failure(msg) { console.error(`❌ [FAIL  ${ts()}] ${msg}`); }
// async function logJSON({ testInfo, name, obj }) {
//   const text = JSON.stringify(obj, null, 2);
//   console.log(`📄 [JSON  ${ts()}] ${name}:\n${text}`);
//   if (testInfo) {
//     await testInfo.attach(`${name}.json`, { body: Buffer.from(text, 'utf8'), contentType: 'application/json' });
//   }
// }

// /* -----------------------------------
//    Enhanced Excel reporter (inline)
//    ----------------------------------- */

// const EXCEL_FILE = process.env.VALIDATION_XLSX || 'Accounting_Validation.xlsx';

// // Summary with "Test Name" heading + rows per case
// const SHEET_SUMMARY     = 'Test-Accounting Validation';
// const SHEET_GL_AMEND    = 'GL Dissection — Amendment';
// const SHEET_GL_CANCEL   = 'GL Dissection — Cancellation';
// const SHEET_AUDIT_AMEND = 'Audit — Amendment';
// const SHEET_AUDIT_CANCEL= 'Audit — After Cancellation';

// const SUMMARY_HEADERS = [
//   'Test Name',           // Heading merged across
//   'Case',                // "Amendment" | "After Cancellation"
//   'Env', 'Product', 'Scenario',
//   'Booking ID', 'Location', 'Currency', '',
//   'Amended Item Name',
//   'Pre-req',
//   'Expected Outcome', 'Actual Outcome',
//   'Status', 'Reason',
//   'Totals DR', 'Totals CR', 'Balanced',
//   'TxId',
//   'Timestamp'
// ];

// const GL_HEADERS = ['Test Name', 'Case', 'DR/CR', 'Account (raw)', 'Amount (text)', 'Amount (num)'];
// const AUDIT_HEADERS = [
//   'Test Name', 'Case',
//   'Journal Date', 'Posted By', 'Date Posted', 'Time Posted',
//   'Posted Location IP', 'Period'
// ];

// function ensureWorkbook() {
//   let wb;
//   if (fs.existsSync(EXCEL_FILE)) {
//     const buf = fs.readFileSync(EXCEL_FILE);
//     wb = XLSX.read(buf, { type: 'buffer' });
//   } else {
//     wb = XLSX.utils.book_new();
//   }
//   function ensureSheet(name, headers) {
//     if (!wb.Sheets[name]) {
//       const ws = XLSX.utils.aoa_to_sheet([headers]);
//       XLSX.utils.book_append_sheet(wb, ws, name);
//     }
//   }
//   ensureSheet(SHEET_SUMMARY, SUMMARY_HEADERS);
//   ensureSheet(SHEET_GL_AMEND, GL_HEADERS);
//   ensureSheet(SHEET_GL_CANCEL, GL_HEADERS);
//   ensureSheet(SHEET_AUDIT_AMEND, AUDIT_HEADERS);
//   ensureSheet(SHEET_AUDIT_CANCEL, AUDIT_HEADERS);
//   return wb;
// }

// function addSummaryHeading(wb, testName) {
//   const ws = wb.Sheets[SHEET_SUMMARY];
//   const data = XLSX.utils.sheet_to_json(ws, { header: 1 });
//   const headingRow = [testName];
//   while (headingRow.length < SUMMARY_HEADERS.length) headingRow.push('');
//   const newRows = [headingRow, SUMMARY_HEADERS, ...data.slice(1)];
//   wb.Sheets[SHEET_SUMMARY] = XLSX.utils.aoa_to_sheet(newRows);

//   const merges = wb.Sheets[SHEET_SUMMARY]['!merges'] || [];
//   merges.push({ s: { r: 0, c: 0 }, e: { r: 0, c: SUMMARY_HEADERS.length - 1 } });
//   wb.Sheets[SHEET_SUMMARY]['!merges'] = merges;
// }

// function appendSummaryRow({
//   wb,
//   testName,
//   caseName,
//   envName,
//   product,
//   scenario,
//   bookingId,
//   location,
//   currency,
//   userRole,
//   amendedItemName,
//   preReq,
//   expected,
//   actual,
//   status,
//   reason,
//   totalsDR,
//   totalsCR,
//   balanced,
//   txId
// }) {
//   const ws = wb.Sheets[SHEET_SUMMARY];
//   const existing = XLSX.utils.sheet_to_json(ws, { header: 1 });
//   const row = [
//     testName, caseName, envName, product, scenario,
//     bookingId, location, currency, userRole,
//     amendedItemName || '',
//     Array.isArray(preReq) ? preReq.join(' | ') : (preReq || ''),
//     expected || '',
//     actual || '',
//     status || '',
//     reason || '',
//     typeof totalsDR === 'number' ? totalsDR : '',
//     typeof totalsCR === 'number' ? totalsCR : '',
//     balanced ? 'YES' : 'NO',
//     txId || '',
//     new Date().toISOString()
//   ];
//   existing.push(row);
//   wb.Sheets[SHEET_SUMMARY] = XLSX.utils.aoa_to_sheet(existing);
// }

// function appendGlRows({ wb, testName, caseName, glLines, targetSheet }) {
//   const ws = wb.Sheets[targetSheet];
//   const existing = XLSX.utils.sheet_to_json(ws, { header: 1 });
//   glLines.forEach(l => existing.push([testName, caseName, l.drcr, l.accountName, l.amountText, l.amount]));
//   wb.Sheets[targetSheet] = XLSX.utils.aoa_to_sheet(existing);
// }

// function appendAuditRow({ wb, testName, caseName, audit, targetSheet }) {
//   const ws = wb.Sheets[targetSheet];
//   const existing = XLSX.utils.sheet_to_json(ws, { header: 1 });
//   existing.push([
//     testName, caseName,
//     audit?.journalDate || '',
//     audit?.postedBy || '',
//     audit?.datePosted || '',
//     audit?.timePosted || '',
//     audit?.postedLocationIP || '',
//     audit?.transactionPeriod || ''
//   ]);
//   wb.Sheets[targetSheet] = XLSX.utils.aoa_to_sheet(existing);
// }

// function saveWorkbook(wb) {
//   XLSX.writeFile(wb, EXCEL_FILE, { bookType: 'xlsx' });
// }

// /* -----------------------------------
//    GL helpers + STANDARD validation
//    ----------------------------------- */

// const AMOUNT_TOLERANCE = Number(process.env.AMOUNT_TOLERANCE ?? 0.01);
// const VALIDATION_LEVEL = (process.env.VALIDATION_LEVEL || 'standard').toLowerCase(); // 'minimal' | 'standard' | 'strict'

// // You can tune these patterns if your GL UI uses different labels for cruise revenue/AR.
// const REVENUE_REGEX = new RegExp(process.env.CRUISE_REVENUE_REGEX || 'Travel\\s*Control', 'i');
// const AR_REGEX      = new RegExp(process.env.CRUISE_AR_REGEX || 'Customer\\s*Account|R,\\s*Arjun', 'i');

// // // Fallback name patterns (tune as needed)
// // const TRAVEL_REGEX   = new RegExp(process.env.CRUISE_TRAVEL_REGEX   || 'Travel\\s*Control', 'i');
// // const CUSTOMER_REGEX = new RegExp(process.env.CRUISE_CUSTOMER_REGEX || 'Customer\\s*Account|R,\\s*Arjun', 'i');



// function hasPattern(lines, regex, dc /* 'DR' | 'CR' | undefined */) {
//   return lines.some(l => regex.test(l.accountName) && (!dc || l.drcr === dc));
// }

// function totalByPattern(lines, regex, dc /* optional */) {
//   return lines
//     .filter(l => regex.test(l.accountName) && (!dc || l.drcr === dc))
//     .reduce((s, l) => s + (Number(l.amount) || 0), 0);
// }

// function approxEqual(a, b, tol = AMOUNT_TOLERANCE) {
//   const na = Number(a), nb = Number(b);
//   if (Number.isNaN(na) || Number.isNaN(nb)) return false;
//   return Math.abs(na - nb) <= tol;
// }

// async function openInvoiceOpenByClickVerify(accPage) {
//   action('Locate "Customer Transaction List" panel');
//   const trxPanel = accPage.getByRole('tabpanel', { name: /Customer Transaction List/i });
//   await expect(trxPanel).toBeVisible({ timeout: 10_000 });

//   info('Search for row with "Invoice" + "OPEN"');
//   const invoiceOpenRow = trxPanel
//     .locator('.ui-grid-row, [role="row"]')
//     .filter({ has: trxPanel.locator('div.ui-grid-cell-contents', { hasText: 'Invoice' }) })
//     .filter({ has: trxPanel.locator('div.ui-grid-cell-contents', { hasText: 'OPEN' }) });

//   const viewports = trxPanel.locator('.ui-grid-viewport');

//   async function tryScrollSearch() {
//     await expect(viewports.first()).toBeVisible({ timeout: 10_000 });
//     await viewports.evaluateAll(els => els.forEach(el => (el.scrollTop = 0)));
//     if (await invoiceOpenRow.count() > 0) return true;
//     for (let i = 0; i < 30; i++) {
//       await viewports.evaluateAll(els =>
//         els.forEach(el => (el.scrollTop = Math.min(el.scrollTop + 800, el.scrollHeight)))
//       );
//       await accPage.waitForTimeout(150);
//       if (await invoiceOpenRow.count() > 0) return true;
//     }
//     return (await invoiceOpenRow.count()) > 0;
//   }

//   if (!(await tryScrollSearch())) {
//     info('Set pager to 100 within CTL panel and retry search');
//     const pagerSelect = trxPanel.locator('.ui-grid-pager-panel:not(.ng-hide) .ui-grid-pager-row-count-picker select').first();
//     await pagerSelect.scrollIntoViewIfNeeded();
//     await expect(pagerSelect).toBeVisible({ timeout: 10_000 });
//     try { await pagerSelect.selectOption({ label: '100' }); } catch { await pagerSelect.selectOption('number:100'); }
//     await accPage.waitForTimeout(300);

//     if (!(await tryScrollSearch())) {
//       info('Paginate next until found or pagination exhausted');
//       const nextBtn = trxPanel.locator('.ui-grid-pager-next');
//       for (let i = 0; i < 50; i++) {
//         if ((await nextBtn.count()) === 0 || (await nextBtn.getAttribute('disabled')) !== null) break;
//         await nextBtn.click();
//         await accPage.waitForTimeout(350);
//         if (await tryScrollSearch()) break;
//       }
//     }
//   }
//   // 4) Interact with the row once found
// // await expect(invoiceOpenRow.first()).toBeVisible({ timeout: 30_000 });
//   const invoiceOpen = accPage.locator('.ui-grid-row, [role="row"]').filter({
//     has: accPage.locator('div.ui-grid-cell-contents', { hasText: 'Invoice' }),
//   }).filter({
//     has: accPage.locator('div.ui-grid-cell-contents', { hasText: 'OPEN' }),
//   }).first();

//   await expect(invoiceOpen).toBeVisible({ timeout: 30_000 });
// const viewIcon = invoiceOpen
//   .first()
//   .locator('span.m_view[ng-click*="getTransactionDetails"]')
//   .first();

// // await expect(invoiceOpenRowAfterCancel).toBeVisible({ timeout: 30_000 });

// // Open "View Transaction Details" on that row
// const viewIconOpenAfterCancel = invoiceOpen.locator(
//   'span.m_view.ng-scope[ng-click*="getTransactionDetails"]'
// ).first();

// await expect(viewIconOpenAfterCancel).toBeVisible({ timeout: 20_000 });
// await viewIconOpenAfterCancel.click();
//   // const targetRow = invoiceOpenRow.first();
//   // await expect(targetRow).toBeVisible({ timeout: 30_000 });

//   // action('Click "View Transaction Details" on Invoice+OPEN row');
//   // const viewIcon = targetRow.locator('span.m_view[ng-click*="getTransactionDetails"]').first();
//   // await expect(viewIcon).toBeVisible({ timeout: 20_000 });
//   // await viewIcon.click();

//   let txId = null;
//   try {
//     const txIdInput = accPage.locator('input[name="widgetmodel_transactionVO_transactionId"]');
//     if (await txIdInput.count()) {
//       const val = await txIdInput.inputValue();
//       txId = (val || '').trim() || null;
//       info(`Transaction ID: ${txId}`);
//     }
//   } catch { /* ignore */ }

//   success('Opened Transaction Details for Invoice+OPEN');
//   return txId;
// }

// const round2 = (n) => Math.round(n * 100);

// async function parseGl(accPage) {
//   action('Parse GL lines from Transaction Details');
//   const glRows = accPage.locator('div[ng-repeat="glAcc in glAccountList"] div[ng-if="glAcc.glAccId1 != null"] dl.two_dl');
//   await glRows.first().waitFor({ state: 'visible', timeout: 20_000 });

//   const lines = [];
//   for (let i = 0; i < await glRows.count(); i++) {
//     const row = glRows.nth(i);
//     const name = (await row.locator('dt.auto_height.wid_70 input.text-small').inputValue()).trim();
//     const amountText = (await row.locator('dt.auto_height.wid_30 input.text-small').inputValue()).trim();
//     const amount = parseFloat(amountText.replace(/,/g, ''));
//     const drcr = name.toUpperCase().startsWith('DR') ? 'DR'
//                : name.toUpperCase().startsWith('CR') ? 'CR'
//                : 'UNK';
//     lines.push({ accountName: name, drcr, amountText, amount });
//   }

//   const totalDR = lines.filter(l => l.drcr === 'DR').reduce((s, l) => s + l.amount, 0);
//   const totalCR = lines.filter(l => l.drcr === 'CR').reduce((s, l) => s + l.amount, 0);
//   const balanced = round2(totalDR) === round2(totalCR);

//   const audit = {
//     journalDate: await accPage.locator('input[name="widgetmodel_transactionVO_txnDateFormat"]').inputValue(),
//     datePosted:  await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_datePosted"]').inputValue(),
//     timePosted:  await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_timePosted"]').inputValue(),
//     postedBy:    await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_postedBy"]').inputValue(),
//     postedLocationIP: await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_postedLocation"]').inputValue(),
//     transactionPeriod: await accPage.locator('input[name="widgetmodel_transactionVO_txnPeriod"]').inputValue(),
//   };

//   await logJSON({ testInfo: null, name: 'GL-Lines', obj: lines });
//   info(`Totals → DR: ${totalDR.toFixed(2)} | CR: ${totalCR.toFixed(2)} | Balanced: ${balanced ? 'YES' : 'NO'}`);

//   return { lines, totals: { totalDR, totalCR }, audit, balanced };
// }

// /**
//  * STANDARD validator for Cruise:
//  * Minimal: Invoice+OPEN exists & GL balanced
//  * Standard: + Revenue (CR) present & AR (DR) present for Amendment, with amounts matching within tolerance.
//  *           For After Cancellation: Revenue (DR) & AR (CR) present, amounts match within tolerance.
//  * Strict (optional): can be wired to exact GL codes/amounts.
//  */
// async function validateAccountingCase({
//   accPage, testInfo, input, caseName,
//   preReqList = [],
//   expectedStr = 'Invoice + OPEN present; GL DR equals GL CR (balanced)'
// }) {
//   // 1) Find row and open details
//   let txId = null;
//   try {
//     txId = await openInvoiceOpenByClickVerify(accPage);
//   } catch (e) {
//     const actualStr = 'Invoice + OPEN NOT FOUND; GL N/A';
//     const status = 'FAILED';
//     const reason = 'Required row not found: Invoice + OPEN';

//     failure(`[${caseName}] ${reason}`);

//     let wb = ensureWorkbook();
//     addSummaryHeading(wb, testInfo.title);
//     appendSummaryRow({
//       wb,
//       testName: testInfo.title,
//       caseName,
//       envName: input.envName,
//       product: input.product,
//       scenario: input.scenario,
//       bookingId: input.bookingId,
//       location: input.location,
//       currency: input.currency,
//       // userRole: input.userRole,
//       amendedItemName: input.amendedItemName,
//       preReq: preReqList,
//       expected: expectedStr,
//       actual: actualStr,
//       status,
//       reason,
//       totalsDR: '',
//       totalsCR: '',
//       balanced: false,
//       txId: null
//     });
//     saveWorkbook(wb);

//     await logJSON({ testInfo, name: `Reason-${caseName}`, obj: { error: reason, input } });
//     throw e;
//   }

//   // 2) Parse GL and compute Actual
//   const gl = await parseGl(accPage);
//   let actualStr = gl.balanced
//     ? 'Invoice + OPEN present; GL DR equals GL CR (balanced)'
//     : `Invoice + OPEN present; GL DR=${gl.totals.totalDR}, CR=${gl.totals.totalCR}, Balanced=FALSE`;

//   let status = gl.balanced ? 'PASSED' : 'FAILED';
//   let reason = gl.balanced ? '' : `GL not balanced: DR=${gl.totals.totalDR}, CR=${gl.totals.totalCR}`;

//   // 3) STANDARD checks: structure presence + amounts match
//   if (VALIDATION_LEVEL !== 'minimal') {
//     if (caseName === 'Amendment') {
//       const revenueCRPresent = hasPattern(gl.lines, REVENUE_REGEX, 'CR');
//       const arDRPresent      = hasPattern(gl.lines, AR_REGEX, 'DR');
//       const revenueCRTotal   = totalByPattern(gl.lines, REVENUE_REGEX, 'CR');
//       const arDRTotal        = totalByPattern(gl.lines, AR_REGEX, 'DR');

//       const amountsMatch = approxEqual(revenueCRTotal, arDRTotal, AMOUNT_TOLERANCE);

//       if (!revenueCRPresent || !arDRPresent || !amountsMatch) {
//         status = 'FAILED';
//         const missing = [
//           !revenueCRPresent ? 'Revenue (CR)' : null,
//           !arDRPresent ? 'AR (DR)' : null
//         ].filter(Boolean).join(', ');
//         const structureIssue = missing ? `Missing expected lines: ${missing}` : '';
//         const amountIssue = !amountsMatch ? `Revenue(CR) ${revenueCRTotal} vs AR(DR) ${arDRTotal} differ > tol ${AMOUNT_TOLERANCE}` : '';
//         reason = [structureIssue, amountIssue].filter(Boolean).join(' | ');
//         actualStr += ` | Structure=${revenueCRPresent && arDRPresent ? 'OK' : 'INVALID'} | AmountsMatch=${amountsMatch ? 'YES' : 'NO'}`;
//       }
//     } else if (caseName === 'After Cancellation') {
//       const revenueDRPresent = hasPattern(gl.lines, REVENUE_REGEX, 'DR');
//       const arCRPresent      = hasPattern(gl.lines, AR_REGEX, 'CR');
//       const revenueDRTotal   = totalByPattern(gl.lines, REVENUE_REGEX, 'DR');
//       const arCRTotal        = totalByPattern(gl.lines, AR_REGEX, 'CR');

//       const amountsMatch = approxEqual(revenueDRTotal, arCRTotal, AMOUNT_TOLERANCE);

//       if (!revenueDRPresent || !arCRPresent || !amountsMatch) {
//         status = 'FAILED';
//         const missing = [
//           !revenueDRPresent ? 'Travel Control Account (DR)' : null,
//           !arCRPresent ? 'Customer Account (CR)' : null
//         ].filter(Boolean).join(', ');
//         const structureIssue = missing ? `Missing expected lines: ${missing}` : '';
//         const amountIssue = !amountsMatch ? `Travel Control Account (DR) ${revenueDRTotal} vs Customer Account (CR) ${arCRTotal} differ > tol ${AMOUNT_TOLERANCE}` : '';
//         reason = [structureIssue, amountIssue].filter(Boolean).join(' | ');
//         actualStr += ` | Structure=${revenueDRPresent && arCRPresent ? 'OK' : 'INVALID'} | AmountsMatch=${amountsMatch ? 'YES' : 'NO'}`;
//       }
//     }
//   }

//   (status === 'PASSED' ? success : failure)(`[${caseName}] ${status}${reason ? ' — ' + reason : ''}`);

//   // 4) Excel writes: Summary + GL lines + Audit (separate tabs)
//   let wb = ensureWorkbook();
//   addSummaryHeading(wb, testInfo.title);
//   appendSummaryRow({
//     wb,
//     testName: testInfo.title,
//     caseName,
//     envName: input.envName,
//     product: input.product,
//     scenario: input.scenario,
//     bookingId: input.bookingId,
//     location: input.location,
//     currency: input.currency,
//     // userRole: input.userRole,
//     amendedItemName: input.amendedItemName,
//     preReq: preReqList,
//     expected: expectedStr,
//     actual: actualStr,
//     status,
//     reason,
//     totalsDR: gl.totals.totalDR,
//     totalsCR: gl.totals.totalCR,
//     balanced: gl.balanced,
//     txId
//   });

//   const glSheet   = caseName === 'Amendment' ? SHEET_GL_AMEND    : SHEET_GL_CANCEL;
//   const auditSheet= caseName === 'Amendment' ? SHEET_AUDIT_AMEND : SHEET_AUDIT_CANCEL;

//   appendGlRows({ wb, testName: testInfo.title, caseName, glLines: gl.lines, targetSheet: glSheet });
//   appendAuditRow({ wb, testName: testInfo.title, caseName, audit: gl.audit, targetSheet: auditSheet });
//   saveWorkbook(wb);

//   await logJSON({
//     testInfo,
//     name: `GL-${caseName}`,
//     obj: { txId, gl, input, expectedStr, actualStr, status, reason }
//   });

//   if (status !== 'PASSED') {
//     throw new Error(reason || `${caseName} validation failed`);
//   }
// }

// /* -----------------------------------
//    Playwright test (CRUISE AMENDMENT)
//    ----------------------------------- */

// // test('Cruise Amendment → Accounting GL validation (Amendment & After Cancellation)', async ({ page }, testInfo) => {
// //   const env = (process.env.TEST_ENV || 'sit2').toLowerCase();
// //   action(`Start CRUISE AMENDMENT test in env: ${env}`);

// //   // 1) Login
// //   await ensureAuth(page, env);

// //   // 2) Open Selling App (if your env needs an explicit dashboard jump, add it here)
// //   action('Open Selling App');
// //   const sellingAppTile = page.locator('div.widget-item_name:has-text("Selling App")');
// //   try {
// //     await expect(sellingAppTile).toBeVisible({ timeout: 15000 });
// //     const [sellingAppPage] = await Promise.all([
// //       page.context().waitForEvent('page'),
// //       sellingAppTile.click(),
//     // ]);

//     // info(`Selling App URL: ${sellingAppPage.url()}`);
// test('Retrieve Booking → Amend Hotel (Cash) → Cancel amended → Accounting → GL validation', async ({ page }, testInfo) => {
//   const env = (process.env.TEST_ENV || 'sit2').toLowerCase();
//   await ensureAuth(page, env);

//   // Optional: SIT1 dashboard jump
//   if (env === 'sit1') {
//     const dashboard = process.env.SIT1_DASHBOARD_URL;
//     await page.goto(dashboard);
//     await page.waitForResponse(r => r.url().includes('suppliermanifestUrl') && r.ok());
//   }

//   // Open Selling App (new tab)
//   const sellingAppTile = page.locator('div.widget-item_name:has-text("Selling App")');
//   await expect(sellingAppTile).toBeVisible();
//   const [sellingAppPage] = await Promise.all([
//     page.context().waitForEvent('page'),
//     sellingAppTile.click(),
//   ]);
//     // 3) Retrieve Bookings (Cruise booking)
//     const retrieveTab = sellingAppPage.getByRole('tab', { name: /Retrieve\s*Bookings/i });
//     if (await retrieveTab.count()) {
//       action('Click "Retrieve Bookings" tab');
//       await retrieveTab.first().click();
//     }

//     const envBookings = bookingIdsByEnv[env] || [];
//     if (!envBookings.length) throw new Error(`No booking IDs configured for env: ${env}`);
//     const bookingId = envBookings[0];
//     info(`Using booking ID: ${bookingId}`);

//     const bookingIdInput = sellingAppPage.locator('input[placeholder="Booking Ref No/CartID"]');
//     await expect(bookingIdInput).toBeVisible({ timeout: 150000 });
//     await bookingIdInput.fill(bookingId);
//     const searchButton = sellingAppPage.getByRole('button', { name: 'Search' });
//     await Promise.all([
//       sellingAppPage.waitForResponse(r => r.url().includes('bookingConfirmationPageV1.html') && r.ok()),
//       searchButton.click(),
//     ]);

//     // 4) Perform Cruise Amendment (adapt to your UI)
//     action('Perform Cruise Amendment (adjust fares/taxes/penalties as per scenario)');
//     // TODO: Add Cruise-specific amendment steps here.
//       // Add Item → Hotel
//   await sellingAppPage.locator('span[sp-label="label.bookingConfirmation.button.addItem"]').click();
//   await sellingAppPage.locator('span.width_100_imp.mar_0.no-border.ng-binding').filter({ hasText: 'Hotel' }).first().waitFor({ state: 'visible', timeout: 60000 });
//   await sellingAppPage.locator('span.width_100_imp.mar_0.no-border.ng-binding', { hasText: 'Hotel' }).first().click();

//   // Location
//   const locationsByEnv = { sit1: 'New York', sit2: 'Miami', staging2: 'Miami' };
//   const targetLocation = (process.env.TEST_LOCATION?.trim()) || locationsByEnv[env];
//   const locationInput = sellingAppPage.locator('#htl_location');
//   await expect(locationInput).toBeVisible({ timeout: 10000 });
//   await locationInput.fill(targetLocation);
//   const popupId = await locationInput.getAttribute('aria-owns');
//   let listbox;
//   if (popupId) {
//     listbox = sellingAppPage.locator(`#${popupId}`);
//     await listbox.waitFor({ state: 'visible', timeout: 30000 });
//   } else {
//     listbox = sellingAppPage.locator('ul[role="listbox"][aria-hidden="false"]').first();
//     await expect(listbox).toBeVisible({ timeout: 30000 });
//   }
//   const matchingSuggestion = listbox.locator('li', { hasText: new RegExp(targetLocation, 'i') }).first();
//   if (await matchingSuggestion.count()) await matchingSuggestion.click();
//   else await listbox.locator('li').first().click();
//   const searchBtn = sellingAppPage.locator('button[sp-label="label.hotel.Search"]');
//   await expect(searchBtn).toBeEnabled({ timeout: 15000 });
//   await searchBtn.click();

//   // Book first hotel result
//   const bookButton = sellingAppPage.locator('button.btn.btn-default.btn-orange.right.mar_b_10.ng-scope').first();
//   await expect(bookButton).toBeVisible({ timeout: 20000 });
//   await bookButton.click();

//   // Capture amended item (name/code)
//   const amendedItem = await sellingAppPage.evaluate(() => {
//     const name = document.querySelector('span.tiltletext_01.dblack.fz14.dot-view.width_100.left.ng-binding')?.innerText;
//     const code = document.querySelector('div.gray.fz14.ng-binding')?.innerText;
//     return { name: name || 'Unknown', code: code || 'Unknown', type: 'Hotel' };
//   });
//   await fs.promises.writeFile('amendedItems.json', JSON.stringify(amendedItem), 'utf8');

//   // Passenger & payment (Cash)
//   const continueButton = sellingAppPage.locator('button[ng-click="submitPassForAddItem()"]');
//   await expect(continueButton).toBeVisible({ timeout: 19000 });
//   await continueButton.click();

//   const saveAndContinueBtn = sellingAppPage.locator('button.btn.btn-orange.ga-nbcpi__saveandcontinue-btn');
//   await expect(saveAndContinueBtn).toBeVisible({ timeout: 19000 });
//   await expect(saveAndContinueBtn).toBeEnabled({ timeout: 19000 });
//   await saveAndContinueBtn.click();

//   const proceedToBookingBtn = sellingAppPage.locator('button[sp-label="label.additemrevisionsummary.ProceedToBooking"]');
//   const proceedInconsistencyBtn = sellingAppPage.locator('button[sp-label="label.bookingConfirmation.SkipInconsistencyPopup"]');
//   try {
//     await proceedToBookingBtn.waitFor({ state: 'visible', timeout: 6000 });
//     await expect(proceedToBookingBtn).toBeEnabled();
//     await proceedToBookingBtn.click();
//   } catch {
//     await proceedInconsistencyBtn.waitFor({ state: 'visible', timeout: 30000 });
//     await expect(proceedInconsistencyBtn).toBeEnabled();
//     await proceedInconsistencyBtn.click();
//     await expect(proceedToBookingBtn).toBeVisible({ timeout: 60000 });
//     await proceedToBookingBtn.click();
//   }

//   // Payment page
//   const paymentHeader = sellingAppPage.locator('h5[sp-label="label.Form.of.Payment"]');
//   try {
//     await paymentHeader.waitFor({ state: 'visible', timeout: 6000 });
//     const cashOption = sellingAppPage.getByRole('link', { name: /^Cash$/ }).first();
//     await expect(cashOption).toBeVisible({ timeout: 15000 });
//     await cashOption.click();

//     const addButton = sellingAppPage.locator('button[ng-click="handleAddFromPopup()"]');
//     await expect(addButton).toBeVisible({ timeout: 15000 });
//     await addButton.click();

//     const addPaymentBtn = sellingAppPage.locator('button[ng-click="addOrUpdatePayment(\'CA\')"]');
//     await addPaymentBtn.waitFor({ state: 'visible', timeout: 15000 });
//     await addPaymentBtn.click();

//     const removePaymentLink = sellingAppPage.locator(
//       'div:has(span:has-text("Payment Card")) a.clse.ng-scope[title="Remove Payment"]'
//     ).first();
//     if (await removePaymentLink.isVisible()) await removePaymentLink.click();

//     const proceedBookingBtn = sellingAppPage.locator('button.ga-nbcpyi__proceedbooking-btn');
//     await expect(proceedBookingBtn).toBeVisible({ timeout: 15000 });
//     await expect(proceedBookingBtn).toBeEnabled({ timeout: 15000 });
//     await proceedBookingBtn.click();

//     const confirmPopupBtn = sellingAppPage.locator('button[ng-click="confirmOverPayment()"]');
//     try { await confirmPopupBtn.waitFor({ state: 'visible', timeout: 10000 }); await confirmPopupBtn.click(); } catch {}
//   } catch {
//     console.log('⚠ Payment page not detected, skipping payment flow');
//   }

//     // For now, proceed to "Confirm & Exit" to reach accounting validation.

//     // Confirm & Exit
//     const confirmExitBtn = sellingAppPage.locator('span[sp-label="label.bookingConfirmation.lastbuttons.confirmExit"]');
//     await confirmExitBtn.waitFor({ state: 'visible', timeout: 160000 });
//     await confirmExitBtn.click();
//     await sellingAppPage.waitForLoadState('networkidle');

//     // Build input model (include location if available via UI; otherwise use TEST_LOCATION)
//     const retrieveId = bookingId;
//     // const targetLocation = (process.env.TEST_LOCATION?.trim()) || 'Miami';
//     const amendedItemName = 'z'; // If UI exposes the cruise product name, capture and set here

//     const input = {
//       envName: env,
//       product: 'Cruise Amendment',
//       scenario: 'Amend + Confirm & Exit',
//       bookingId: retrieveId,
//       location: targetLocation,
//       currency: process.env.CURRENCY || 'USD',
//       userRole: process.env.USER_ROLE || 'finance',
//       amendedItemName
//     };

//     await logJSON({ testInfo, name: 'Input', obj: input });

//     /* -------------------------------
//        Accounting: Amendment GL
//        ------------------------------- */
//     await test.step('Accounting: GL validation (Amendment)', async () => {
//       const accountingUrl = getAccountingUrl(env);
//       action('Open Finance & Accounting');
//       const accPage = await sellingAppPage.context().newPage();
//       await accPage.goto(accountingUrl, { waitUntil: 'domcontentloaded' });
//       await accPage.waitForLoadState('networkidle');

//       // Finance → Customer Enquiries → Customer Transaction List
//       action('Navigate to Customer Transaction List');
//       const financeRoot = accPage.locator('li[ng-mouseover="onHover($event)"]').filter({ has: accPage.locator('span.financial') }).first();
//       await expect(financeRoot).toBeVisible({ timeout: 10_000 });
//       await financeRoot.hover();

//       const financeSub = financeRoot.locator('ul.sub');
//       await expect(financeSub).toBeVisible({ timeout: 10_000 });
//       await financeSub.locator('h1.h1_financial').first().click();

//       const customerEnquiries = financeSub.locator('a.financeandaccounts\\.customerEnquiries').first();
//       await expect(customerEnquiries).toBeVisible({ timeout: 16_000 });
//       await customerEnquiries.click();

//       const enquiriesLevel2 = customerEnquiries.locator('xpath=following-sibling::ul[contains(@class,"sublvl1")]');
//       await enquiriesLevel2.waitFor({ state: 'visible', timeout: 16_000 });

//       const transactionList = enquiriesLevel2.locator('a.financeandaccounts\\.customerEnquiries\\.CustomerTransactionListEnquiry').first();
//       await expect(transactionList).toBeVisible({ timeout: 16_000 });
//       await transactionList.click();

//       await accPage.waitForLoadState('networkidle');

//       const bookingNumberInput = accPage.locator('#bookingNumber');
//       await expect(bookingNumberInput).toBeVisible({ timeout: 15_000 });
//       await bookingNumberInput.fill(retrieveId);

//       const viewTransactionsBtn = accPage.locator('input#btnView');
//       await expect(viewTransactionsBtn).toBeVisible({ timeout: 15_000 });
//       await viewTransactionsBtn.click();

//       const grid = accPage.locator('.ui-grid-viewport, .ui-grid, table');
//       await expect(grid.first()).toBeVisible({ timeout: 30_000 });

//       await validateAccountingCase({
//         accPage,
//         testInfo,
//         input,
//         caseName: 'Amendment',
//         preReqList: [
//           'Cruise booking amended',
//           'Customer Transaction List opened for booking'
//         ],
//         expectedStr: 'Invoice + OPEN present; GL DR equals GL CR (balanced)'
//       });

//       const amendShot = await accPage.screenshot({ fullPage: true });
//       await testInfo.attach('GL-Amendment-Invoice-OPEN.png', { body: amendShot, contentType: 'image/png' });
//       await fs.promises.writeFile('GL-Amendment-Invoice-OPEN.png', amendShot);
//     });

//     /* ---------------------------------------
//        OPTIONAL: Cancel amended Cruise item
//        --------------------------------------- */
//     await test.step('Cancel amended Cruise item (optional)', async () => {
//       action('If needed, execute Cruise cancellation steps here...');
//       await sellingAppPage.waitForLoadState('networkidle');

//     let amendedItemFromFile = null;
//     try {
//       const jsonText = await fs.promises.readFile('amendedItems.json', 'utf8');
//       amendedItemFromFile = JSON.parse(jsonText);
//     } catch (e) { console.warn('⚠ Could not load amendedItems.json:', e.message); }

//     const hotelName = (amendedItemFromFile?.name ?? amendedItem?.name ?? '').trim();
//     if (!hotelName) {
//       console.warn('⚠ Hotel name not available; skipping cancellation by name match.');
//       return;
//     }

//     const hotelRows = sellingAppPage.locator(
//       `xpath=//span[contains(text(),"${hotelName}")]/ancestor::div[contains(@class,"grad_wrp")]`
//     );
//     await hotelRows.first().waitFor({ state: 'visible', timeout: 60_000 });

//     const latestRow = hotelRows.nth((await hotelRows.count()) - 1);
//     await latestRow.scrollIntoViewIfNeeded();

//     const cancelLink = latestRow.locator('a.bkg_a_holdr.act_08');
//     await expect(cancelLink).toBeVisible({ timeout: 10_000 });
//     await cancelLink.click();
//     await sellingAppPage.waitForTimeout(1500);

//     const saveCancelBtn = sellingAppPage.locator('button[ng-click="saveCancelItem()"]');
//     await expect(saveCancelBtn).toBeVisible({ timeout: 16_000 });
//     await sellingAppPage.waitForTimeout(2_000);
//     await saveCancelBtn.click();

//     await sellingAppPage.waitForTimeout(2_000);
//     await sellingAppPage.waitForLoadState('networkidle');

//     await sellingAppPage.screenshot({ path: 'AfterCancellingItems.png' });
//       // TODO: If cancellation is part of your scenario, implement steps to cancel the amended cruise item.
//       // This block is illustrative; if cancellation is not performed, the next validation will simply fail gracefully or be skipped.
//     });

//     /* ---------------------------------------
//        Accounting: After Cancellation GL
//        --------------------------------------- */
//     await test.step('Accounting: GL validation (After Cancellation)', async () => {
//       const accountingUrl = getAccountingUrl(env);
//       action('Open Finance & Accounting (post-cancel)');
//       const accPage2 = await sellingAppPage.context().newPage();
//       await accPage2.goto(accountingUrl, { waitUntil: 'domcontentloaded' });
//       await accPage2.waitForLoadState('networkidle');

//       // Finance → Customer Enquiries → Customer Transaction List
//       action('Navigate to Customer Transaction List (post-cancel)');
//       const financeRoot2 = accPage2.locator('li[ng-mouseover="onHover($event)"]').filter({ has: accPage2.locator('span.financial') }).first();
//       await expect(financeRoot2).toBeVisible({ timeout: 10_000 });
//       await financeRoot2.hover();

//       const financeSub2 = financeRoot2.locator('ul.sub');
//       await expect(financeSub2).toBeVisible({ timeout: 10_000 });
//       await financeSub2.locator('h1.h1_financial').first().click();

//       const customerEnquiries2 = financeSub2.locator('a.financeandaccounts\\.customerEnquiries').first();
//       await expect(customerEnquiries2).toBeVisible({ timeout: 16_000 });
//       await customerEnquiries2.click();

//       const enquiriesLevel2b = customerEnquiries2.locator('xpath=following-sibling::ul[contains(@class,"sublvl1")]');
//       await enquiriesLevel2b.waitFor({ state: 'visible', timeout: 16_000 });

//       const transactionList2 = enquiriesLevel2b.locator('a.financeandaccounts\\.customerEnquiries\\.CustomerTransactionListEnquiry').first();
//       await expect(transactionList2).toBeVisible({ timeout: 16_000 });
//       await transactionList2.click();

//       await accPage2.waitForLoadState('networkidle');

//       const bookingNumberInput2 = accPage2.locator('#bookingNumber');
//       await expect(bookingNumberInput2).toBeVisible({ timeout: 15_000 });
//       await bookingNumberInput2.fill(retrieveId);

//       const viewTransactionsBtn2 = accPage2.locator('input#btnView');
//       await expect(viewTransactionsBtn2).toBeVisible({ timeout: 15_000 });
//       await viewTransactionsBtn2.click();

//       const grid2 = accPage2.locator('.ui-grid-viewport, .ui-grid, table');
//       await expect(grid2.first()).toBeVisible({ timeout: 30_000 });

//       const inputCancel = { ...input, scenario: 'Cancel amended — Confirm & Exit' };
//       await validateAccountingCase({
//         accPage: accPage2,
//         testInfo,
//         input: inputCancel,
//         caseName: 'After Cancellation',
//         preReqList: [
//           'Amended Cruise item cancelled',
//           'Customer Transaction List opened for booking (post-cancel)'
//         ],
//         expectedStr: 'Invoice + OPEN present; GL DR equals GL CR (balanced)'
//       });

//       const shot = await accPage2.screenshot({ fullPage: true });
//       await testInfo.attach('GL-AfterCancellation-Invoice-OPEN.png', { body: shot, contentType: 'image/png' });
//       await fs.promises.writeFile('GL-AfterCancellation-Invoice-OPEN.png', shot);
//     });

//     success('Cruise Amendment test completed');
//   // } catch (e) {
//   //   failure(`Cruise Amendment flow failed: ${e.message}`);
//   //   throw e;
//   // }
// });


// spec.js — Cruise Amendment with STANDARD validation + Presentation Excel (3 sheets) — WITHOUT TxId & Currency capture
import { test, expect } from '@playwright/test';
import { ensureAuth } from '../helpers/auth.js';
import dotenv from 'dotenv';
import fs from 'fs';
import ExcelJS from 'exceljs';

dotenv.config();

/* -------------------------
   Environment configuration
   ------------------------- */

const envConfig = {
  sit1: { host: 'https://sit1.royalx.rccl.com', versions: { selling: '7.0.307', accounting: '7.0.307' } },
  sit2: { host: 'https://sit2.royalx.rccl.com', versions: { selling: '7.0.307', accounting: '7.0.307' } },
  staging2: { host: 'https://staging2.royalx.rccl.com', versions: { selling: '7.0.307', accounting: '7.0.307' } },
};

function getSellingUrl(env) {
  const cfg = envConfig[env] || envConfig.staging2;
  return `${cfg.host}/iTravel/shopping/static/${cfg.versions.selling}/en_US/A5/pages/peacoc-index.html#/`;
}

function getAccountingUrl(env) {
  const cfg = envConfig[env] || envConfig.staging2;
  return `${cfg.host}/iTravel/production/static/${cfg.versions.accounting}/en_US/base/pages/index.html`;
}

const bookingIdsByEnv = {
  sit1: ['BQ2222','AAAA8C', 'A49N22', 'G22276'],
  sit2: ['10030534'],
  staging2: ['10000753', '10008790'],
};

/* -----------------------------------
   Logger helpers (console/terminal)
   ----------------------------------- */
function ts() { return new Date().toISOString(); }
function action(msg)  { console.log(`🟧 [ACTION ${ts()}] ${msg}`); }
function info(msg)    { console.log(`ℹ️ [INFO  ${ts()}] ${msg}`); }
function success(msg) { console.log(`✅ [PASS  ${ts()}] ${msg}`); }
function failure(msg) { console.error(`❌ [FAIL  ${ts()}] ${msg}`); }
async function logJSON({ testInfo, name, obj }) {
  const text = JSON.stringify(obj, null, 2);
  console.log(`📄 [JSON  ${ts()}] ${name}:\n${text}`);
  if (testInfo) {
    await testInfo.attach(`${name}.json`, { body: Buffer.from(text, 'utf8'), contentType: 'application/json' });
  }
}



/** Parse strings like "EUR 3,307.00" -> { currency: 'EUR', amount: 3307.00 } */
function parseCurrencyAmount(raw) {
  if (!raw) return { currency: '', amount: NaN, raw: '' };
  const text = String(raw).trim();
  // Currency is first token; rest are amount-like characters
  const m = text.match(/^([A-Z]{3})\s+(.*)$/);
  const currency = m ? m[1] : '';
  const amtStr = m ? m[2] : text;
  const amount = parseFloat(amtStr.replace(/[^\d.-]/g, ''));
  return { currency, amount, raw: text };
}

/** Capture "Gross Amount" from Booking Confirmation (Selling App) */
async function captureGrossAmountFromSelling(sellingAppPage) {
  // Container holding the label and the amount
  const container = sellingAppPage
    .locator('div.amt_holder.ng-scope')
    .filter({ has: sellingAppPage.locator('span[sp-label="label.bookingConfirmation.grossAmount"]') })
    .first();

  await container.waitFor({ state: 'visible', timeout: 15_000 });
  const valueSpan = container.locator('span.ng-binding').first();
  const rawText = (await valueSpan.textContent())?.trim() || '';

  const parsed = parseCurrencyAmount(rawText);
  return parsed; // { currency, amount, raw }
}

// /* -----------------------------------
//    Presentation Excel (ExcelJS) — 3 sheets only
//    ----------------------------------- */

// const EXCEL_FILE = process.env.VALIDATION_XLSX || 'Accounting_Validation.xlsx';
// const SHEET_SUMMARY        = 'Summary';
// const SHEET_GLAUDIT_AMEND  = 'GL_Audit_Amend';
// const SHEET_GLAUDIT_CANCEL = 'GL_Audit_Cancel';

// const SUMMARY_HEADERS = [
//   'Test Case',
//   'Case',                      // "Booking Amendment" | "Cancellation of Amendment"
//   'Env', 'Product',
//   'Booking ID', 'Location', 'Currency',
//   'Pre-req data/setup',
//   'Expected Outcome',
//   'Actual Outcome',
//   'Status',                    // highlighted
//   'Reasons for failure',
//   'Totals DR', 'Totals CR', 'Balanced',
//   'TxId',
//   'Timestamp'
// ];

// async function ensureWorkbook() {
//   const wb = new ExcelJS.Workbook();
//   try { await wb.xlsx.readFile(EXCEL_FILE); } catch { /* new workbook */ }

//   function ensure(name, headers /* only for Summary */) {
//     let ws = wb.getWorksheet(name);
//     if (!ws) {
//       ws = wb.addWorksheet(name);
//       if (headers && headers.length && name === SHEET_SUMMARY) {
//         const headerRow = ws.addRow(headers);
//         headerRow.font = { bold: true };
//         headerRow.alignment = { horizontal: 'center' };
//       }
//     }
//   }

//   ensure(SHEET_SUMMARY, SUMMARY_HEADERS);
//   ensure(SHEET_GLAUDIT_AMEND);    // Amendment details
//   ensure(SHEET_GLAUDIT_CANCEL);   // Cancellation details
//   return wb;
// }

// /** Idempotent main heading: center + bold; safe on repeated calls */

// function addSummaryHeading(wb, headingText) {
//   const ws = wb.getWorksheet(SHEET_SUMMARY);

//   // Prevent the "Cannot merge already merged cells" error
//   const a1 = ws.getCell(1, 1);
//   const alreadyHasHeading = !!(a1.value && String(a1.value).trim());

//   if (!alreadyHasHeading) {
//     ws.spliceRows(1, 0, [headingText]);                         // insert a new first row
//     ws.mergeCells(1, 1, 1, SUMMARY_HEADERS.length);             // merge across all summary columns
//   }

//   const hCell = ws.getCell(1, 1);
//   hCell.value = headingText;
//   hCell.font = { bold: true, size: 16 };
//   hCell.alignment = { horizontal: 'center' };
//   hCell.border = { bottom: { style: 'thin', color: { argb: 'FF333333' } } }; // optional

//   // Optional: tidy column widths for presentation
//   ws.columns = [
//     { width: 18 }, // Test Case
//     { width: 18 }, // Case
//     { width: 10 }, // Env
//     { width: 16 }, // Product
//     { width: 16 }, // Booking ID
//     { width: 16 }, // Location
//     { width: 10 }, // Currency
//     { width: 28 }, // Pre-req data/setup
//     { width: 36 }, // Expected Outcome
//     { width: 36 }, // Actual Outcome
//     { width: 10 }, // Status
//     { width: 28 }, // Reasons for failure
//     { width: 12 }, // Totals DR
//     { width: 12 }, // Totals CR
//     { width: 10 }, // Balanced
//     { width: 14 }, // TxId
//     { width: 26 }  // Timestamp
//   ];
// }


// /** Summary row — keep previous format; fix column alignments; accept per-row Test Case text */
// function appendSummaryRowStyled({
//   wb,
//   testName,            // per-row Test Case text, e.g. "Retrieve-Amend-GL validation" / "Cancel-GL validation"
//   caseName,
//   envName,
//   product,
//   bookingId,
//   location,
//   currency,
//   preReq,
//   expected,
//   actual,
//   status,
//   reason,
//   totalsDR,
//   totalsCR,
//   balanced,
//   txId
// }) {
//   const ws = wb.getWorksheet(SHEET_SUMMARY);
//   const row = ws.addRow([
//     testName, caseName, envName, product,
//     bookingId, location, currency,
//     Array.isArray(preReq) ? preReq.join(' | ') : (preReq || ''),
//     expected || '',
//     actual || '',
//     status || '',
//     reason || '',
//     typeof totalsDR === 'number' ? totalsDR : '',
//     typeof totalsCR === 'number' ? totalsCR : '',
//     balanced ? 'YES' : 'NO',
//     txId || '',
//     new Date().toISOString()
//   ]);

//   // Status (K) — green/red highlight
//   const statusCell = row.getCell('K');
//   statusCell.alignment = { horizontal: 'center' };
//   const isPass = String(status).toUpperCase() === 'PASSED';
//   statusCell.fill = {
//     type: 'pattern', pattern: 'solid',
//     fgColor: { argb: isPass ? 'FF2ECC71' : 'FFE74C3C' }  // green/red
//   };
//   statusCell.font = { bold: true, color: { argb: isPass ? 'FF0B5345' : 'FF641E16' } };

//   // Balanced (O) — center (fix from 'N' to 'O')
//   row.getCell('O').alignment = { horizontal: 'center' };
// }

// /**
//  * GL Dissection + Audit writer: choose sheet by case
//  * - Amendment -> GL_Audit_Amend
//  * - Cancellation -> GL_Audit_Cancel
//  */
// function appendGlAuditCombined({ wb, caseName, testName, glLines, audit }) {
//   // Detect cancellation FIRST to avoid misrouting "Cancellation of Amendment"
//   const isCancel = /cancellation/i.test(caseName);
//   const sheetName = isCancel ? SHEET_GLAUDIT_CANCEL : SHEET_GLAUDIT_AMEND;

//   const ws = wb.getWorksheet(sheetName);
//   ws.columns = [
//     { width: 45 }, { width: 22 }, { width: 22 }, { width: 25 }, { width: 22 }, { width: 24 }
//   ];

//   const mainText = `GL dissection and audit details for - ${isCancel ? 'Cancellation of Amendment' : 'Amendment'}`;
//   const hRow = ws.addRow([mainText]);
//   ws.mergeCells(hRow.number, 1, hRow.number, 6);
//   const hCell = ws.getCell(hRow.number, 1);
//   hCell.font = { bold: true, size: 16 };
//   hCell.alignment = { horizontal: 'center' };

//   const tcRow = ws.addRow([`Test Case: ${testName}`]);
//   ws.mergeCells(tcRow.number, 1, tcRow.number, 6);
//   const tcCell = ws.getCell(tcRow.number, 1);
//   tcCell.font = { italic: true, size: 10 };
//   tcCell.alignment = { horizontal: 'center' };

//   ws.addRow(['']); // spacer

//   const glSub = ws.addRow(['GL Dissection']);
//   ws.mergeCells(glSub.number, 1, glSub.number, 6);
//   const glSubCell = ws.getCell(glSub.number, 1);
//   glSubCell.font = { bold: true, size: 12 };

//   const glHdr = ws.addRow(['GL Account ID/Name', 'GL Amount']);
//   glHdr.font = { bold: true };

//   glLines.forEach(l => {
//     ws.addRow([l.accountName, l.amountText ?? (typeof l.amount === 'number' ? l.amount.toFixed(2) : '')]);
//   });

//   ws.addRow(['']); // spacer

//   const auditSub = ws.addRow(['Audit Details']);
//   ws.mergeCells(auditSub.number, 1, auditSub.number, 6);
//   const auditSubCell = ws.getCell(auditSub.number, 1);
//   auditSubCell.font = { bold: true, size: 12 };

//   const ah = ws.addRow([
//     'Journal Date', 'Date Posted', 'Time Posted', 'Posted By', 'Posted Location(IP)', 'Transaction Period/Year'
//   ]);
//   ah.font = { bold: true };

//   ws.addRow([
//     audit?.journalDate || '',
//     audit?.datePosted || '',
//     audit?.timePosted || '',
//     audit?.postedBy || '',
//     audit?.postedLocationIP || '',
//     audit?.transactionPeriod || ''
//   ]);
// }

// async function saveWorkbook(wb) { await wb.xlsx.writeFile(EXCEL_FILE); }

/* -----------------------------------
   Presentation Excel (ExcelJS) — Summary with 2 sections
   ----------------------------------- */

const EXCEL_FILE = process.env.VALIDATION_XLSX || 'Accounting_Validation.xlsx';
const SHEET_SUMMARY        = 'Summary';
const SHEET_GLAUDIT_AMEND  = 'GL_Audit_Amend';
const SHEET_GLAUDIT_CANCEL = 'GL_Audit_Cancel';

// Keep your previous headers for backward compat, but we won't use this header row now.
// We'll draw Section 2 table headers ourselves.
const SUMMARY_HEADERS = [
  'Test Case',
  'Case', 'Env', 'Product',
  'Booking ID', 'Location', 'Currency',
  'Pre-req data/setup',
  'Expected Outcome',
  'Actual Outcome',
  'Status',
  'Reasons for failure',
  'Totals DR', 'Totals CR', 'Balanced',
  'TxId',
  'Timestamp'
];

// NEW: Section 2 headers (standard test case report)
const SUMMARY_SECTION2_HEADERS = [
  'Scenario',
  'Env',                 // NEW
  'Execution Date',      // NEW
  'Test Steps',
  'Input (Booking ID | Location | Product | Currency)',
  'Pre-req data/setup',
  'Expected Outcome',
  'Actual Outcome',
  'Status',
  'Reasons for failure',
  'TxId',
  'Timestamp'
];

async function ensureWorkbook() {
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.readFile(EXCEL_FILE); } catch { /* new workbook */ }

  function ensure(name) {
    let ws = wb.getWorksheet(name);
    if (!ws) ws = wb.addWorksheet(name);
  }

  ensure(SHEET_SUMMARY);
  ensure(SHEET_GLAUDIT_AMEND);
  ensure(SHEET_GLAUDIT_CANCEL);
  return wb;
}

/** Section 1: Main heading + metadata block (idempotent) */
function addSummaryHeading(wb, headingText) {
  const ws = wb.getWorksheet(SHEET_SUMMARY);

  // prevent double merge
  const a1 = ws.getCell(1, 1);
  const headingAlready = !!(a1.value && String(a1.value).trim());

  if (!headingAlready) {
    // row 1: big centered heading merged across 10 columns (enough for the report table)
    ws.mergeCells(1, 1, 1, SUMMARY_SECTION2_HEADERS.length);
  }
  const hCell = ws.getCell(1, 1);
  hCell.value = headingText;
  hCell.font = { bold: true, size: 16 };
  hCell.alignment = { horizontal: 'center' };
  hCell.border = { bottom: { style: 'thin', color: { argb: 'FF333333' } } };

  // column widths tuned for presentation
  ws.columns = [
    { width: 36 }, // A: Scenario / Heading area
    { width: 36 }, // B
    { width: 24 }, // C
    { width: 36 }, // D
    { width: 16 }, // E
    { width: 16 }, // F
    { width: 12 }, // G
    { width: 36 }, // H
    { width: 36 }, // I
    { width: 36 }  // J
  ];
}

// /** Write Section 1 metadata once (rows 2..6) */
// function ensureSummarySection1(wb, { testCaseName, description, moduleName, envName, executionDate }) {
//   const ws = wb.getWorksheet(SHEET_SUMMARY);

//   // If row 2 already has "Test Case Name:" label, skip rewriting
//   const label = ws.getCell(2, 1).value;
//   const already = label && String(label).startsWith('Test Case Name:');

//   if (!already) {
//     // Row 2: Test Case Name
//     ws.getCell(2, 1).value = 'Test Case Name:';
//     ws.getCell(2, 1).font = { bold: true };
//     ws.mergeCells(2, 2, 2, SUMMARY_SECTION2_HEADERS.length);
//     ws.getCell(2, 2).value = testCaseName;
//     ws.getCell(2, 2).alignment = { horizontal: 'left' };

//     // Row 3: Test Description
//     ws.getCell(3, 1).value = 'Test Description:';
//     ws.getCell(3, 1).font = { bold: true };
//     ws.mergeCells(3, 2, 3, SUMMARY_SECTION2_HEADERS.length);
//     ws.getCell(3, 2).value = description;
//     ws.getCell(3, 2).alignment = { horizontal: 'left', wrapText: true };

//     // Row 4: Module
//     ws.getCell(4, 1).value = 'Module:';
//     ws.getCell(4, 1).font = { bold: true };
//     ws.mergeCells(4, 2, 4, SUMMARY_SECTION2_HEADERS.length);
//     ws.getCell(4, 2).value = moduleName;
//     ws.getCell(4, 2).alignment = { horizontal: 'left' };

//     // Row 5: Env
//     ws.getCell(5, 1).value = 'Env:';
//     ws.getCell(5, 1).font = { bold: true };
//     ws.mergeCells(5, 2, 5, SUMMARY_SECTION2_HEADERS.length);
//     ws.getCell(5, 2).value = envName;
//     ws.getCell(5, 2).alignment = { horizontal: 'left' };

//     // Row 6: Execution Date
//     // ws.getCell(6, 1).value = 'Execution Date:';
//     // ws.getCell(6, 1).font = { bold: true };
//     // ws.mergeCells(6, 2, 6, SUMMARY_SECTION2_HEADERS.length);
//     // ws.getCell(6, 2).value = executionDate;
//     // ws.getCell(6, 2).alignment = { horizontal: 'left' };

//  // 🔁 ALWAYS (every run) update Row 6: Execution Date
//   ws.getCell(6, 1).value = 'Execution Date:';
//   ws.getCell(6, 1).font = { bold: true };

//   // Re-merge in case another code path cleared formats
//   ws.mergeCells(6, 2, 6, SUMMARY_SECTION2_HEADERS.length);

//   ws.getCell(6, 2).value = executionDate;           // <-- latest value every run
//   ws.getCell(6, 2).alignment = { horizontal: 'left' };

//     // spacer row
//     ws.getCell(7, 1).value = '';
//   }
// }

function ensureSummarySection1(wb, { testCaseName, description, moduleName }) {
  const ws = wb.getWorksheet(SHEET_SUMMARY);

  // If row 2 already has "Test Case Name:" label, skip rewriting
  const label = ws.getCell(2, 1).value;
  const already = label && String(label).startsWith('Test Case Name:');

  if (!already) {
    // Row 2: Test Case Name
    ws.getCell(2, 1).value = 'Test Case Name:';
    ws.getCell(2, 1).font = { bold: true };
    ws.mergeCells(2, 2, 2, SUMMARY_SECTION2_HEADERS.length);
    ws.getCell(2, 2).value = testCaseName;
    ws.getCell(2, 2).alignment = { horizontal: 'left' };

    // Row 3: Test Description
    ws.getCell(3, 1).value = 'Test Description:';
    ws.getCell(3, 1).font = { bold: true };
    ws.mergeCells(3, 2, 3, SUMMARY_SECTION2_HEADERS.length);
    ws.getCell(3, 2).value = description;
    ws.getCell(3, 2).alignment = { horizontal: 'left', wrapText: true };

    // Row 4: Module
    ws.getCell(4, 1).value = 'Module:';
    ws.getCell(4, 1).font = { bold: true };
    ws.mergeCells(4, 2, 4, SUMMARY_SECTION2_HEADERS.length);
    ws.getCell(4, 2).value = moduleName;
    ws.getCell(4, 2).alignment = { horizontal: 'left' };

    // Spacer row (Row 5)
    ws.getCell(5, 1).value = '';

    // NOTE: Env & Execution Date are now in Section 2 columns.
  }
}

/** Section 2: write table header once (row 8) */
function ensureSummarySection2Header(wb) {
  const ws = wb.getWorksheet(SHEET_SUMMARY);
  // If row 8 col A already equals "Scenario", don't add again.
  if (String(ws.getCell(8, 1).value || '').trim() === 'Scenario') return;

  const headerRow = ws.addRow(SUMMARY_SECTION2_HEADERS);
  headerRow.font = { bold: true };
  headerRow.alignment = { horizontal: 'center' };
  headerRow.height = 18;

  // Make header appear at row 8; if workbook had prior rows, adjust
  if (headerRow.number !== 8) {
    // insert empty rows if needed
    const toInsert = 8 - headerRow.number;
    if (toInsert > 0) ws.spliceRows(headerRow.number, 0, ...Array(toInsert).fill(null));
    // re-add header at row 8
    ws.spliceRows(8, 0, SUMMARY_SECTION2_HEADERS);
    const hdr = ws.getRow(8);
    hdr.font = { bold: true };
    hdr.alignment = { horizontal: 'center' };
  }

//   // Auto width for long cells
//   ['B','D','E','F'].forEach(col => ws.getColumn(col).width = 36); // steps, pre-req, expected, actual
//   ws.getColumn('C').width = 36; // input
// }

// A: Scenario, B: Env, C: Execution Date, D: Steps, E: Input, F: Pre-req, G: Expected, H: Actual, I: Status, J: Reasons, K: TxId, L: Timestamp
  ws.getColumn('A').width = 28;
  ws.getColumn('B').width = 14;
  ws.getColumn('C').width = 24;
  ws.getColumn('D').width = 52;
  ws.getColumn('E').width = 36;
  ws.getColumn('F').width = 28;
  ws.getColumn('G').width = 36;
  ws.getColumn('H').width = 36;
  ws.getColumn('I').width = 12;
  ws.getColumn('J').width = 30;
  ws.getColumn('K').width = 18;
  ws.getColumn('L').width = 26;
}

/** Append one scenario row to Section 2 (line-by-line text uses \n and wrap) */
// function appendSummaryScenarioRow({
//   wb,
//   scenarioName,       // "Booking Amendment" | "Cancellation of Amendment"
//   testSteps,          // array of strings (line-by-line)
//   input,              // { bookingId, location, product, currency }
//   preReq,             // array of strings
//   expectedOutcome,    // array of strings OR string
//   actualOutcome,      // array of strings OR string
//   status,             // PASSED | FAILED
//   reason,
//   txId
// }) {
//   const ws = wb.getWorksheet(SHEET_SUMMARY);

//   // Determine the row to write: first empty row after header (>=9)
//   let r = ws.lastRow.number + 1;
//   if (r < 9) r = 9;

//   const stepsText    = Array.isArray(testSteps)       ? testSteps.join('\n')       : (testSteps || '');
//   const preReqText   = Array.isArray(preReq)          ? preReq.join('\n')          : (preReq || '');
//   const expectedText = Array.isArray(expectedOutcome) ? expectedOutcome.join('\n') : (expectedOutcome || '');
//   const actualText   = Array.isArray(actualOutcome)   ? actualOutcome.join('\n')   : (actualOutcome || '');
//   const inputText    = [
//     input?.bookingId ? `Booking ID: ${input.bookingId}` : null,
//     input?.location  ? `Location: ${input.location}`    : null,
//     input?.product   ? `Product: ${input.product}`      : null,
//     input?.currency  ? `Currency: ${input.currency}`    : null
//   ].filter(Boolean).join(' | ');

//   const row = ws.getRow(r);
//   row.getCell(1).value = scenarioName;
//   row.getCell(2).value = stepsText;
//   row.getCell(3).value = inputText;
//   row.getCell(4).value = preReqText;
//   row.getCell(5).value = expectedText;
//   row.getCell(6).value = actualText;
//   row.getCell(7).value = status || '';
//   row.getCell(8).value = reason || '';
//   row.getCell(9).value = txId || '';
//   row.getCell(10).value = new Date().toISOString();

//   // Wrap long cells
//   ['B','D','E','F'].forEach(col => {
//     ws.getColumn(col).alignment = { wrapText: true };
//   });
//   // Status color (col 7 = G)
//   const statusCell = row.getCell(7);
//   const isPass = String(status || '').toUpperCase() === 'PASSED';
//   statusCell.alignment = { horizontal: 'center' };
//   statusCell.fill = {
//     type: 'pattern', pattern: 'solid',
//     fgColor: { argb: isPass ? 'FF2ECC71' : 'FFE74C3C' }
//   };
//   statusCell.font = { bold: true, color: { argb: isPass ? 'FF0B5345' : 'FF641E16' } };

//   row.commit();
// }

function appendSummaryScenarioRow({
  wb,
  scenarioName,
  envName,          // NEW
  executionDate,    // NEW (string)
  testSteps,
  input,
  preReq,
  expectedOutcome,
  actualOutcome,
  status,
  reason,
  txId
}) {
  const ws = wb.getWorksheet(SHEET_SUMMARY);

  let r = ws.lastRow.number + 1;
  if (r < 9) r = 9;

  const stepsText    = Array.isArray(testSteps)       ? testSteps.join('\n')       : (testSteps || '');
  const preReqText   = Array.isArray(preReq)          ? preReq.join('\n')          : (preReq || '');
  const expectedText = Array.isArray(expectedOutcome) ? expectedOutcome.join('\n') : (expectedOutcome || '');
  const actualText   = Array.isArray(actualOutcome)   ? actualOutcome.join('\n')   : (actualOutcome || '');
  const inputText    = [
    input?.bookingId ? `Booking ID: ${input.bookingId}` : null,
    input?.location  ? `Location: ${input.location}`    : null,
    input?.product   ? `Product: ${input.product}`      : null,
    input?.currency  ? `Currency: ${input.currency}`    : null
  ].filter(Boolean).join(' | ');

  const row = ws.getRow(r);
  row.getCell(1).value = scenarioName;
  row.getCell(2).value = envName || '';                        // NEW
  row.getCell(3).value = executionDate || new Date().toLocaleString(); // NEW
  row.getCell(4).value = stepsText;
  row.getCell(5).value = inputText;
  row.getCell(6).value = preReqText;
  row.getCell(7).value = expectedText;
  row.getCell(8).value = actualText;
  row.getCell(9).value = status || '';
  row.getCell(10).value = reason || '';
  row.getCell(11).value = txId || '';
  row.getCell(12).value = new Date().toISOString();           // Keep ISO timestamp

  // Wrap long cells
  ['D','F','G','H','J'].forEach(col => {
    ws.getColumn(col).alignment = { wrapText: true };
  });

  // Status color (I)
  const statusCell = row.getCell(9);
  const isPass = String(status || '').toUpperCase() === 'PASSED';
  statusCell.alignment = { horizontal: 'center' };
  statusCell.fill = {
    type: 'pattern', pattern: 'solid',
    fgColor: { argb: isPass ? 'FF2ECC71' : 'FFE74C3C' }
  };
  statusCell.font = { bold: true, color: { argb: isPass ? 'FF0B5345' : 'FF641E16' } };

  row.commit();
}

/* -----------------------------------
   GL Dissection + Audit writer (UNCHANGED)
   ----------------------------------- */
function appendGlAuditCombined({ wb, caseName, testName, glLines, audit }) {
  const isCancel = /cancellation/i.test(caseName);
  const sheetName = isCancel ? SHEET_GLAUDIT_CANCEL : SHEET_GLAUDIT_AMEND;

  const ws = wb.getWorksheet(sheetName);
  ws.columns = [
    { width: 45 }, { width: 22 }, { width: 22 }, { width: 25 }, { width: 22 }, { width: 24 }
  ];

  const mainText = `GL dissection and audit details for - ${isCancel ? 'Cancellation of Amendment' : 'Amendment'}`;
  const hRow = ws.addRow([mainText]);
  ws.mergeCells(hRow.number, 1, hRow.number, 6);
  const hCell = ws.getCell(hRow.number, 1);
  hCell.font = { bold: true, size: 16 };
  hCell.alignment = { horizontal: 'center' };

  const tcRow = ws.addRow([`Test Case: ${testName}`]);
  ws.mergeCells(tcRow.number, 1, tcRow.number, 6);
  const tcCell = ws.getCell(tcRow.number, 1);
  tcCell.font = { italic: true, size: 10 };
  tcCell.alignment = { horizontal: 'center' };

  ws.addRow(['']); // spacer

  const glSub = ws.addRow(['GL Dissection']);
  ws.mergeCells(glSub.number, 1, glSub.number, 6);
  ws.getCell(glSub.number, 1).font = { bold: true, size: 12 };

  const glHdr = ws.addRow(['GL Account ID/Name', 'GL Amount']);
  glHdr.font = { bold: true };

  glLines.forEach(l => {
    ws.addRow([l.accountName, l.amountText ?? (typeof l.amount === 'number' ? l.amount.toFixed(2) : '')]);
  });

  ws.addRow(['']); // spacer

  const auditSub = ws.addRow(['Audit Details']);
  ws.mergeCells(auditSub.number, 1, auditSub.number, 6);
  ws.getCell(auditSub.number, 1).font = { bold: true, size: 12 };

  const ah = ws.addRow([
    'Journal Date', 'Date Posted', 'Time Posted', 'Posted By', 'Posted Location(IP)', 'Transaction Period/Year'
  ]);
  ah.font = { bold: true };

  ws.addRow([
    audit?.journalDate || '',
    audit?.datePosted || '',
    audit?.timePosted || '',
    audit?.postedBy || '',
    audit?.postedLocationIP || '',
    audit?.transactionPeriod || ''
  ]);
}

async function saveWorkbook(wb) { await wb.xlsx.writeFile(EXCEL_FILE); }

/* -----------------------------------
   GL helpers + STANDARD validation
   ----------------------------------- */

const AMOUNT_TOLERANCE = Number(process.env.AMOUNT_TOLERANCE ?? 0.01);
const VALIDATION_LEVEL = (process.env.VALIDATION_LEVEL || 'standard').toLowerCase(); // 'minimal' | 'standard' | 'strict'

const TRAVEL_CODES   = (process.env.CRUISE_TRAVEL_CODES   || 'TCA').split(',').map(s => s.trim()).filter(Boolean);
const CUSTOMER_CODES = (process.env.CRUISE_CUSTOMER_CODES || '43270').split(',').map(s => s.trim()).filter(Boolean);

const TRAVEL_REGEX   = new RegExp(process.env.CRUISE_TRAVEL_REGEX   || 'Travel\\s*Control', 'i');
const CUSTOMER_REGEX = new RegExp(process.env.CRUISE_CUSTOMER_REGEX || 'Customer\\s*Account', 'i');


// --- NEW: TPA patterns/codes for cancellation ---
const TPA_CODES  = (process.env.CANCEL_TPA_CODES || 'TPA').split(',').map(s => s.trim()).filter(Boolean);
const TPA_REGEX  = new RegExp(process.env.CANCEL_TPA_REGEX || 'Tempor?ary\\s*Payable\\s*Account|TPA', 'i');

// --- NEW: Credit Note row text (for cancellation opener) ---
const CREDIT_NOTE_REGEX = /Credit\s*Note\s*\(Overpayment\)/i;


function approxEqual(a, b, tol = AMOUNT_TOLERANCE) {
  const na = Number(a), nb = Number(b);
  if (Number.isNaN(na) || Number.isNaN(nb)) return false;
  return Math.abs(na - nb) <= tol;
}

function extractGlCode(raw) {
  const mAlpha = String(raw).match(/[DdRrCc][Rr]\s*[-–]\s*([A-Za-z0-9]+)\b/);
  if (mAlpha) return mAlpha[1];
  const mNum = String(raw).match(/[-–]\s*(\d{3,})\b/);
  return mNum ? mNum[1] : null;
}
function hasCode(lines, codes, dc) {
  if (!codes || !codes.length) return false;
  return lines.some(l => l.glCode && codes.includes(l.glCode) && (!dc || l.drcr === dc));
}
function totalByCode(lines, codes, dc) {
  if (!codes || !codes.length) return 0;
  return lines
    .filter(l => l.glCode && codes.includes(l.glCode) && (!dc || l.drcr === dc))
    .reduce((s, l) => s + (Number(l.amount) || 0), 0);
}
function hasPattern(lines, regex, dc) {
  return lines.some(l => regex.test(l.accountName) && (!dc || l.drcr === dc));
}
function totalByPattern(lines, regex, dc) {
  return lines
    .filter(l => regex.test(l.accountName) && (!dc || l.drcr === dc))
    .reduce((s, l) => s + (Number(l.amount) || 0), 0);
}

/**
 * Auto-detect expected Travel/Customer pairing when codes/regex don't match,
 * using DR/CR side heuristics with name preference.
 *
 * For Amendment: Travel=CR; Customer=DR.
 * For Cancellation: Travel=DR; Customer=CR.
 */
function autoDetectExpected(glLines, caseName) {
  const isAmend = /amendment/i.test(caseName);
  const crLines = glLines.filter(l => l.drcr === 'CR');
  const drLines = glLines.filter(l => l.drcr === 'DR');

  const preferTravelName = (lines) =>
    lines.find(l => /Travel\s*Control/i.test(l.accountName)) || lines[0] || null;

  const travelLine   = isAmend ? preferTravelName(crLines) : preferTravelName(drLines);
  const customerLine = isAmend ? (drLines[0] || null)      : (crLines[0] || null);

  const travelPresent   = !!travelLine;
  const customerPresent = !!customerLine;

  const travelTotal   = travelLine   ? Number(travelLine.amount)   : 0;
  const customerTotal = customerLine ? Number(customerLine.amount) : 0;

  return { travelTotal, customerTotal, travelPresent, customerPresent, travelLine, customerLine };
}

/**
 * Open the Invoice + OPEN row and navigate to details — WITHOUT TxId capture.
 */
async function openInvoiceOpenByClickVerify(accPage) {
  action('Locate "Customer Transaction List" panel');
  const trxPanel = accPage.getByRole('tabpanel', { name: /Customer Transaction List/i });
  await expect(trxPanel).toBeVisible({ timeout: 10_000 });

  info('Search for row with "Invoice" + "OPEN"');
  const invoiceOpenRow = trxPanel
    .locator('.ui-grid-row, [role="row"]')
    .filter({ has: trxPanel.locator('div.ui-grid-cell-contents', { hasText: 'Invoice' }) })
    .filter({ has: trxPanel.locator('div.ui-grid-cell-contents', { hasText: 'OPEN' }) });

  const viewports = trxPanel.locator('.ui-grid-viewport');

  async function tryScrollSearch() {
    await expect(viewports.first()).toBeVisible({ timeout: 10_000 });
    await viewports.evaluateAll(els => els.forEach(el => (el.scrollTop = 0)));
    if (await invoiceOpenRow.count() > 0) return true;
    for (let i = 0; i < 30; i++) {
      await viewports.evaluateAll(els =>
        els.forEach(el => (el.scrollTop = Math.min(el.scrollTop + 800, el.scrollHeight)))
      );
      await accPage.waitForTimeout(150);
      if (await invoiceOpenRow.count() > 0) return true;
    }
    return (await invoiceOpenRow.count()) > 0;
  }

  if (!(await tryScrollSearch())) {
    info('Set pager to 100 within CTL panel and retry search');
    const pagerSelect = trxPanel.locator('.ui-grid-pager-panel:not(.ng-hide) .ui-grid-pager-row-count-picker select').first();
    await pagerSelect.scrollIntoViewIfNeeded();
    await expect(pagerSelect).toBeVisible({ timeout: 10_000 });
    try { await pagerSelect.selectOption({ label: '100' }); } catch { await pagerSelect.selectOption('number:100'); }
    await accPage.waitForTimeout(300);

    if (!(await tryScrollSearch())) {
      info('Paginate next until found or pagination exhausted');
      const nextBtn = trxPanel.locator('.ui-grid-pager-next');
      for (let i = 0; i < 50; i++) {
        if ((await nextBtn.count()) === 0 || (await nextBtn.getAttribute('disabled')) !== null) break;
        await nextBtn.click();
        await accPage.waitForTimeout(350);
        if (await tryScrollSearch()) break;
      }
    }
  }

  const invoiceOpen = accPage.locator('.ui-grid-row, [role="row"]').filter({
    has: accPage.locator('div.ui-grid-cell-contents', { hasText: 'Invoice' }),
  }).filter({
    has: accPage.locator('div.ui-grid-cell-contents', { hasText: 'OPEN' }),
  }).first();

  await expect(invoiceOpen).toBeVisible({ timeout: 30_000 });
  const viewIconOpenAfterCancel = invoiceOpen.locator(
    'span.m_view.ng-scope[ng-click*="getTransactionDetails"]'
  ).first();

  await expect(viewIconOpenAfterCancel).toBeVisible({ timeout: 20_000 });
  await viewIconOpenAfterCancel.click();
}
 
// /**
//  * Open the "Credit Note (Overpayment)" row with status OPEN (Cancellation).
//  */
// async function openCreditNoteOpenByClickVerify(accPage) {
//   action('Locate "Customer Transaction List" panel (Credit Note Overpayment)');
//   const trxPanel = accPage.getByRole('tabpanel', { name: /Customer Transaction List/i });
//   await expect(trxPanel).toBeVisible({ timeout: 10_000 });

//   info('Search for row with "Credit Note(Overpayment)" + "OPEN"');
//   const cnOpenRow = trxPanel
//     .locator('.ui-grid-row, [role="row"]')
//     .filter({ has: trxPanel.locator('div.ui-grid-cell-contents', { hasText:'Credit Note(Overpayment' }) })
//     .filter({ has: trxPanel.locator('div.ui-grid-cell-contents', { hasText: /OPEN/i }) });

  // const creditNoteOpen = accPage
  //   .locator('.ui-grid-row, [role="row"]')
  //   .filter({ has: accPage.locator('div.ui-grid-cell-contents', { hasText: 'Credit Note(Overpayment'}) })
  //   .filter({ has: accPage.locator('div.ui-grid-cell-contents', { hasText: /OPEN/i }) })
  //   .first();

  // await expect(creditNoteOpen).toBeVisible({ timeout: 30_000 });

  // const viewports = trxPanel.locator('.ui-grid-viewport');
  

  
//   async function tryScrollSearch() {
//     await expect(viewports.first()).toBeVisible({ timeout: 10_000 });
//     await viewports.evaluateAll(els => els.forEach(el => (el.scrollTop = 0)));
//     if (await cnOpenRow.count() > 0) return true;
//     for (let i = 0; i < 30; i++) {
//       await viewports.evaluateAll(els =>
//         els.forEach(el => (el.scrollTop = Math.min(el.scrollTop + 800, el.scrollHeight)))
//       );
//       await accPage.waitForTimeout(150);
//       if (await cnOpenRow.count() > 0) return true;
//     }
//     return (await cnOpenRow.count()) > 0;
//   }

//   if (!(await tryScrollSearch())) {
//     info('Set pager to 100 in CTL panel and retry (Credit Note)');
//     const pagerSelect = trxPanel.locator('.ui-grid-pager-panel:not(.ng-hide) .ui-grid-pager-row-count-picker select').first();
//     await pagerSelect.scrollIntoViewIfNeeded();
//     await expect(pagerSelect).toBeVisible({ timeout: 10_000 });
//     try { await pagerSelect.selectOption({ label: '100' }); } catch { await pagerSelect.selectOption('number:100'); }
//     await accPage.waitForTimeout(300);

//     if (!(await tryScrollSearch())) {
//       info('Paginate next until found or exhausted (Credit Note)');
//       const nextBtn = trxPanel.locator('.ui-grid-pager-next');
//       for (let i = 0; i < 50; i++) {
//         if ((await nextBtn.count()) === 0 || (await nextBtn.getAttribute('disabled')) !== null) break;
//         await nextBtn.click();
//         await accPage.waitForTimeout(350);
//         if (await tryScrollSearch()) break;
//       }
//     }
//   }
 
// const viewIconOpenAfterCancel = cnOpenRow
//     .locator('span.m_view.ng-scope[ng-click*="getTransactionDetails"]')
//     .first();

//   await expect(viewIconOpenAfterCancel).toBeVisible({ timeout: 20_000 });
//   await viewIconOpenAfterCancel.click();

//   success('Opened Transaction Details for Credit Note(Overpayment)+OPEN');

  // const targetRow = cnOpenRow.first();
  // await expect(targetRow).toBeVisible({ timeout: 30_000 });

  // action('Click "View Transaction Details" on Credit Note(Overpayment)+OPEN row');
  // const viewIcon = targetRow.locator('span.m_view[ng-click*="getTransactionDetails"]').first();
  // await expect(viewIcon).toBeVisible({ timeout: 20_000 });
  // await viewIcon.click();

  // success('Opened Transaction Details for Credit Note(Overpayment)+OPEN');
// }

const round2 = (n) => Math.round(n * 100);

// async function parseGl(accPage) {
//   action('Parse GL lines from Transaction Details');

//   // 1) GL rows
//   const glRows = accPage.locator('div[ng-repeat="glAcc in glAccountList"] div[ng-if="glAcc.glAccId1 != null"] dl.two_dl');
//   await glRows.first().waitFor({ state: 'visible', timeout: 20_000 });

//   const lines = [];
//   for (let i = 0; i < await glRows.count(); i++) {
//     const row = glRows.nth(i);
//     const name = (await row.locator('dt.auto_height.wid_70 input.text-small').inputValue()).trim();
//     const amountText = (await row.locator('dt.auto_height.wid_30 input.text-small').inputValue()).trim();
//     const amount = parseFloat(amountText.replace(/,/g, ''));
//     const upper = name.toUpperCase();
//     const drcr = upper.startsWith('DR') ? 'DR' : upper.startsWith('CR') ? 'CR' : 'UNK';
//     const glCode = extractGlCode(name);
//     lines.push({ accountName: name, glCode, drcr, amountText, amount });
//   }

//   // 2) Totals & balance
//   const totalDR = lines.filter(l => l.drcr === 'DR').reduce((s, l) => s + l.amount, 0);
//   const totalCR = lines.filter(l => l.drcr === 'CR').reduce((s, l) => s + l.amount, 0);
//   const balanced = round2(totalDR) === round2(totalCR);

//   // 3) Audit block
//   const audit = {
//     journalDate: await accPage.locator('input[name="widgetmodel_transactionVO_txnDateFormat"]').inputValue(),
//     datePosted:  await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_datePosted"]').inputValue(),
//     timePosted:  await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_timePosted"]').inputValue(),
//     postedBy:    await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_postedBy"]').inputValue(),
//     postedLocationIP: await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_postedLocation"]').inputValue(),
//     transactionPeriod: await accPage.locator('input[name="widgetmodel_transactionVO_txnPeriod"]').inputValue(),
//   };

//   // 4) Transaction Number (TxId) capture
//   let txId = null;
//   try {
//     const txnNumberInput = accPage.locator('input[name="widgetmodel_transactionVO_txnNumber"]');
//     if (await txnNumberInput.count()) {
//       txId = (await txnNumberInput.inputValue()).trim() || null;
//     }
//     if (!txId) {
//       const txnLabel = accPage.locator('span[sp-label="lbl.customerTransactionDetailEnquiryWidgetModel.txnNumber"]');
//       if (await txnLabel.count()) {
//         const dtBlock = txnLabel.locator('xpath=ancestor::dt[1]');
//         const inputInDt = dtBlock.locator('input[name*="txnNumber"], input.text-small');
//         if (await inputInDt.count()) {
//           txId = (await inputInDt.first().inputValue()).trim() || null;
//         }
//       }
//     }
//   } catch { /* ignore */ }

//   // 5) Always print GL lines as a table in console
//   console.table(lines.map(l => ({
//     DC: l.drcr,
//     Code: l.glCode,
//     Account: l.accountName,
//     Amount: l.amount
//   })));

//   // 6) Log and return
//   await logJSON({ testInfo: null, name: 'GL-Lines', obj: lines });
//   info(`Totals → DR: ${totalDR.toFixed(2)} | CR: ${totalCR.toFixed(2)} | Balanced: ${balanced ? 'YES' : 'NO'}`);
//   if (txId) info(`Transaction Number (TxId): ${txId}`);

//   return { lines, totals: { totalDR, totalCR }, audit, balanced, txId };
// }

async function parseGl(accPage) {
  action('Parse GL lines from Transaction Details');

  // 1) GL rows
  const glRows = accPage.locator('div[ng-repeat="glAcc in glAccountList"] div[ng-if="glAcc.glAccId1 != null"] dl.two_dl');
  await glRows.first().waitFor({ state: 'visible', timeout: 20_000 });

  const lines = [];
  for (let i = 0; i < await glRows.count(); i++) {
    const row = glRows.nth(i);
    const name = (await row.locator('dt.auto_height.wid_70 input.text-small').inputValue()).trim();
    const amountText = (await row.locator('dt.auto_height.wid_30 input.text-small').inputValue()).trim();
    const amount = parseFloat(amountText.replace(/,/g, ''));
    const upper = name.toUpperCase();
    const drcr = upper.startsWith('DR') ? 'DR' : upper.startsWith('CR') ? 'CR' : 'UNK';
    const glCode = extractGlCode(name);
    lines.push({ accountName: name, glCode, drcr, amountText, amount });
  }

  // 2) Totals (computed) & balance
  const totalDR = lines.filter(l => l.drcr === 'DR').reduce((s, l) => s + l.amount, 0);
  const totalCR = lines.filter(l => l.drcr === 'CR').reduce((s, l) => s + l.amount, 0);
  const balanced = round2(totalDR) === round2(totalCR);

  // 2a) OPTIONAL: read UI totals (if there are readonly total inputs)
  let uiTotals = null;
  try {
    // This targets read-only inputs; if your UI exposes two totals, we capture them.
    const readonlyInputs = accPage.locator('input.text-small[readonly], input.text-small[ng-readonly="true"]');
    const count = await readonlyInputs.count();
    if (count >= 2) {
      // Use the last two inputs (often totals are at the bottom)
      const v1 = parseFloat((await readonlyInputs.nth(count - 2).inputValue()).replace(/,/g, ''));
      const v2 = parseFloat((await readonlyInputs.nth(count - 1).inputValue()).replace(/,/g, ''));
      // We cannot infer DR vs CR labels reliably, so store both values
      uiTotals = { values: [v1, v2] };
    }
  } catch { /* ignore */ }

  // 3) Audit block
  const audit = {
    journalDate: await accPage.locator('input[name="widgetmodel_transactionVO_txnDateFormat"]').inputValue(),
    datePosted:  await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_datePosted"]').inputValue(),
    timePosted:  await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_timePosted"]').inputValue(),
    postedBy:    await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_postedBy"]').inputValue(),
    postedLocationIP: await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_postedLocation"]').inputValue(),
    transactionPeriod: await accPage.locator('input[name="widgetmodel_transactionVO_txnPeriod"]').inputValue(),
  };

  // 4) Transaction Number (TxId) capture (unchanged)
  let txId = null;
  try {
    const txnNumberInput = accPage.locator('input[name="widgetmodel_transactionVO_txnNumber"]');
    if (await txnNumberInput.count()) {
      txId = (await txnNumberInput.inputValue()).trim() || null;
    }
    if (!txId) {
      const txnLabel = accPage.locator('span[sp-label="lbl.customerTransactionDetailEnquiryWidgetModel.txnNumber"]');
      if (await txnLabel.count()) {
        const dtBlock = txnLabel.locator('xpath=ancestor::dt[1]');
        const inputInDt = dtBlock.locator('input[name*="txnNumber"], input.text-small');
        if (await inputInDt.count()) {
          txId = (await inputInDt.first().inputValue()).trim() || null;
        }
      }
    }
  } catch { /* ignore */ }

  // 5) Log GL lines to console
  console.table(lines.map(l => ({
    DC: l.drcr,
    Code: l.glCode,
    Account: l.accountName,
    Amount: l.amount
  })));

  // 6) Log and return
  await logJSON({ testInfo: null, name: 'GL-Lines', obj: lines });
  info(`Totals → DR: ${totalDR.toFixed(2)} | CR: ${totalCR.toFixed(2)} | Balanced: ${balanced ? 'YES' : 'NO'}`);
  if (txId) info(`Transaction Number (TxId): ${txId}`);

  return { lines, totals: { totalDR, totalCR }, uiTotals, audit, balanced, txId };
}

/* -----------------------------------
   Validator (STANDARD)
   ----------------------------------- */
async function validateAccountingCase({
  accPage, testInfo, input, caseName, // "Booking Amendment" | "Cancellation of Amendment"
  preReqList = [],
  expectedStr = 'Invoice + OPEN present; GL DR equals GL CR (balanced)',
  expectedGross // <-- NEW
}) {
  let txId = null;

  // 1) Open details on Invoice+OPEN
  try {
    await openInvoiceOpenByClickVerify(accPage);
  } catch (e) {
    const expectedOutcome = expectedStr;
    const actualOutcome   = 'Invoice + OPEN NOT FOUND; GL N/A';
    const status = 'FAILED';
    const reason = 'Required row not found: Invoice + OPEN';
    failure(`[${caseName}] ${reason}`);

    const wb = await ensureWorkbook();
addSummaryHeading(wb, 'Retrieve Booking → Cruise Amendment → Cancel amended → Accounting → GL validation');

    const rowTestName = /cancellation/i.test(caseName)
      ? 'Cancel-GL validation'
      : 'Retrieve-Amend-GL validation';

    appendSummaryRowStyled({
      wb,
      testName: rowTestName,
      caseName,
      envName: input.envName,
      product: input.product,
      bookingId: input.bookingId,
      location: input.location,
      currency: input.currency,
      preReq: ['Existing booking id with Cruise', ...preReqList],
      expected: expectedOutcome,
      actual: actualOutcome,
      status,
      reason,
      totalsDR: '',
      totalsCR: '',
      balanced: false,
      txId: ''            // no tx id when row not found
    });
    await saveWorkbook(wb);

    await logJSON({
      testInfo,
      name: `Reason-${caseName}`,
      obj: { error: reason, input, expectedOutcome, actualOutcome, status }
    });
    throw e;
  }

  // 2) Parse GL
  const gl = await parseGl(accPage);
  txId = gl.txId || txId;

  // 3) Actual & status
  const expectedOutcome = expectedStr;
  let actualOutcome = gl.balanced
    ? 'Invoice + OPEN present; GL DR equals GL CR (balanced)'
    : `Invoice + OPEN present; GL DR=${gl.totals.totalDR}, CR=${gl.totals.totalCR}, Balanced=FALSE`;

  let status = gl.balanced ? 'PASSED' : 'FAILED';
  let reason = gl.balanced ? '' : `GL not balanced: DR=${gl.totals.totalDR}, CR=${gl.totals.totalCR}`;

  // 4) STANDARD checks: structure presence + amount equality (code-agnostic with auto-detect fallback)
  if (VALIDATION_LEVEL !== 'minimal') {
    const phaseName = /amendment/i.test(caseName) ? 'Amendment' : 'Cancellation';

    if (/amendment/i.test(caseName)) {
      const travelCRPresent = hasPattern(gl.lines, TRAVEL_REGEX, 'CR');
      const custDRPresent   = hasPattern(gl.lines, CUSTOMER_REGEX, 'DR');

      const travelCRTotal = totalByPattern(gl.lines, TRAVEL_REGEX, 'CR');
      const custDRTotal   = totalByPattern(gl.lines, CUSTOMER_REGEX, 'DR');

      let travelTotal     = travelCRTotal;
      let customerTotal   = custDRTotal;
      let travelPresent   = travelCRPresent;
      let customerPresent = custDRPresent;

      if (!travelPresent || !customerPresent || travelTotal === 0 || customerTotal === 0) {
        const auto = autoDetectExpected(gl.lines, caseName);
        travelTotal     = travelTotal    || auto.travelTotal;
        customerTotal   = customerTotal  || auto.customerTotal;
        travelPresent   = travelPresent  || auto.travelPresent;
        customerPresent = customerPresent|| auto.customerPresent;
        info(`Auto-detect (${phaseName}) → Travel=${travelTotal} Customer=${customerTotal}`);
      }

      const amountsMatch = approxEqual(travelTotal, customerTotal, AMOUNT_TOLERANCE);

      if (!travelPresent || !customerPresent || !amountsMatch) {
        status = 'FAILED';
        const missing = [
          !travelPresent ? 'Travel Control Account (CR)' : null,
          !customerPresent ? 'Customer Account (DR)' : null
        ].filter(Boolean).join(', ');
        const structureIssue = missing ? `Missing expected lines: ${missing}` : '';
        const amountIssue = !amountsMatch
          ? `Travel(CR) ${travelTotal} vs Customer(DR) ${customerTotal} differ > tol ${AMOUNT_TOLERANCE}`
          : '';
        reason = [structureIssue, amountIssue].filter(Boolean).join(' | ');
        actualOutcome += ` | Structure=${travelPresent && customerPresent ? 'OK' : 'INVALID'} | AmountsMatch=${amountsMatch ? 'YES' : 'NO'}`;
      }
    } else {
      const travelDRPresent = hasPattern(gl.lines, TRAVEL_REGEX, 'DR');
      const custCRPresent   = hasPattern(gl.lines, CUSTOMER_REGEX, 'CR');

      const travelDRTotal = totalByPattern(gl.lines, TRAVEL_REGEX, 'DR');
      const custCRTotal   = totalByPattern(gl.lines, CUSTOMER_REGEX, 'CR');

      let travelTotal     = travelDRTotal;
      let customerTotal   = custCRTotal;
      let travelPresent   = travelDRPresent;
      let customerPresent = custCRPresent;

      if (!travelPresent || !customerPresent || travelTotal === 0 || customerTotal === 0) {
        const auto = autoDetectExpected(gl.lines, caseName);
        travelTotal     = travelTotal    || auto.travelTotal;
        customerTotal   = customerTotal  || auto.customerTotal;
        travelPresent   = travelPresent  || auto.travelPresent;
        customerPresent = customerPresent|| auto.customerPresent;
        info(`Auto-detect (${phaseName}) → Travel=${travelTotal} Customer=${customerTotal}`);
      }

      const amountsMatch = approxEqual(travelTotal, customerTotal, AMOUNT_TOLERANCE);

      if (!travelPresent || !customerPresent || !amountsMatch) {
        status = 'FAILED';
        const missing = [
          !travelPresent ? 'Travel Control Account (DR)' : null,
          !customerPresent ? 'Customer Account (CR)' : null
        ].filter(Boolean).join(', ');
        const structureIssue = missing ? `Missing expected lines: ${missing}` : '';
        const amountIssue = !amountsMatch
          ? `Travel(DR) ${travelTotal} vs Customer(CR) ${customerTotal} differ > tol ${AMOUNT_TOLERANCE}`
          : '';
        reason = [structureIssue, amountIssue].filter(Boolean).join(' | ');
        actualOutcome += ` | Structure=${travelPresent && customerPresent ? 'OK' : 'INVALID'} | AmountsMatch=${amountsMatch ? 'YES' : 'NO'}`;
      }
    }
  }
 
  // 4b) Validate GL totals against expected Gross Amount (if provided)
  if (typeof expectedGross === 'number' && !Number.isNaN(expectedGross)) {
    const drMatchesGross = approxEqual(gl.totals.totalDR, expectedGross, AMOUNT_TOLERANCE);
    const crMatchesGross = approxEqual(gl.totals.totalCR, expectedGross, AMOUNT_TOLERANCE);

    // If either side mismatches, fail the case
    if (!drMatchesGross || !crMatchesGross) {
      status = 'FAILED';
      const issues = [];
      if (!drMatchesGross) issues.push(`DR total ${gl.totals.totalDR.toFixed(2)} != Gross ${expectedGross.toFixed(2)}`);
      if (!crMatchesGross) issues.push(`CR total ${gl.totals.totalCR.toFixed(2)} != Gross ${expectedGross.toFixed(2)}`);
      reason = [reason, `Gross mismatch: ${issues.join(' | ')}`].filter(Boolean).join(' | ');
    }

    // UI readonly totals (if captured) should also match gross
    // if (gl.uiTotals?.values?.length >= 2) {
    //   const [ui1, ui2] = gl.uiTotals.values;
    //   const ui1Ok = approxEqual(ui1, expectedGross, AMOUNT_TOLERANCE);
    //   const ui2Ok = approxEqual(ui2, expectedGross, AMOUNT_TOLERANCE);
    //   if (!ui1Ok || !ui2Ok) {
    //     status = 'FAILED';
    //     const uiIssues = [];
    //     if (!ui1Ok) uiIssues.push(`UI total #1 ${ui1.toFixed(2)} != Gross ${expectedGross.toFixed(2)}`);
    //     if (!ui2Ok) uiIssues.push(`UI total #2 ${ui2.toFixed(2)} != Gross ${expectedGross.toFixed(2)}`);
    //     reason = [reason, `UI totals mismatch: ${uiIssues.join(' | ')}`].filter(Boolean).join(' | ');
    //   }
    // }

    actualOutcome += ` | Gross=${expectedGross.toFixed(2)} | DR=${gl.totals.totalDR.toFixed(2)} | CR=${gl.totals.totalCR.toFixed(2)}`;
  }

  (status === 'PASSED' ? success : failure)(`[${caseName}] ${status}${reason ? ' — ' + reason : ''}`);

  // 5) Excel writes
  // const wb = await ensureWorkbook();

  // // Main heading centered & bold (idempotent)
  // addSummaryHeading(wb, 'Retrieve Booking → Cruise Amendment → Cancel amended → Accounting → GL validation');

  // // Per-row Test Case text
  // const rowTestName = /cancellation/i.test(caseName)
  //   ? 'Cancel-GL validation'
  //   : 'Retrieve-Amend-GL validation';

  // // Summary row (keep previous format)
  // appendSummaryRowStyled({
  //   wb,
  //   testName: rowTestName,
  //   caseName,
  //   envName: input.envName,
  //   product: input.product,
  //   bookingId: input.bookingId,
  //   location: input.location,
  //   currency: input.currency,
  //   preReq: ['Existing booking id with Cruise', ...preReqList],
  //   expected: expectedOutcome,
  //   actual: actualOutcome,
  //   status,
  //   reason,
  //   totalsDR: gl.totals.totalDR,
  //   totalsCR: gl.totals.totalCR,
  //   balanced: gl.balanced,
  //   txId               // captured Transaction Number from parseGl
  // });

  // // GL + Audit to correct sheet
  // appendGlAuditCombined({
  //   wb,
  //   caseName,
  //   testName: testInfo.title,
  //   glLines: gl.lines,
  //   audit: gl.audit
  // });

  // await saveWorkbook(wb);

// 5) Excel writes
const wb = await ensureWorkbook();

// SECTION 1: heading + metadata (only once; idempotent)
addSummaryHeading(wb, 'Retrieve Booking → Cruise Amendment → Cancel amended → Accounting → GL validation');
ensureSummarySection1(wb, {
  testCaseName: 'Retrieve Booking → Cruise Amendment → Cancel amended → Accounting → GL validation',
  description: 'Validate GL entries after amendment and cancellation of amendment',
  moduleName: 'iTravel & Accounting',
  // envName: input.envName,
  // executionDate: new Date().toLocaleString() // local format for presentation
});

// SECTION 2: table header (only once), then row per scenario
ensureSummarySection2Header(wb);

const rowTestName = /cancellation/i.test(caseName)
  ? 'Cancel-GL validation'
  : 'Retrieve-Amend-GL validation';

// Compose steps (line-by-line). You can customize these per your flow.
const steps = [
  'Retrieve existing booking',
  'Cruise Amendment',
  'Cancellation of amended',
  'Open Finance & Accounting',
  'Navigate to Customer Transaction List',
  'Search booking number and view transactions',
  'Open Invoice + OPEN transaction details',

];

appendSummaryScenarioRow({
  wb,
  scenarioName: caseName,               // "Booking Amendment" | "Cancellation of Amendment"
  testSteps: steps,
  
envName: input.envName,
  executionDate: new Date().toLocaleString(), // updates every run

  input: {
    bookingId: input.bookingId,
    location: input.location,
    product: input.product,
    currency: input.currency
  },
  preReq: ['Existing booking id with Cruise', ...preReqList],
  expectedOutcome: expectedOutcome,     // can be string or array of strings
  actualOutcome: actualOutcome,         // can be string or array of strings
  status,
  reason,
  txId
});

// GL + Audit to correct sheet (UNCHANGED)
appendGlAuditCombined({
  wb,
  caseName,
  testName: rowTestName, // shows as italic line below the big heading on GL sheets
  glLines: gl.lines,
  audit: gl.audit
});

await saveWorkbook(wb);

  // Evidence JSON (include expectedOutcome/actualOutcome and txId)
  await logJSON({
    testInfo,
    name: `GL-${caseName}`,
    obj: { txId, gl, input, expectedOutcome, actualOutcome, status, reason }
  });

  if (status !== 'PASSED') {
    throw new Error(reason || `${caseName} validation failed`);
  }
}

// async function validateAccountingCase({
//   accPage, testInfo, input, caseName,
//   preReqList = [],
//   expectedStr = 'Invoice + OPEN present; GL DR equals GL CR (balanced)'
// }) {
//   let txId = null;

//   // 1) Open details (Invoice+OPEN for Amendment, Credit Note(Overpayment)+OPEN for Cancellation)
//   try {
//     if (/cancellation/i.test(caseName)) {
//       await openCreditNoteOpenByClickVerify(accPage);   // <-- your new opener for cancellation
//     } else {
//       await openInvoiceOpenByClickVerify(accPage);      // <-- invoice opener for amendment
//     }
//   } catch (e) {
//     // -------- FAILED: row not found. Write Summary SECTION-1 & SECTION-2 safely --------
//     const expectedOutcome = expectedStr;
//     const actualOutcome   = 'Invoice/Credit Note + OPEN NOT FOUND; GL N/A';
//     const status = 'FAILED';
//     const reason = 'Required row not found: Invoice/Credit Note + OPEN';

//     const wb = await ensureWorkbook();                      // ✅ define wb here
//     addSummaryHeading(wb, 'Retrieve Booking → Cruise Amendment → Cancel amended → Accounting → GL validation');
//     ensureSummarySection1(wb, {
//       testCaseName: 'Retrieve Booking → Cruise Amendment → Cancel amended → Accounting → GL validation',
//       description:  'Validate GL entries after amendment and cancellation of amendment',
//       moduleName:   'iTravel & Accounting',
//       envName:      input.envName,
//       executionDate: new Date().toLocaleString()
//     });
//     ensureSummarySection2Header(wb);

//     const steps = [
//       'Open Finance & Accounting',
//       'Navigate to Customer Transaction List',
//       'Search booking number and view transactions',
//       'Open required transaction details',
//       'Parse GL lines and audit details',
//       'Validate expected GL structure and DR=CR'
//     ];

//     appendSummaryScenarioRow({
//       wb,
//       scenarioName: caseName,
//       testSteps: steps,
//       input: {
//         bookingId: input.bookingId, location: input.location,
//         product: input.product, currency: input.currency
//       },
//       preReq: ['Existing booking id with Cruise', ...preReqList],
//       expectedOutcome,
//       actualOutcome,
//       status,
//       reason,
//       txId: ''                                               // no tx id
//     });

//     await saveWorkbook(wb);

//     await logJSON({
//       testInfo,
//       name: `Reason-${caseName}`,
//       obj: { error: reason, input, expectedOutcome, actualOutcome, status }
//     });

//     throw e;                                                // bubble up failure
//   }

//   // 2) Parse GL
//   const gl = await parseGl(accPage);
//   txId = gl.txId || txId;

//   // 3) Outcomes & status (unchanged)
//   const expectedOutcome = expectedStr;
//   let actualOutcome = gl.balanced
//     ? 'Invoice/Credit Note + OPEN present; GL DR equals GL CR (balanced)'
//     : `Invoice/Credit Note + OPEN present; GL DR=${gl.totals.totalDR}, CR=${gl.totals.totalCR}, Balanced=FALSE`;

//   let status = gl.balanced ? 'PASSED' : 'FAILED';
//   let reason = gl.balanced ? '' : `GL not balanced: DR=${gl.totals.totalDR}, CR=${gl.totals.totalCR}`;

//   // 4) Standard checks (amendment vs cancellation)
//   if (VALIDATION_LEVEL !== 'minimal') {
//     const phaseName = /amendment/i.test(caseName) ? 'Amendment' : 'Cancellation';

//     if (/amendment/i.test(caseName)) {
//       // ... your amendment checks (Travel Control CR vs Customer DR) ...
//     } else {
//       // ... your cancellation checks (TPA DR vs Customer CR) ...
//     }
//   }

//   (status === 'PASSED' ? success : failure)(`[${caseName}] ${status}${reason ? ' — ' + reason : ''}`);

//   // 5) Excel writes — ✅ define wb BEFORE using in appendGlAuditCombined
//   const wb = await ensureWorkbook();                        // ✅ define wb here
//   addSummaryHeading(wb, 'Retrieve Booking → Cruise Amendment → Cancel amended → Accounting → GL validation');
//   ensureSummarySection1(wb, {
//     testCaseName: 'Retrieve Booking → Cruise Amendment → Cancel amended → Accounting → GL validation',
//     description:  'Validate GL entries after amendment and cancellation of amendment',
//     moduleName:   'iTravel & Accounting',
//     envName:      input.envName,
//     executionDate: new Date().toLocaleString()
//   });
//   ensureSummarySection2Header(wb);

//   // Section‑2 row content
//   const steps = [
//     'Open Finance & Accounting',
//     'Navigate to Customer Transaction List',
//     'Search booking number and view transactions',
//     'Open required transaction details',
//     'Parse GL lines and audit details',
//     'Validate expected GL structure and DR=CR'
//   ];

//   appendSummaryScenarioRow({
//     wb,
//     scenarioName: caseName,
//     testSteps: steps,
//     input: {
//       bookingId: input.bookingId, location: input.location,
//       product: input.product, currency: input.currency
//     },
//     preReq: ['Existing booking id with Cruise', ...preReqList],
//     expectedOutcome,
//     actualOutcome,
//     status,
//     reason,
//     txId
//   });

//   // ✅ Correct call — pass a real testName string and correct key "glLines"
//   const rowTestName = /cancellation/i.test(caseName)
//     ? 'Cancel-GL validation'
//     : 'Retrieve-Amend-GL validation';

//   appendGlAuditCombined({
//     wb,
//     caseName,
//     testName: rowTestName,
//     glLines: gl.lines,
//     audit: gl.audit
//   });

//   await saveWorkbook(wb);

//   await logJSON({
//     testInfo,
//     name: `GL-${caseName}`,
//     obj: { txId, gl, input, expectedOutcome, actualOutcome, status, reason }
//   });

//   if (status !== 'PASSED') {
//     throw new Error(reason || `${caseName} validation failed`);
//   }
// }


/* -----------------------------------
   Playwright test (CRUISE AMENDMENT)
   ----------------------------------- */

test('Retrieve Booking → Cruise Amendment → Cancel amended → Accounting → GL validation', async ({ page }, testInfo) => {
  const env = (process.env.TEST_ENV || 'sit2').toLowerCase();
  await ensureAuth(page, env);

  if (env === 'sit1') {
    const dashboard = process.env.SIT1_DASHBOARD_URL;
    await page.goto(dashboard);
    await page.waitForResponse(r => r.url().includes('suppliermanifestUrl') && r.ok());
  }

  // Open Selling App
  const sellingAppTile = page.locator('div.widget-item_name:has-text("Selling App")');
  await expect(sellingAppTile).toBeVisible();
  const [sellingAppPage] = await Promise.all([
    page.context().waitForEvent('page'),
    sellingAppTile.click(),
  ]);

  // Retrieve Booking
  const retrieveTab = sellingAppPage.getByRole('tab', { name: /Retrieve\s*Bookings/i });
  if (await retrieveTab.count()) await retrieveTab.first().click();

  const envBookings = bookingIdsByEnv[env] || [];
  if (!envBookings.length) throw new Error(`No booking IDs configured for env: ${env}`);
  const bookingId = envBookings[0];

  const bookingIdInput = sellingAppPage.locator('input[placeholder="Booking Ref No/CartID"]');
  await expect(bookingIdInput).toBeVisible({ timeout: 150000 });
  await bookingIdInput.fill(bookingId);
  const searchButton = sellingAppPage.getByRole('button', { name: 'Search' });
  await Promise.all([
    sellingAppPage.waitForResponse(r => r.url().includes('bookingConfirmationPageV1.html') && r.ok()),
    searchButton.click(),
  ]);

  // Perform Cruise Amendment (placeholder UI — replace with Cruise selectors)
  // action('Perform Cruise Amendment (adjust fares/taxes/penalties as per scenario)');
  // await sellingAppPage.locator('span[sp-label="label.bookingConfirmation.button.addItem"]').click();
  // await sellingAppPage.locator('span.width_100_imp.mar_0.no-border.ng-binding').filter({ hasText: 'Hotel' }).first().waitFor({ state: 'visible', timeout: 60000 });
  // await sellingAppPage.locator('span.width_100_imp.mar_0.no-border.ng-binding', { hasText: 'Hotel' }).first().click();

  // Location (static fallback by env)
  // const locationsByEnv = { sit1: 'New York', sit2: 'Miami', staging2: 'Miami' };
  // const targetLocation = (process.env.TEST_LOCATION?.trim()) || locationsByEnv[env];
  // const locationInput = sellingAppPage.locator('#htl_location');
  // await expect(locationInput).toBeVisible({ timeout: 10000 });
  // await locationInput.fill(targetLocation);
  // const popupId = await locationInput.getAttribute('aria-owns');
  // let listbox;
  // if (popupId) {
  //   listbox = sellingAppPage.locator(`#${popupId}`);
  //   await listbox.waitFor({ state: 'visible', timeout: 30000 });
  // } else {
  //   listbox = sellingAppPage.locator('ul[role="listbox"][aria-hidden="false"]').first();
  //   await expect(listbox).toBeVisible({ timeout: 30000 });
  // }
  // const matchingSuggestion = listbox.locator('li', { hasText: new RegExp(targetLocation, 'i') }).first();
  // if (await matchingSuggestion.count()) await matchingSuggestion.click();
  // else await listbox.locator('li').first().click();
  // const searchBtn = sellingAppPage.locator('button[sp-label="label.hotel.Search"]');
  // await expect(searchBtn).toBeEnabled({ timeout: 15000 });
  // await searchBtn.click();

//Perform Cruise Amendment (adjust fares/taxes/penalties as per scenario)
await action('Perform Cruise Amendment (adjust fares/taxes/penalties as per scenario)');

await sellingAppPage.locator('span[sp-label="label.bookingConfirmation.button.addItem"]').click();

// Open "Activity"
const activityTile = sellingAppPage
  .locator('span.width_100_imp.mar_0.no-border.ng-binding')
  .filter({ hasText: 'Activity' })
  .first();

await activityTile.waitFor({ state: 'visible', timeout: 60000 });
await activityTile.click();

// Resolve location target (env fallback)
const locationsByEnv = { sit1: 'Miami', sit2: 'Miami', staging2: 'Miami' };
const targetLocation = (process.env.TEST_LOCATION?.trim()) || locationsByEnv[env];

// === ACTIVITY location input ===
const locationInput = sellingAppPage.locator('input[name="activitySearch_location"]');
await expect(locationInput).toBeVisible({ timeout: 10000 });
await locationInput.fill(targetLocation);

// Handle dynamic typeahead popup
const popupId = await locationInput.getAttribute('aria-owns');
let listbox;

if (popupId) {
  listbox = sellingAppPage.locator(`#${popupId}`);
  await listbox.waitFor({ state: 'visible', timeout: 30000 });
} else {
  listbox = sellingAppPage.locator('ul[role="listbox"][aria-hidden="false"]').first();
  await expect(listbox).toBeVisible({ timeout: 30000 });
}

const matchingSuggestion = listbox.locator('li', { hasText: new RegExp(targetLocation, 'i') }).first();
if (await matchingSuggestion.count()) {
  await matchingSuggestion.click();
} else {
  await listbox.locator('li').first().click();
}

// === ACTIVITY search button ===
const searchBtn = sellingAppPage.locator('button[sp-label="label.activitywidget.search"]');
await expect(searchBtn).toBeEnabled({ timeout: 15000 });
await searchBtn.click();

  // Book first hotel result
  const bookButton = sellingAppPage.locator('button.btn.btn-default.btn-orange.right.mar_b_10.ng-scope').first();
  await expect(bookButton).toBeVisible({ timeout: 20000 });
  await bookButton.click();

  // Capture amended item (name/code)
  const amendedItem = await sellingAppPage.evaluate(() => {
    const name = document.querySelector('span.tiltletext_01.dblack.fz14.dot-view.width_100.left.ng-binding')?.innerText;
    const code = document.querySelector('div.gray.fz14.ng-binding')?.innerText;
    return { name: name || 'Unknown', code: code || 'Unknown', type: 'Hotel' };
  });
  await fs.promises.writeFile('amendedItems.json', JSON.stringify(amendedItem), 'utf8');
  // (Removed Gross & Currency capture)
  // Continue through passenger/payment/confirm
  const continueButton = sellingAppPage.locator('button[ng-click="submitPassForAddItem()"]');
  await expect(continueButton).toBeVisible({ timeout: 19000 });
  await continueButton.click();

  const saveAndContinueBtn = sellingAppPage.locator('button.btn.btn-orange.ga-nbcpi__saveandcontinue-btn');
  await expect(saveAndContinueBtn).toBeVisible({ timeout: 19000 });
  await expect(saveAndContinueBtn).toBeEnabled({ timeout: 19000 });
  await saveAndContinueBtn.click();

  const proceedToBookingBtn = sellingAppPage.locator('button[sp-label="label.additemrevisionsummary.ProceedToBooking"]');
  const proceedInconsistencyBtn = sellingAppPage.locator('button[sp-label="label.bookingConfirmation.SkipInconsistencyPopup"]');
  try {
    await proceedToBookingBtn.waitFor({ state: 'visible', timeout: 6000 });
    await expect(proceedToBookingBtn).toBeEnabled();
    await proceedToBookingBtn.click();
  } catch {
    await proceedInconsistencyBtn.waitFor({ state: 'visible', timeout: 30000 });
    await expect(proceedInconsistencyBtn).toBeEnabled();
    await proceedInconsistencyBtn.click();
    await expect(proceedToBookingBtn).toBeVisible({ timeout: 60000 });
    await proceedToBookingBtn.click();
  }
    // await sellingAppPage.waitForLoadState('networkidle'); 
  // Payment page
  const paymentHeader = sellingAppPage.locator('h5[sp-label="label.Form.of.Payment"]');
  try {
    await paymentHeader.waitFor({ state: 'visible', timeout: 6000 });
    const cashOption = sellingAppPage.getByRole('link', { name: /^Cash$/ }).first();
    await expect(cashOption).toBeVisible({ timeout: 15000 });
    await cashOption.click();

    const addButton = sellingAppPage.locator('button[ng-click="handleAddFromPopup()"]');
    await expect(addButton).toBeVisible({ timeout: 15000 });
    await addButton.click();

    const addPaymentBtn = sellingAppPage.locator('button[ng-click="addOrUpdatePayment(\'CA\')"]');
    await addPaymentBtn.waitFor({ state: 'visible', timeout: 15000 });
    await addPaymentBtn.click();

    const removePaymentLink = sellingAppPage.locator(
      'div:has(span:has-text("Payment Card")) a.clse.ng-scope[title="Remove Payment"]'
    ).first();
    if (await removePaymentLink.isVisible()) await removePaymentLink.click();

    const proceedBookingBtn = sellingAppPage.locator('button.ga-nbcpyi__proceedbooking-btn');
    await expect(proceedBookingBtn).toBeVisible({ timeout: 15000 });
    await expect(proceedBookingBtn).toBeEnabled({ timeout: 15000 });
    await proceedBookingBtn.click();

    const confirmPopupBtn = sellingAppPage.locator('button[ng-click="confirmOverPayment()"]');
    try { await confirmPopupBtn.waitFor({ state: 'visible', timeout: 10000 }); await confirmPopupBtn.click(); } catch {}
  } catch {
    console.log('⚠ Payment page not detected, skipping payment flow');
  }

    // For now, proceed to "Confirm & Exit" to reach accounting validation.
await sellingAppPage.waitForTimeout(1000);
// Capture Gross Amount after Amendment
const grossAfterAmend = await captureGrossAmountFromSelling(sellingAppPage);
await logJSON({ testInfo, name: 'GrossAfterAmend', obj: grossAfterAmend });
``


  // (Optional) payment flow removed for currency capture purposes
  // Confirm & Exit
  const confirmExitBtn = sellingAppPage.locator('span[sp-label="label.bookingConfirmation.lastbuttons.confirmExit"]');
  await confirmExitBtn.waitFor({ state: 'visible', timeout: 160000 });
  await confirmExitBtn.click();
  await sellingAppPage.waitForLoadState('networkidle');

  // Input model for Summary (NO scenario/userRole/amended item); currency from env only
  const retrieveId = bookingId;
  const input = {
    envName: env,
    product: 'Activity',
    bookingId: retrieveId,
    location: targetLocation,
    currency: process.env.CURRENCY || 'EUR'  // removed dynamic currency capture
  };
  await logJSON({ testInfo, name: 'Input', obj: input });

  /* -------------------------------
     Accounting: Booking Amendment
     ------------------------------- */
  await test.step('Accounting: GL validation (Booking Amendment)', async () => {
    const accountingUrl = getAccountingUrl(env);
    const accPage = await sellingAppPage.context().newPage();
    await accPage.goto(accountingUrl, { waitUntil: 'domcontentloaded' });
    await accPage.waitForLoadState('networkidle');

    const financeRoot = accPage.locator('li[ng-mouseover="onHover($event)"]').filter({ has: accPage.locator('span.financial') }).first();
    await expect(financeRoot).toBeVisible({ timeout: 10_000 });
    await financeRoot.hover();

    const financeSub = financeRoot.locator('ul.sub');
    await expect(financeSub).toBeVisible({ timeout: 10_000 });
    await financeSub.locator('h1.h1_financial').first().click();

    const customerEnquiries = financeSub.locator('a.financeandaccounts\\.customerEnquiries').first();
    await expect(customerEnquiries).toBeVisible({ timeout: 16_000 });
    await customerEnquiries.click();

    const enquiriesLevel2 = customerEnquiries.locator('xpath=following-sibling::ul[contains(@class,"sublvl1")]');
    await enquiriesLevel2.waitFor({ state: 'visible', timeout: 16_000 });

    const transactionList = enquiriesLevel2.locator('a.financeandaccounts\\.customerEnquiries\\.CustomerTransactionListEnquiry').first();
    await expect(transactionList).toBeVisible({ timeout: 16_000 });
    await transactionList.click();

    await accPage.waitForLoadState('networkidle');

    const bookingNumberInput = accPage.locator('#bookingNumber');
    await expect(bookingNumberInput).toBeVisible({ timeout: 15_000 });
    await bookingNumberInput.fill(retrieveId);

    const viewTransactionsBtn = accPage.locator('input#btnView');
    await expect(viewTransactionsBtn).toBeVisible({ timeout: 15_000 });
    await viewTransactionsBtn.click();

    const grid = accPage.locator('.ui-grid-viewport, .ui-grid, table');
    await expect(grid.first()).toBeVisible({ timeout: 30_000 });

    await validateAccountingCase({
      accPage,
      testInfo,
      input,
      caseName: 'Booking Amendment',
      preReqList: [
        'Cruise booking amended',
        'Customer Transaction List opened for booking'
      ],
      expectedStr: 'Invoice + OPEN present; correct GL accounts; DR=CR; Audit captured',
      expectedGross: grossAfterAmend?.amount   // <-- pass captured amount
    });

    const amendShot = await accPage.screenshot({ fullPage: true });
    await testInfo.attach('GL-Amendment.png', { body: amendShot, contentType: 'image/png' });
    await fs.promises.writeFile('GL-Amendment.png', amendShot);
  });

  /* ---------------------------------------
     Cancel amended item (placeholder)
     --------------------------------------- */
       await test.step('Return to Selling App (reuse original tab)', async () => {
    const sellingUrl = getSellingUrl(env);
    await sellingAppPage.bringToFront();
    await sellingAppPage.goto(sellingUrl, { waitUntil: 'domcontentloaded' });
    await sellingAppPage.waitForLoadState('networkidle');
  });

  await test.step('Retrieve Bookings again', async () => {
    const retrieveBookingTab = sellingAppPage.getByRole('tab', { name: /Retrieve\s*Bookings/i });
    await expect(retrieveBookingTab).toBeVisible({ timeout: 10_000 });
    await retrieveBookingTab.click();
    await sellingAppPage.waitForTimeout(2_000);

    const bookingIdInput2 = sellingAppPage.locator('input[placeholder="Booking Ref No/CartID"]');
    await expect(bookingIdInput2).toBeVisible({ timeout: 10_000 });
    await bookingIdInput2.fill(retrieveId);

    await sellingAppPage.waitForTimeout(2_000);

    const searchButton2 = sellingAppPage.getByRole('button', { name: 'Search' });
    await expect(searchButton2).toBeVisible({ timeout: 30_000 });

    await Promise.all([
      sellingAppPage.waitForResponse(r => r.url().includes('bookingConfirmationPageV1.html') && r.ok()),
      searchButton2.click(),
    ]);
  });
  // await test.step('Cancel amended item', async () => {
  //   await sellingAppPage.waitForLoadState('networkidle');

  //   let amendedItemFromFile = null;
  //   try {
  //     const jsonText = await fs.promises.readFile('amendedItems.json', 'utf8');
  //     amendedItemFromFile = JSON.parse(jsonText);
  //   } catch (e) { info(`Could not load amendedItems.json: ${e.message}`); }

  //   const hotelName = (amendedItemFromFile?.name ?? '').trim();
  //   if (!hotelName) {
  //     info('Amended item name not available; skipping cancellation by name match.');
  //     return;
  //   }

  //   const hotelRows = sellingAppPage.locator(`xpath=//span[contains(text(),"${hotelName}")]/ancestor::div[contains(@class,"grad_wrp")]`);
  //   await hotelRows.first().waitFor({ state: 'visible', timeout: 60_000 });

  //   const latestRow = hotelRows.nth((await hotelRows.count()) - 1);
  //   await latestRow.scrollIntoViewIfNeeded();

  //   const cancelLink = latestRow.locator('a.bkg_a_holdr.act_08');
  //   await expect(cancelLink).toBeVisible({ timeout: 10_000 });
  //   await cancelLink.click();
  //   await sellingAppPage.waitForTimeout(1500);

  //   const saveCancelBtn = sellingAppPage.locator('button[ng-click="saveCancelItem()"]');
  //   await expect(saveCancelBtn).toBeVisible({ timeout: 16_000 });
  //   await sellingAppPage.waitForTimeout(2_000);
  //   await saveCancelBtn.click();

  //   await sellingAppPage.waitForTimeout(2_000);
  //   await sellingAppPage.waitForLoadState('networkidle');

  //   await sellingAppPage.screenshot({ path: 'AfterCancellingItems.png' });
  // });


  
await test.step('Cancel amended item', async () => {
  await sellingAppPage.waitForLoadState('networkidle');

  let amendedItemFromFile = null;
  try {
    const jsonText = await fs.promises.readFile('amendedItems.json', 'utf8');
    amendedItemFromFile = JSON.parse(jsonText);
  } catch (e) { info(`Could not load amendedItems.json: ${e.message}`); }

  const hotelName = (amendedItemFromFile?.name ?? '').trim();
  if (!hotelName) {
    info('Amended item name not available; skipping cancellation by name match.');
    return;
  }

  // ⬇️ UPDATED: target Activity rows via the bound activity name span
  const hotelRows = sellingAppPage.locator(
    `xpath=//span[@text="activityDetailsVO.activityName" and contains(@class,"ng-binding") and contains(normalize-space(.),"${hotelName}")]/ancestor::div[contains(@class,"det_row")]`
  );

  await hotelRows.first().waitFor({ state: 'visible', timeout: 60_000 });

  const latestRow = hotelRows.nth((await hotelRows.count()) - 1);
  await latestRow.scrollIntoViewIfNeeded();

  // Cancel action (same selector; present in Activity DOM)
  const cancelLink = latestRow.locator('a.bkg_a_holdr.act_08');
  await expect(cancelLink).toBeVisible({ timeout: 10_000 });
  await cancelLink.click();
  await sellingAppPage.waitForTimeout(1500);

  // Save/Confirm cancel (same selector)
  const saveCancelBtn = sellingAppPage.locator('button[ng-click="saveCancelItem()"]');
  await expect(saveCancelBtn).toBeVisible({ timeout: 16_000 });
  await sellingAppPage.waitForTimeout(2_000);
  await saveCancelBtn.click();

  await sellingAppPage.waitForTimeout(2_000);
  await sellingAppPage.waitForLoadState('networkidle');
 
// Capture Gross Amount after Cancellation
const grossAfterCancel = await captureGrossAmountFromSelling(sellingAppPage);
await logJSON({ testInfo, name: 'GrossAfterCancel', obj: grossAfterCancel });

  await sellingAppPage.screenshot({ path: 'AfterCancellingItems.png' });




  /* ---------------------------------------
     Accounting: Cancellation of Amendment
     --------------------------------------- */
  await test.step('Accounting: GL validation (Cancellation of Amendment)', async () => {
    const accountingUrl = getAccountingUrl(env);
    const accPage2 = await sellingAppPage.context().newPage();
    await accPage2.goto(accountingUrl, { waitUntil: 'domcontentloaded' });
    await accPage2.waitForLoadState('networkidle');

    const financeRoot2 = accPage2.locator('li[ng-mouseover="onHover($event)"]').filter({ has: accPage2.locator('span.financial') }).first();
    await expect(financeRoot2).toBeVisible({ timeout: 10_000 });
    await financeRoot2.hover();

    const financeSub2 = financeRoot2.locator('ul.sub');
    await expect(financeSub2).toBeVisible({ timeout: 10_000 });
    await financeSub2.locator('h1.h1_financial').first().click();

    const customerEnquiries2 = financeSub2.locator('a.financeandaccounts\\.customerEnquiries').first();
    await expect(customerEnquiries2).toBeVisible({ timeout: 16_000 });
    await customerEnquiries2.click();

    const enquiriesLevel2b = customerEnquiries2.locator('xpath=following-sibling::ul[contains(@class,"sublvl1")]');
    await enquiriesLevel2b.waitFor({ state: 'visible', timeout: 16_000 });

    const transactionList2 = enquiriesLevel2b.locator('a.financeandaccounts\\.customerEnquiries\\.CustomerTransactionListEnquiry').first();
    await expect(transactionList2).toBeVisible({ timeout: 16_000 });
    await transactionList2.click();

    await accPage2.waitForLoadState('networkidle');

    const bookingNumberInput2 = accPage2.locator('#bookingNumber');
    await expect(bookingNumberInput2).toBeVisible({ timeout: 15_000 });
    await bookingNumberInput2.fill(retrieveId);

    const viewTransactionsBtn2 = accPage2.locator('input#btnView');
    await expect(viewTransactionsBtn2).toBeVisible({ timeout: 15_000 });
    await viewTransactionsBtn2.click();

    const grid2 = accPage2.locator('.ui-grid-viewport, .ui-grid, table');
    await expect(grid2.first()).toBeVisible({ timeout: 30_000 });

    const inputCancel = { ...input }; // same summary inputs
    await validateAccountingCase({
      accPage: accPage2,
      testInfo,
      input: inputCancel,
      caseName: 'Cancellation of Amendment',
      preReqList: [
        'Amended Cruise item cancelled',
        'Customer Transaction List opened for booking (post-cancel)'
      ],
      expectedStr: 'Invoice  + OPEN present; correct GL accounts ; Audit captured',
      expectedGross: grossAfterCancel?.amount  // <-- pass captured amount
    });

    const shot = await accPage2.screenshot({ fullPage: true });
    await testInfo.attach('GL-AfterCancellation.png', { body: shot, contentType: 'image/png' });
    await fs.promises.writeFile('GL-AfterCancellation.png', shot);
  });

  success('Cruise Amendment test completed');
});
});