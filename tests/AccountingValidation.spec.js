
// import { test, expect } from '@playwright/test';
// import { ensureAuth } from '../helpers/auth.js';
// import { allure } from 'allure-playwright';
// import dotenv from 'dotenv';
// import fs from 'fs';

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
//   sit1: ['BQ2222','AAAA8C', 'A49N22', 'G22276'],
//   sit2: ['10030534'],
//   staging2: ['10000753', '10008790'],
// };

// /* -----------------------------------
//    Helpers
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
//   try { allure.addAttachment(`${name}.json`, text, 'application/json'); } catch {}
// }

// /** Parse strings like "EUR 3,307.00" -> { currency: 'EUR', amount: 3307.00 } */
// function parseCurrencyAmount(raw) {
//   if (!raw) return { currency: '', amount: NaN, raw: '' };
//   const text = String(raw).trim();
//   const m = text.match(/^([A-Z]{3})\s+(.*)$/);
//   const currency = m ? m[1] : '';
//   const amtStr = m ? m[2] : text;
//   const amount = parseFloat(amtStr.replace(/[^\d.-]/g, ''));
//   return { currency, amount, raw: text };
// }

// async function captureGrossAmountFromSelling(sellingAppPage) {
//   const container = sellingAppPage
//     .locator('div.amt_holder.ng-scope')
//     .filter({ has: sellingAppPage.locator('span[sp-label="label.bookingConfirmation.grossAmount"]') })
//     .first();

//   await container.waitFor({ state: 'visible', timeout: 15_000 });
//   const valueSpan = container.locator('span.ng-binding').first();
//   const rawText = (await valueSpan.textContent())?.trim() || '';
//   return parseCurrencyAmount(rawText);
// }

// /* ---------------------------
//    GL parsing + validation
//    --------------------------- */
// const AMOUNT_TOLERANCE = Number(process.env.AMOUNT_TOLERANCE ?? 0.01);
// const VALIDATION_LEVEL = (process.env.VALIDATION_LEVEL || 'standard').toLowerCase(); // 'minimal' | 'standard' | 'strict'
// const TRAVEL_REGEX   = new RegExp(process.env.CRUISE_TRAVEL_REGEX   || 'Travel\\s*Control', 'i');
// const CUSTOMER_REGEX = new RegExp(process.env.CRUISE_CUSTOMER_REGEX || 'Customer\\s*Account', 'i');

// function approxEqual(a, b, tol = AMOUNT_TOLERANCE) {
//   const na = Number(a), nb = Number(b);
//   if (Number.isNaN(na) || Number.isNaN(nb)) return false;
//   return Math.abs(na - nb) <= tol;
// }
// function extractGlCode(raw) {
//   const mAlpha = String(raw).match(/[DdRrCc][Rr]\s*[-–]\s*([A-Za-z0-9]+)\b/);
//   if (mAlpha) return mAlpha[1];
//   const mNum = String(raw).match(/[-–]\s*(\d{3,})\b/);
//   return mNum ? mNum[1] : null;
// }
// function hasPattern(lines, regex, dc) {
//   return lines.some(l => regex.test(l.accountName) && (!dc || l.drcr === dc));
// }
// function totalByPattern(lines, regex, dc) {
//   return lines
//     .filter(l => regex.test(l.accountName) && (!dc || l.drcr === dc))
//     .reduce((s, l) => s + (Number(l.amount) || 0), 0);
// }
// function autoDetectExpected(glLines, caseName) {
//   const isAmend = /amendment/i.test(caseName);
//   const crLines = glLines.filter(l => l.drcr === 'CR');
//   const drLines = glLines.filter(l => l.drcr === 'DR');
//   const preferTravelName = (lines) =>
//     lines.find(l => /Travel\s*Control/i.test(l.accountName)) || lines[0] || null;
//   const travelLine   = isAmend ? preferTravelName(crLines) : preferTravelName(drLines);
//   const customerLine = isAmend ? (drLines[0] || null)      : (crLines[0] || null);
//   return {
//     travelTotal:   travelLine   ? Number(travelLine.amount)   : 0,
//     customerTotal: customerLine ? Number(customerLine.amount) : 0,
//     travelPresent: !!travelLine, customerPresent: !!customerLine
//   };
// }

// async function openInvoiceOpenByClickVerify(accPage) {
//   const trxPanel = accPage.getByRole('tabpanel', { name: /Customer Transaction List/i });
//   await expect(trxPanel).toBeVisible({ timeout: 10_000 });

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
//     const pagerSelect = trxPanel.locator('.ui-grid-pager-panel:not(.ng-hide) .ui-grid-pager-row-count-picker select').first();
//     await pagerSelect.scrollIntoViewIfNeeded();
//     await expect(pagerSelect).toBeVisible({ timeout: 10_000 });
//     try { await pagerSelect.selectOption({ label: '100' }); } catch { await pagerSelect.selectOption('number:100'); }
//     await accPage.waitForTimeout(300);

//     if (!(await tryScrollSearch())) {
//       const nextBtn = trxPanel.locator('.ui-grid-pager-next');
//       for (let i = 0; i < 50; i++) {
//         if ((await nextBtn.count()) === 0 || (await nextBtn.getAttribute('disabled')) !== null) break;
//         await nextBtn.click();
//         await accPage.waitForTimeout(350);
//         if (await tryScrollSearch()) break;
//       }
//     }
//   }

//   const invoiceOpen = accPage.locator('.ui-grid-row, [role="row"]').filter({
//     has: accPage.locator('div.ui-grid-cell-contents', { hasText: 'Invoice' }),
//   }).filter({
//     has: accPage.locator('div.ui-grid-cell-contents', { hasText: 'OPEN' }),
//   }).first();

//   await expect(invoiceOpen).toBeVisible({ timeout: 30_000 });
//   const viewIcon = invoiceOpen.locator('span.m_view.ng-scope[ng-click*="getTransactionDetails"]').first();
//   await expect(viewIcon).toBeVisible({ timeout: 20_000 });
//   await viewIcon.click();
// }

// const round2 = (n) => Math.round(n * 100);

// async function parseGl(accPage) {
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

//   console.table(lines.map(l => ({ DC: l.drcr, Code: l.glCode, Account: l.accountName, Amount: l.amount })));
//   await logJSON({ testInfo: null, name: 'GL-Lines', obj: lines });
//   return { lines, totals: { totalDR, totalCR }, audit, balanced, txId };
// }

// /* ---------------------------
//    Validation (soft-fail)
//    --------------------------- */
// async function validateAccountingCase({
//   accPage, testInfo, input, caseName,
//   preReqList = [],
//   expectedStr = 'Invoice + OPEN present; GL DR equals GL CR (balanced)',
//   expectedGross
// }) {
//   allure.suite('Finance & Accounting Validation');
//   allure.feature('GL Validation');
//   allure.story(caseName);
//   allure.severity('critical');

//   for (const [k, v] of Object.entries(input || {})) {
//     if (v !== undefined && v !== null && v !== '') {
//       allure.parameter(k, String(v));
//     }
//   }

//   let txId = null;

//   // Open details (soft)
//   let opened = true;
//   await allure.step('Open Invoice + OPEN transaction', async () => {
//     try {
//       await openInvoiceOpenByClickVerify(accPage);
//     } catch (e) {
//       opened = false;
//       allure.addAttachment('OpenInvoiceError', e?.message || String(e), 'text/plain');
//     }
//   });

//   if (!opened) {
//     const expectedOutcome = expectedStr;
//     const actualOutcome   = 'Invoice + OPEN NOT FOUND; GL N/A';
//     const status = 'FAILED';
//     const reason = 'Required row not found: Invoice + OPEN';
//     failure(`[${caseName}] ${reason}`);
//     await logJSON({ testInfo, name: `Reason-${caseName}`, obj: { error: reason, input, expectedOutcome, actualOutcome, status } });
//     allure.addAttachment('Validation Summary', `${status}\n${reason}\n${actualOutcome}`, 'text/plain');
//     expect.soft(status).toBe('PASSED');
//     return { status, reason, txId: null, gl: null };
//   }

//   // Parse GL
//   const gl = await allure.step('Parse GL lines and audit', async () => {
//     const parsed = await parseGl(accPage);
//     if (parsed?.txId) txId = parsed.txId;
//     allure.addAttachment('GL lines (JSON)', JSON.stringify(parsed.lines, null, 2), 'application/json');
//     return parsed;
//   });

//   // Status logic
//   const expectedOutcome = expectedStr;
//   let actualOutcome = gl.balanced
//     ? 'Invoice + OPEN present; GL DR equals GL CR (balanced)'
//     : `Invoice + OPEN present; GL DR=${gl.totals.totalDR}, CR=${gl.totals.totalCR}, Balanced=FALSE`;

//   let status = gl.balanced ? 'PASSED' : 'FAILED';
//   let reason = gl.balanced ? '' : `GL not balanced: DR=${gl.totals.totalDR}, CR=${gl.totals.totalCR}`;

//   if (VALIDATION_LEVEL !== 'minimal') {
//     await allure.step('Validate structure and amounts', async () => {
//       const phaseName = /amendment/i.test(caseName) ? 'Amendment' : 'Cancellation';

//       if (/amendment/i.test(caseName)) {
//         const travelCRPresent = hasPattern(gl.lines, TRAVEL_REGEX, 'CR');
//         const custDRPresent   = hasPattern(gl.lines, CUSTOMER_REGEX, 'DR');
//         let travelTotal     = totalByPattern(gl.lines, TRAVEL_REGEX, 'CR');
//         let customerTotal   = totalByPattern(gl.lines, CUSTOMER_REGEX, 'DR');
//         let travelPresent   = travelCRPresent;
//         let customerPresent = custDRPresent;

//         if (!travelPresent || !customerPresent || travelTotal === 0 || customerTotal === 0) {
//           const auto = autoDetectExpected(gl.lines, caseName);
//           travelTotal     = travelTotal    || auto.travelTotal;
//           customerTotal   = customerTotal  || auto.customerTotal;
//           travelPresent   = travelPresent  || auto.travelPresent;
//           customerPresent = customerPresent|| auto.customerPresent;
//         }

//         const amountsMatch = approxEqual(travelTotal, customerTotal, AMOUNT_TOLERANCE);

//         if (!travelPresent || !customerPresent || !amountsMatch) {
//           status = 'FAILED';
//           const missing = [
//             !travelPresent ? 'Travel Control Account (CR)' : null,
//             !customerPresent ? 'Customer Account (DR)' : null
//           ].filter(Boolean).join(', ');
//           const structureIssue = missing ? `Missing expected lines: ${missing}` : '';
//           const amountIssue = !amountsMatch
//             ? `Travel(CR) ${travelTotal} vs Customer(DR) ${customerTotal} differ > tol ${AMOUNT_TOLERANCE}`
//             : '';
//           reason = [structureIssue, amountIssue].filter(Boolean).join(' | ');
//           actualOutcome += ` | Structure=${travelPresent && customerPresent ? 'OK' : 'INVALID'} | AmountsMatch=${amountsMatch ? 'YES' : 'NO'}`;
//         }
//       } else {
//         const travelDRPresent = hasPattern(gl.lines, TRAVEL_REGEX, 'DR');
//         const custCRPresent   = hasPattern(gl.lines, CUSTOMER_REGEX, 'CR');
//         let travelTotal     = totalByPattern(gl.lines, TRAVEL_REGEX, 'DR');
//         let customerTotal   = totalByPattern(gl.lines, CUSTOMER_REGEX, 'CR');
//         let travelPresent   = travelDRPresent;
//         let customerPresent = custCRPresent;

//         if (!travelPresent || !customerPresent || travelTotal === 0 || customerTotal === 0) {
//           const auto = autoDetectExpected(gl.lines, caseName);
//           travelTotal     = travelTotal    || auto.travelTotal;
//           customerTotal   = customerTotal  || auto.customerTotal;
//           travelPresent   = travelPresent  || auto.travelPresent;
//           customerPresent = customerPresent|| auto.customerPresent;
//         }

//         const amountsMatch = approxEqual(travelTotal, customerTotal, AMOUNT_TOLERANCE);

//         if (!travelPresent || !customerPresent || !amountsMatch) {
//           status = 'FAILED';
//           const missing = [
//             !travelPresent ? 'Travel Control Account (DR)' : null,
//             !customerPresent ? 'Customer Account (CR)' : null
//           ].filter(Boolean).join(', ');
//           const structureIssue = missing ? `Missing expected lines: ${missing}` : '';
//           const amountIssue = !amountsMatch
//             ? `Travel(DR) ${travelTotal} vs Customer(CR) ${customerTotal} differ > tol ${AMOUNT_TOLERANCE}`
//             : '';
//           reason = [structureIssue, amountIssue].filter(Boolean).join(' | ');
//           actualOutcome += ` | Structure=${travelPresent && customerPresent ? 'OK' : 'INVALID'} | AmountsMatch=${amountsMatch ? 'YES' : 'NO'}`;
//         }
//       }
//     });
//   }

//   if (typeof expectedGross === 'number' && !Number.isNaN(expectedGross)) {
//     const drMatchesGross = approxEqual(gl.totals.totalDR, expectedGross, AMOUNT_TOLERANCE);
//     const crMatchesGross = approxEqual(gl.totals.totalCR, expectedGross, AMOUNT_TOLERANCE);

//     if (!drMatchesGross || !crMatchesGross) {
//       status = 'FAILED';
//       const issues = [];
//       if (!drMatchesGross) issues.push(`DR total ${gl.totals.totalDR.toFixed(2)} != Gross ${expectedGross.toFixed(2)}`);
//       if (!crMatchesGross) issues.push(`CR total ${gl.totals.totalCR.toFixed(2)} != Gross ${expectedGross.toFixed(2)}`);
//       reason = [reason, `Gross mismatch: ${issues.join(' | ')}`].filter(Boolean).join(' | ');
//     }
//     actualOutcome += ` | Gross=${expectedGross.toFixed(2)} | DR=${gl.totals.totalDR.toFixed(2)} | CR=${gl.totals.totalCR.toFixed(2)}`;
//   }

//   (status === 'PASSED' ? success : failure)(`[${caseName}] ${status}${reason ? ' — ' + reason : ''}`);
//   await logJSON({ testInfo, name: `GL-${caseName}`, obj: { txId, gl, input, expectedOutcome, actualOutcome, status, reason } });

//   expect.soft(status).toBe('PASSED'); // continue execution
//   return { status, reason, txId, gl };
// }

// /* -----------------------------------
//    Test: Full flow
//    ----------------------------------- */
// test('Retrieve Booking → Cruise Amendment → Cancel amended → Accounting → GL validation', async ({ page }, testInfo) => {
//   const env = (process.env.TEST_ENV || 'sit2').toLowerCase();
//   await ensureAuth(page, env);

//   if (env === 'sit1') {
//     const dashboard = process.env.SIT1_DASHBOARD_URL;
//     await page.goto(dashboard);
//     await page.waitForResponse(r => r.url().includes('suppliermanifestUrl') && r.ok());
//   }

//   allure.suite('Cruise Booking Lifecycle');
//   allure.feature('Amendment & Cancellation');
//   allure.owner('QA - Accounting');
//   allure.severity('critical');
//   allure.parameter('Environment', env);

//   // Open Selling App
//   const sellingAppTile = page.locator('div.widget-item_name:has-text("Selling App")');
//   await expect(sellingAppTile).toBeVisible();
//   const [sellingAppPage] = await Promise.all([
//     page.context().waitForEvent('page'),
//     sellingAppTile.click(),
//   ]);

//   // Retrieve Booking
//   const retrieveTab = sellingAppPage.getByRole('tab', { name: /Retrieve\s*Bookings/i });
//   if (await retrieveTab.count()) await retrieveTab.first().click();

//   const envBookings = bookingIdsByEnv[env] || [];
//   if (!envBookings.length) throw new Error(`No booking IDs configured for env: ${env}`);
//   const bookingId = envBookings[0];

//   const bookingIdInput = sellingAppPage.locator('input[placeholder="Booking Ref No/CartID"]');
//   await expect(bookingIdInput).toBeVisible({ timeout: 150000 });
//   await bookingIdInput.fill(bookingId);
//   const searchButton = sellingAppPage.getByRole('button', { name: 'Search' });
//   await Promise.all([
//     sellingAppPage.waitForResponse(r => r.url().includes('bookingConfirmationPageV1.html') && r.ok()),
//     searchButton.click(),
//   ]);

//   action('Perform Cruise Amendment');
//   await sellingAppPage.locator('span[sp-label="label.bookingConfirmation.button.addItem"]').click();

//   // Activity
//   const activityTile = sellingAppPage
//     .locator('span.width_100_imp.mar_0.no-border.ng-binding')
//     .filter({ hasText: 'Activity' })
//     .first();

//   await activityTile.waitFor({ state: 'visible', timeout: 60000 });
//   await activityTile.click();

//   const locationsByEnv = { sit1: 'Miami', sit2: 'Miami', staging2: 'Miami' };
//   const targetLocation = (process.env.TEST_LOCATION?.trim()) || locationsByEnv[env];

//   const locationInput = sellingAppPage.locator('input[name="activitySearch_location"]');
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

//   const suggestion = listbox.locator('li', { hasText: new RegExp(targetLocation, 'i') }).first();
//   if (await suggestion.count()) {
//     await suggestion.click();
//   } else {
//     await listbox.locator('li').first().click();
//   }

//   const searchBtn = sellingAppPage.locator('button[sp-label="label.activitywidget.search"]');
//   await expect(searchBtn).toBeEnabled({ timeout: 15000 });
//   await searchBtn.click();

//   const bookButton = sellingAppPage.locator('button.btn.btn-default.btn-orange.right.mar_b_10.ng-scope').first();
//   await expect(bookButton).toBeVisible({ timeout: 20000 });
//   await bookButton.click();

//   // Capture amended item
//   const amendedItem = await sellingAppPage.evaluate(() => {
//     const name = document.querySelector('span.tiltletext_01.dblack.fz14.dot-view.width_100.left.ng-binding')?.innerText;
//     const code = document.querySelector('div.gray.fz14.ng-binding')?.innerText;
//     return { name: name || 'Unknown', code: code || 'Unknown', type: 'Hotel' };
//   });
//   await fs.promises.writeFile('amendedItems.json', JSON.stringify(amendedItem), 'utf8');

//   // Passenger & save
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

//   // Payment (capture method)
//   let paymentMethod = '';
//   const paymentHeader = sellingAppPage.locator('h5[sp-label="label.Form.of.Payment"]');
//   try {
//     await paymentHeader.waitFor({ state: 'visible', timeout: 6000 });
//     const cashOption = sellingAppPage.getByRole('link', { name: /^Cash$/ }).first();
//     await expect(cashOption).toBeVisible({ timeout: 15000 });
//     await cashOption.click();
//     paymentMethod = 'Cash';

//     const addButton = sellingAppPage.locator('button[ng-click="handleAddFromPopup()"]');
//     await expect(addButton).toBeVisible({ timeout: 15000 });
//     await addButton.click();

//     const addPaymentBtn = sellingAppPage.locator('button[ng-click="addOrUpdatePayment(\'CA\')"]');
//     await addPaymentBtn.waitFor({ state: 'visible', timeout: 15000 });
//     await addPaymentBtn.click();

//     const removePaymentLink = sellingAppPage.locator('div:has(span:has-text("Payment Card")) a.clse.ng-scope[title="Remove Payment"]').first();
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

//   // Gross after Amendment
//   await sellingAppPage.waitForTimeout(1000);
//   const grossAfterAmend = await captureGrossAmountFromSelling(sellingAppPage);
//   await logJSON({ testInfo, name: 'GrossAfterAmend', obj: grossAfterAmend });

//   // Confirm & Exit
//   const confirmExitBtn = sellingAppPage.locator('span[sp-label="label.bookingConfirmation.lastbuttons.confirmExit"]');
//   await confirmExitBtn.waitFor({ state: 'visible', timeout: 160000 });
//   await confirmExitBtn.click();
//   await sellingAppPage.waitForLoadState('networkidle');

//   // Enriched input
//   const retrieveId = bookingId;
//   const input = {
//     envName: env,
//     product: 'Activity',
//     bookingId: retrieveId,
//     location: targetLocation,
//     currency: process.env.CURRENCY || 'EUR',
//     paymentMethod,
//     amendedItemName: amendedItem?.name || '',
//     amendedItemType: amendedItem?.type || 'Hotel'
//   };
//   allure.parameter('Payment Method', input.paymentMethod);
//   allure.parameter('Item', input.amendedItemName);
//   await logJSON({ testInfo, name: 'Input', obj: input });

//   /* -------------------------------
//      Accounting: Booking Amendment
//      ------------------------------- */
//   await test.step('Accounting: GL validation (Booking Amendment)', async () => {
//     const accountingUrl = getAccountingUrl(env);
//     const accPage = await sellingAppPage.context().newPage();
//     await accPage.goto(accountingUrl, { waitUntil: 'domcontentloaded' });
//     await accPage.waitForLoadState('networkidle');

//     const financeRoot = accPage.locator('li[ng-mouseover="onHover($event)"]').filter({ has: accPage.locator('span.financial') }).first();
//     await expect(financeRoot).toBeVisible({ timeout: 10_000 });
//     await financeRoot.hover();

//     const financeSub = financeRoot.locator('ul.sub');
//     await expect(financeSub).toBeVisible({ timeout: 10_000 });
//     await financeSub.locator('h1.h1_financial').first().click();

//     const customerEnquiries = financeSub.locator('a.financeandaccounts\\.customerEnquiries').first();
//     await expect(customerEnquiries).toBeVisible({ timeout: 16_000 });
//     await customerEnquiries.click();

//     const enquiriesLevel2 = customerEnquiries.locator('xpath=following-sibling::ul[contains(@class,"sublvl1")]');
//     await enquiriesLevel2.waitFor({ state: 'visible', timeout: 16_000 });

//     const transactionList = enquiriesLevel2.locator('a.financeandaccounts\\.customerEnquiries\\.CustomerTransactionListEnquiry').first();
//     await expect(transactionList).toBeVisible({ timeout: 16_000 });
//     await transactionList.click();

//     await accPage.waitForLoadState('networkidle');

//     const bookingNumberInput = accPage.locator('#bookingNumber');
//     await expect(bookingNumberInput).toBeVisible({ timeout: 15_000 });
//     await bookingNumberInput.fill(retrieveId);

//     const viewTransactionsBtn = accPage.locator('input#btnView');
//     await expect(viewTransactionsBtn).toBeVisible({ timeout: 15_000 });
//     await viewTransactionsBtn.click();

//     const grid = accPage.locator('.ui-grid-viewport, .ui-grid, table');
//     await expect(grid.first()).toBeVisible({ timeout: 30_000 });

//     const result = await validateAccountingCase({
//       accPage,
//       testInfo,
//       input,
//       caseName: 'Booking Amendment',
//       preReqList: [
//         'Cruise booking amended',
//         'Customer Transaction List opened for booking'
//       ],
//       expectedStr: 'Invoice + OPEN present; correct GL accounts; DR=CR; Audit captured',
//       expectedGross: grossAfterAmend?.amount
//     });

//     const amendShot = await accPage.screenshot({ fullPage: true });
//     await testInfo.attach('GL-Amendment.png', { body: amendShot, contentType: 'image/png' });
//     allure.addAttachment('GL-Amendment.png', amendShot, 'image/png');
//   });

//   /* ---------------------------------------
//      Return to Selling App + Retrieve again
//      --------------------------------------- */
//   await test.step('Return to Selling App (reuse original tab)', async () => {
//     const sellingUrl = getSellingUrl(env);
//     await sellingAppPage.bringToFront();
//     await sellingAppPage.goto(sellingUrl, { waitUntil: 'domcontentloaded' });
//     await sellingAppPage.waitForLoadState('networkidle');
//   });

//   await test.step('Retrieve Bookings again', async () => {
//     const retrieveBookingTab = sellingAppPage.getByRole('tab', { name: /Retrieve\s*Bookings/i });
//     await expect(retrieveBookingTab).toBeVisible({ timeout: 10_000 });
//     await retrieveBookingTab.click();
//     await sellingAppPage.waitForTimeout(2_000);

//     const bookingIdInput2 = sellingAppPage.locator('input[placeholder="Booking Ref No/CartID"]');
//     await expect(bookingIdInput2).toBeVisible({ timeout: 10_000 });
//     await bookingIdInput2.fill(retrieveId);

//     await sellingAppPage.waitForTimeout(2_000);

//     const searchButton2 = sellingAppPage.getByRole('button', { name: 'Search' });
//     await expect(searchButton2).toBeVisible({ timeout: 30_000 });

//     await Promise.all([
//       sellingAppPage.waitForResponse(r => r.url().includes('bookingConfirmationPageV1.html') && r.ok()),
//       searchButton2.click(),
//     ]);
//   });

//   /* ---------------------------------------
//      Cancel amended item + Gross after cancel
//      --------------------------------------- */
//   await test.step('Cancel amended item', async () => {
//     await sellingAppPage.waitForLoadState('networkidle');

//     let amendedItemFromFile = null;
//     try {
//       const jsonText = await fs.promises.readFile('amendedItems.json', 'utf8');
//       amendedItemFromFile = JSON.parse(jsonText);
//     } catch (e) { info(`Could not load amendedItems.json: ${e.message}`); }

//     const hotelName = (amendedItemFromFile?.name ?? '').trim();
//     if (!hotelName) {
//       info('Amended item name not available; skipping cancellation by name match.');
//       return;
//     }

//     const hotelRows = sellingAppPage.locator(
//       `xpath=//span[@text="activityDetailsVO.activityName" and contains(@class,"ng-binding") and contains(normalize-space(.),"${hotelName}")]/ancestor::div[contains(@class,"det_row")]`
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

//     const grossAfterCancel = await captureGrossAmountFromSelling(sellingAppPage);
//     await logJSON({ testInfo, name: 'GrossAfterCancel', obj: grossAfterCancel });

//     const afterCancelShot = await sellingAppPage.screenshot({ path: 'AfterCancellingItems.png', fullPage: true });
//     allure.addAttachment('AfterCancellingItems.png', afterCancelShot, 'image/png');
//   });

//   /* ---------------------------------------
//      Accounting: Cancellation of Amendment
//      --------------------------------------- */
//   await test.step('Accounting: GL validation (Cancellation of Amendment)', async () => {
//     const accountingUrl = getAccountingUrl(env);
//     const accPage2 = await sellingAppPage.context().newPage();
//     await accPage2.goto(accountingUrl, { waitUntil: 'domcontentloaded' });
//     await accPage2.waitForLoadState('networkidle');

//     const financeRoot2 = accPage2.locator('li[ng-mouseover="onHover($event)"]').filter({ has: accPage2.locator('span.financial') }).first();
//     await expect(financeRoot2).toBeVisible({ timeout: 10_000 });
//     await financeRoot2.hover();

//     const financeSub2 = financeRoot2.locator('ul.sub');
//     await expect(financeSub2).toBeVisible({ timeout: 10_000 });
//     await financeSub2.locator('h1.h1_financial').first().click();

//     const customerEnquiries2 = financeSub2.locator('a.financeandaccounts\\.customerEnquiries').first();
//     await expect(customerEnquiries2).toBeVisible({ timeout: 16_000 });
//     await customerEnquiries2.click();

//     const enquiriesLevel2b = customerEnquiries2.locator('xpath=following-sibling::ul[contains(@class,"sublvl1")]');
//     await enquiriesLevel2b.waitFor({ state: 'visible', timeout: 16_000 });

//     const transactionList2 = enquiriesLevel2b.locator('a.financeandaccounts\\.customerEnquiries\\.CustomerTransactionListEnquiry').first();
//     await expect(transactionList2).toBeVisible({ timeout: 16_000 });
//     await transactionList2.click();

//     await accPage2.waitForLoadState('networkidle');

//     const bookingNumberInput2 = accPage2.locator('#bookingNumber');
//     await expect(bookingNumberInput2).toBeVisible({ timeout: 15_000 });
//     await bookingNumberInput2.fill(retrieveId);

//     const viewTransactionsBtn2 = accPage2.locator('input#btnView');
//     await expect(viewTransactionsBtn2).toBeVisible({ timeout: 15_000 });
//     await viewTransactionsBtn2.click();

//     const grid2 = accPage2.locator('.ui-grid-viewport, .ui-grid, table');
//     await expect(grid2.first()).toBeVisible({ timeout: 30_000 });

//     const result2 = await validateAccountingCase({
//       accPage: accPage2,
//       testInfo,
//       input,
//       caseName: 'Cancellation of Amendment',
//       preReqList: [
//         'Amended Cruise item cancelled',
//         'Customer Transaction List opened for booking (post-cancel)'
//       ],
//       expectedStr: 'Invoice  + OPEN present; correct GL accounts ; Audit captured',
//       expectedGross: undefined // pass grossAfterCancel?.amount if persisted
//     });

//     const shot = await accPage2.screenshot({ fullPage: true });
//     await testInfo.attach('GL-AfterCancellation.png', { body: shot, contentType: 'image/png' });
//     allure.addAttachment('GL-AfterCancellation.png', shot, 'image/png');
//   });

//   success('Cruise Amendment test completed');
// });
// ``

import { test, expect } from '@playwright/test';
import { ensureAuth } from '../helpers/auth.js';
import { allure } from 'allure-playwright';
import dotenv from 'dotenv';
import fs from 'fs';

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
  sit1: ['BQ2222', 'AAAA8C', 'A49N22', 'G22276'],
  sit2: ['10030534'],
  staging2: ['10000753', '10008790'],
};

/* -----------------------------------
   Helpers
   ----------------------------------- */
function ts() { return new Date().toISOString(); }
function action(msg)  { console.log(`🟧 [ACTION ${ts()}] ${msg}`); }
function info(msg)    { console.log(`ℹ️ [INFO  ${ts()}] ${msg}`); }
function success(msg) { console.log(`✅ [PASS  ${ts()}] ${msg}`); }
function failure(msg) { console.error(`❌ [FAIL  ${ts()}] ${msg}`); }

/** Attachment helpers (use Playwright API; Allure will ingest these) */
async function attachText(testInfo, name, text) {
  await testInfo.attach(`${name}.txt`, {
    body: Buffer.from(text, 'utf8'),
    contentType: 'text/plain'
  });
}
async function attachJSON(testInfo, name, obj) {
  await testInfo.attach(`${name}.json`, {
    body: Buffer.from(JSON.stringify(obj, null, 2), 'utf8'),
    contentType: 'application/json'
  });
}
async function attachPNG(testInfo, name, buf) {
  await testInfo.attach(name, { body: buf, contentType: 'image/png' });
}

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
  const m = text.match(/^([A-Z]{3})\s+(.*)$/);
  const currency = m ? m[1] : '';
  const amtStr = m ? m[2] : text;
  const amount = parseFloat(amtStr.replace(/[^\d.-]/g, ''));
  return { currency, amount, raw: text };
}

async function captureGrossAmountFromSelling(sellingAppPage) {
  const container = sellingAppPage
    .locator('div.amt_holder.ng-scope')
    .filter({ has: sellingAppPage.locator('span[sp-label="label.bookingConfirmation.grossAmount"]') })
    .first();

  await container.waitFor({ state: 'visible', timeout: 15_000 });
  const valueSpan = container.locator('span.ng-binding').first();
  const rawText = (await valueSpan.textContent())?.trim() || '';
  return parseCurrencyAmount(rawText);
}

/* ---------------------------
   GL parsing + validation
   --------------------------- */
const AMOUNT_TOLERANCE = Number(process.env.AMOUNT_TOLERANCE ?? 0.01);
const VALIDATION_LEVEL = (process.env.VALIDATION_LEVEL || 'standard').toLowerCase(); // 'minimal' | 'standard' | 'strict'
const TRAVEL_REGEX   = new RegExp(process.env.CRUISE_TRAVEL_REGEX   || 'Travel\\s*Control', 'i');
const CUSTOMER_REGEX = new RegExp(process.env.CRUISE_CUSTOMER_REGEX || 'Customer\\s*Account', 'i');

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
function hasPattern(lines, regex, dc) {
  return lines.some(l => regex.test(l.accountName) && (!dc || l.drcr === dc));
}
function totalByPattern(lines, regex, dc) {
  return lines
    .filter(l => regex.test(l.accountName) && (!dc || l.drcr === dc))
    .reduce((s, l) => s + (Number(l.amount) || 0), 0);
}
function autoDetectExpected(glLines, caseName) {
  const isAmend = /amendment/i.test(caseName);
  const crLines = glLines.filter(l => l.drcr === 'CR');
  const drLines = glLines.filter(l => l.drcr === 'DR');
  const preferTravelName = (lines) =>
    lines.find(l => /Travel\s*Control/i.test(l.accountName)) || lines[0] || null;
  const travelLine   = isAmend ? preferTravelName(crLines) : preferTravelName(drLines);
  const customerLine = isAmend ? (drLines[0] || null)      : (crLines[0] || null);
  return {
    travelTotal:   travelLine   ? Number(travelLine.amount)   : 0,
    customerTotal: customerLine ? Number(customerLine.amount) : 0,
    travelPresent: !!travelLine, customerPresent: !!customerLine
  };
}

async function openInvoiceOpenByClickVerify(accPage) {
  const trxPanel = accPage.getByRole('tabpanel', { name: /Customer Transaction List/i });
  await expect(trxPanel).toBeVisible({ timeout: 10_000 });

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
    const pagerSelect = trxPanel.locator('.ui-grid-pager-panel:not(.ng-hide) .ui-grid-pager-row-count-picker select').first();
    await pagerSelect.scrollIntoViewIfNeeded();
    await expect(pagerSelect).toBeVisible({ timeout: 10_000 });
    try { await pagerSelect.selectOption({ label: '100' }); } catch { await pagerSelect.selectOption('number:100'); }
    await accPage.waitForTimeout(300);

    if (!(await tryScrollSearch())) {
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
  const viewIcon = invoiceOpen.locator('span.m_view.ng-scope[ng-click*="getTransactionDetails"]').first();
  await expect(viewIcon).toBeVisible({ timeout: 20_000 });
  await viewIcon.click();
}

const round2 = (n) => Math.round(n * 100);

async function parseGl(accPage) {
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

  const totalDR = lines.filter(l => l.drcr === 'DR').reduce((s, l) => s + l.amount, 0);
  const totalCR = lines.filter(l => l.drcr === 'CR').reduce((s, l) => s + l.amount, 0);
  const balanced = round2(totalDR) === round2(totalCR);

  const audit = {
    journalDate: await accPage.locator('input[name="widgetmodel_transactionVO_txnDateFormat"]').inputValue(),
    datePosted:  await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_datePosted"]').inputValue(),
    timePosted:  await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_timePosted"]').inputValue(),
    postedBy:    await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_postedBy"]').inputValue(),
    postedLocationIP: await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_postedLocation"]').inputValue(),
    transactionPeriod: await accPage.locator('input[name="widgetmodel_transactionVO_txnPeriod"]').inputValue(),
  };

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

  console.table(lines.map(l => ({ DC: l.drcr, Code: l.glCode, Account: l.accountName, Amount: l.amount })));
  await logJSON({ testInfo: null, name: 'GL-Lines', obj: lines });
  return { lines, totals: { totalDR, totalCR }, audit, balanced, txId };
}

/* ---------------------------
   Validation (soft-fail)
   --------------------------- */
async function validateAccountingCase({
  accPage, testInfo, input, caseName,
  preReqList = [],
  expectedStr = 'Invoice + OPEN present; GL DR equals GL CR (balanced)',
  expectedGross
}) {
  allure.suite('Finance & Accounting Validation');
  allure.feature('GL Validation');
  allure.story(caseName);
  allure.severity('critical');

  for (const [k, v] of Object.entries(input || {})) {
    if (v !== undefined && v !== null && v !== '') {
      allure.parameter(k, String(v));
    }
  }

  let txId = null;

  // Open details (soft)
  let opened = true;
  await allure.step('Open Invoice + OPEN transaction', async () => {
    try {
      await openInvoiceOpenByClickVerify(accPage);
    } catch (e) {
      opened = false;
      await attachText(testInfo, 'OpenInvoiceError', e?.message || String(e));
    }
  });

  if (!opened) {
    const expectedOutcome = expectedStr;
    const actualOutcome   = 'Invoice + OPEN NOT FOUND; GL N/A';
    const status = 'FAILED';
    const reason = 'Required row not found: Invoice + OPEN';
    failure(`[${caseName}] ${reason}`);
    await logJSON({ testInfo, name: `Reason-${caseName}`, obj: { error: reason, input, expectedOutcome, actualOutcome, status } });

    await attachText(testInfo, 'Validation Summary', `${status}\n${reason}\n${actualOutcome}`);
    expect.soft(status).toBe('PASSED');
    return { status, reason, txId: null, gl: null };
  }

  // Parse GL
  const gl = await allure.step('Parse GL lines and audit', async () => {
    const parsed = await parseGl(accPage);
    if (parsed?.txId) txId = parsed.txId;
    await attachJSON(testInfo, 'GL lines', parsed.lines);
    return parsed;
  });

  // Status logic
  const expectedOutcome = expectedStr;
  let actualOutcome = gl.balanced
    ? 'Invoice + OPEN present; GL DR equals GL CR (balanced)'
    : `Invoice + OPEN present; GL DR=${gl.totals.totalDR}, CR=${gl.totals.totalCR}, Balanced=FALSE`;

  let status = gl.balanced ? 'PASSED' : 'FAILED';
  let reason = gl.balanced ? '' : `GL not balanced: DR=${gl.totals.totalDR}, CR=${gl.totals.totalCR}`;

  if (VALIDATION_LEVEL !== 'minimal') {
    await allure.step('Validate structure and amounts', async () => {
      const phaseName = /amendment/i.test(caseName) ? 'Amendment' : 'Cancellation';

      if (/amendment/i.test(caseName)) {
        const travelCRPresent = hasPattern(gl.lines, TRAVEL_REGEX, 'CR');
        const custDRPresent   = hasPattern(gl.lines, CUSTOMER_REGEX, 'DR');
        let travelTotal     = totalByPattern(gl.lines, TRAVEL_REGEX, 'CR');
        let customerTotal   = totalByPattern(gl.lines, CUSTOMER_REGEX, 'DR');
        let travelPresent   = travelCRPresent;
        let customerPresent = custDRPresent;

        if (!travelPresent || !customerPresent || travelTotal === 0 || customerTotal === 0) {
          const auto = autoDetectExpected(gl.lines, caseName);
          travelTotal     = travelTotal    || auto.travelTotal;
          customerTotal   = customerTotal  || auto.customerTotal;
          travelPresent   = travelPresent  || auto.travelPresent;
          customerPresent = customerPresent|| auto.customerPresent;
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
        let travelTotal     = totalByPattern(gl.lines, TRAVEL_REGEX, 'DR');
        let customerTotal   = totalByPattern(gl.lines, CUSTOMER_REGEX, 'CR');
        let travelPresent   = travelDRPresent;
        let customerPresent = custCRPresent;

        if (!travelPresent || !customerPresent || travelTotal === 0 || customerTotal === 0) {
          const auto = autoDetectExpected(gl.lines, caseName);
          travelTotal     = travelTotal    || auto.travelTotal;
          customerTotal   = customerTotal  || auto.customerTotal;
          travelPresent   = travelPresent  || auto.travelPresent;
          customerPresent = customerPresent|| auto.customerPresent;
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
    });
  }

  if (typeof expectedGross === 'number' && !Number.isNaN(expectedGross)) {
    const drMatchesGross = approxEqual(gl.totals.totalDR, expectedGross, AMOUNT_TOLERANCE);
    const crMatchesGross = approxEqual(gl.totals.totalCR, expectedGross, AMOUNT_TOLERANCE);

    if (!drMatchesGross || !crMatchesGross) {
      status = 'FAILED';
      const issues = [];
      if (!drMatchesGross) issues.push(`DR total ${gl.totals.totalDR.toFixed(2)} != Gross ${expectedGross.toFixed(2)}`);
      if (!crMatchesGross) issues.push(`CR total ${gl.totals.totalCR.toFixed(2)} != Gross ${expectedGross.toFixed(2)}`);
      reason = [reason, `Gross mismatch: ${issues.join(' | ')}`].filter(Boolean).join(' | ');
    }
    actualOutcome += ` | Gross=${expectedGross.toFixed(2)} | DR=${gl.totals.totalDR.toFixed(2)} | CR=${gl.totals.totalCR.toFixed(2)}`;
  }

  (status === 'PASSED' ? success : failure)(`[${caseName}] ${status}${reason ? ' — ' + reason : ''}`);
  await logJSON({ testInfo, name: `GL-${caseName}`, obj: { txId, gl, input, expectedOutcome, actualOutcome, status, reason } });

  expect.soft(status).toBe('PASSED'); // continue execution
  return { status, reason, txId, gl };
}

/* -----------------------------------
   Test: Full flow
   ----------------------------------- */
test('Retrieve Booking → Cruise Amendment → Cancel amended → Accounting → GL validation', async ({ page }, testInfo) => {
  const env = (process.env.TEST_ENV || 'sit2').toLowerCase();
  await ensureAuth(page, env);

  if (env === 'sit1') {
    const dashboard = process.env.SIT1_DASHBOARD_URL;
    await page.goto(dashboard);
    await page.waitForResponse(r => r.url().includes('suppliermanifestUrl') && r.ok());
  }

  allure.suite('Cruise Booking Lifecycle');
  allure.feature('Amendment & Cancellation');
  allure.owner('QA - Accounting');
  allure.severity('critical');
  allure.parameter('Environment', env);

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

  action('Perform Cruise Amendment');
  await sellingAppPage.locator('span[sp-label="label.bookingConfirmation.button.addItem"]').click();

  // Activity
  const activityTile = sellingAppPage
    .locator('span.width_100_imp.mar_0.no-border.ng-binding')
    .filter({ hasText: 'Activity' })
    .first();

  await activityTile.waitFor({ state: 'visible', timeout: 60000 });
  await activityTile.click();

  const locationsByEnv = { sit1: 'Miami', sit2: 'Miami', staging2: 'Miami' };
  const targetLocation = (process.env.TEST_LOCATION?.trim()) || locationsByEnv[env];

  const locationInput = sellingAppPage.locator('input[name="activitySearch_location"]');
  await expect(locationInput).toBeVisible({ timeout: 10000 });
  await locationInput.fill(targetLocation);

  const popupId = await locationInput.getAttribute('aria-owns');
  let listbox;
  if (popupId) {
    listbox = sellingAppPage.locator(`#${popupId}`);
    await listbox.waitFor({ state: 'visible', timeout: 30000 });
  } else {
    listbox = sellingAppPage.locator('ul[role="listbox"][aria-hidden="false"]').first();
    await expect(listbox).toBeVisible({ timeout: 30000 });
  }

  const suggestion = listbox.locator('li', { hasText: new RegExp(targetLocation, 'i') }).first();
  if (await suggestion.count()) {
    await suggestion.click();
  } else {
    await listbox.locator('li').first().click();
  }

  const searchBtn = sellingAppPage.locator('button[sp-label="label.activitywidget.search"]');
  await expect(searchBtn).toBeEnabled({ timeout: 15000 });
  await searchBtn.click();

  const bookButton = sellingAppPage.locator('button.btn.btn-default.btn-orange.right.mar_b_10.ng-scope').first();
  await expect(bookButton).toBeVisible({ timeout: 20000 });
  await bookButton.click();

  // Capture amended item
  const amendedItem = await sellingAppPage.evaluate(() => {
    const name = document.querySelector('span.tiltletext_01.dblack.fz14.dot-view.width_100.left.ng-binding')?.innerText;
    const code = document.querySelector('div.gray.fz14.ng-binding')?.innerText;
    return { name: name || 'Unknown', code: code || 'Unknown', type: 'Hotel' };
  });
  await fs.promises.writeFile('amendedItems.json', JSON.stringify(amendedItem), 'utf8');

  // Passenger & save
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

  // Payment (capture method)
  let paymentMethod = '';
  const paymentHeader = sellingAppPage.locator('h5[sp-label="label.Form.of.Payment"]');
  try {
    await paymentHeader.waitFor({ state: 'visible', timeout: 6000 });
    const cashOption = sellingAppPage.getByRole('link', { name: /^Cash$/ }).first();
    await expect(cashOption).toBeVisible({ timeout: 15000 });
    await cashOption.click();
    paymentMethod = 'Cash';

    const addButton = sellingAppPage.locator('button[ng-click="handleAddFromPopup()"]');
    await expect(addButton).toBeVisible({ timeout: 15000 });
    await addButton.click();

    const addPaymentBtn = sellingAppPage.locator('button[ng-click="addOrUpdatePayment(\'CA\')"]');
    await addPaymentBtn.waitFor({ state: 'visible', timeout: 15000 });
    await addPaymentBtn.click();

    const removePaymentLink = sellingAppPage.locator('div:has(span:has-text("Payment Card")) a.clse.ng-scope[title="Remove Payment"]').first();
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

  // Gross after Amendment
  await sellingAppPage.waitForTimeout(1000);
  const grossAfterAmend = await captureGrossAmountFromSelling(sellingAppPage);
  await logJSON({ testInfo, name: 'GrossAfterAmend', obj: grossAfterAmend });

  // Confirm & Exit
  const confirmExitBtn = sellingAppPage.locator('span[sp-label="label.bookingConfirmation.lastbuttons.confirmExit"]');
  await confirmExitBtn.waitFor({ state: 'visible', timeout: 160000 });
  await confirmExitBtn.click();
  await sellingAppPage.waitForLoadState('networkidle');

  // Enriched input
  const retrieveId = bookingId;
  const input = {
    envName: env,
    product: 'Activity',
    bookingId: retrieveId,
    location: targetLocation,
    currency: process.env.CURRENCY || 'EUR',
    paymentMethod,
    amendedItemName: amendedItem?.name || '',
    amendedItemType: amendedItem?.type || 'Hotel'
  };
  allure.parameter('Payment Method', input.paymentMethod);
  allure.parameter('Item', input.amendedItemName);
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

    const result = await validateAccountingCase({
      accPage,
      testInfo,
      input,
      caseName: 'Booking Amendment',
      preReqList: [
        'Cruise booking amended',
        'Customer Transaction List opened for booking'
      ],
      expectedStr: 'Invoice + OPEN present; correct GL accounts; DR=CR; Audit captured',
      expectedGross: grossAfterAmend?.amount
    });

    const amendShot = await accPage.screenshot({ fullPage: true });
    await attachPNG(testInfo, 'GL-Amendment.png', amendShot);
  });

  /* ---------------------------------------
     Return to Selling App + Retrieve again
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

  /* ---------------------------------------
     Cancel amended item + Gross after cancel
     --------------------------------------- */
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

    const hotelRows = sellingAppPage.locator(
      `xpath=//span[@text="activityDetailsVO.activityName" and contains(@class,"ng-binding") and contains(normalize-space(.),"${hotelName}")]/ancestor::div[contains(@class,"det_row")]`
    );

    await hotelRows.first().waitFor({ state: 'visible', timeout: 60_000 });

    const latestRow = hotelRows.nth((await hotelRows.count()) - 1);
    await latestRow.scrollIntoViewIfNeeded();

    const cancelLink = latestRow.locator('a.bkg_a_holdr.act_08');
    await expect(cancelLink).toBeVisible({ timeout: 10_000 });
    await cancelLink.click();
    await sellingAppPage.waitForTimeout(1500);

    const saveCancelBtn = sellingAppPage.locator('button[ng-click="saveCancelItem()"]');
    await expect(saveCancelBtn).toBeVisible({ timeout: 16_000 });
    await sellingAppPage.waitForTimeout(2_000);
    await saveCancelBtn.click();

    await sellingAppPage.waitForTimeout(2_000);
    await sellingAppPage.waitForLoadState('networkidle');

    const grossAfterCancel = await captureGrossAmountFromSelling(sellingAppPage);
    await logJSON({ testInfo, name: 'GrossAfterCancel', obj: grossAfterCancel });

    const afterCancelShot = await sellingAppPage.screenshot({ fullPage: true });
    await attachPNG(testInfo, 'AfterCancellingItems.png', afterCancelShot);
  });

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

    const result2 = await validateAccountingCase({
      accPage: accPage2,
      testInfo,
      input,
      caseName: 'Cancellation of Amendment',
      preReqList: [
        'Amended Cruise item cancelled',
        'Customer Transaction List opened for booking (post-cancel)'
      ],
      expectedStr: 'Invoice  + OPEN present; correct GL accounts ; Audit captured',
      expectedGross: undefined // pass grossAfterCancel?.amount if you persist it
    });

    const shot = await accPage2.screenshot({ fullPage: true });
    await attachPNG(testInfo, 'GL-AfterCancellation.png', shot);
  });

  success('Cruise Amendment test completed');
});
