
// // helpers/accountingValidation.js
// import { resolveVisibleGrid, findRowByTexts, snapshotRenderedRows } from '../helpers/uiGrid.js';
// import { finalizeValidation, createValidation } from '../scripts/reporting.js';

// const round2 = (n) => Math.round(n * 100);

// // Parse GL lines (your DOM)
// async function parseGl(accPage) {
//   const glRows = accPage.locator(
//     'div[ng-repeat="glAcc in glAccountList"] div[ng-if="glAcc.glAccId1 != null"] dl.two_dl'
//   );
//   await glRows.first().waitFor({ state: 'visible', timeout: 20_000 });

//   const lines = [];
//   for (let i = 0; i < await glRows.count(); i++) {
//     const row = glRows.nth(i);
//     const name = (await row.locator('dt.auto_height.wid_70 input.text-small').inputValue()).trim();
//     const amountText = (await row.locator('dt.auto_height.wid_30 input.text-small').inputValue()).trim();
//     const amount = parseFloat(amountText.replace(/,/g, ''));
//     const upper = name.toUpperCase();
//     const drcr = upper.startsWith('DR') ? 'DR' : upper.startsWith('CR') ? 'CR' : 'UNK';
//     lines.push({ accountName: name, drcr, amountText, amount });
//   }
//   const totalDR = lines.filter(l => l.drcr === 'DR').reduce((s, l) => s + l.amount, 0);
//   const totalCR = lines.filter(l => l.drcr === 'CR').reduce((s, l) => s + l.amount, 0);

//   // Audit fields
//   const audit = {
//     journalDate: await accPage.locator('input[name="widgetmodel_transactionVO_txnDateFormat"]').inputValue(),
//     datePosted:  await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_datePosted"]').inputValue(),
//     timePosted:  await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_timePosted"]').inputValue(),
//     postedBy:    await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_postedBy"]').inputValue(),
//     postedLocationIP: await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_postedLocation"]').inputValue(),
//     transactionPeriod: await accPage.locator('input[name="widgetmodel_transactionVO_txnPeriod"]').inputValue(),
//   };

//   return { lines, totals: { totalDR, totalCR }, audit, balanced: round2(totalDR) === round2(totalCR) };
// }

// // Core validator used by both checkpoints
// export async function validateAccounting({ accPage, testInfo, input, expected, tag }) {
//   const validation = createValidation({
//     caseId: expected.caseId || `GL-${tag}`,
//     title: `Accounting GL validation — ${tag}`,
//     input,
//     preReq: expected.preReq || [],
//     expected,
//   });

//   const { grid } = await resolveVisibleGrid(accPage);
//   const gridSnap = await snapshotRenderedRows(grid);

//   // Try expected row combinations in order (first success wins)
//   let targetRow = null;
//   let matchedCombo = null;
//   for (const combo of expected.requiredCombos) {
//     targetRow = await findRowByTexts(grid, combo);
//     if (targetRow) { matchedCombo = combo; break; }
//   }

//   if (!targetRow) {
//     const actualCounts = {
//       invoiceCancellation: gridSnap.rows.filter(r => /Invoice Cancellation/i.test(r.type)).length,
//       invoice:            gridSnap.rows.filter(r => /Invoice/i.test(r.type)).length,
//       receiptOpen:        gridSnap.rows.filter(r => /Receipt/i.test(r.type) && /OPEN/i.test(r.status)).length,
//       open:               gridSnap.rows.filter(r => /OPEN/i.test(r.status)).length,
//       cancelled:          gridSnap.rows.filter(r => /CANCELLED/i.test(r.status)).length,
//     };
//     const actualOutcome = { gridSnap, actualCounts, matchedCombo: null };
//     await finalizeValidation(testInfo, validation, {
//       actual: actualOutcome,
//       passed: false,
//       reason: `Required row(s) not found for combos: ${JSON.stringify(expected.requiredCombos)}`
//     });
//     // Fail the test here
//     throw new Error(validation.reason);
//   }

//   // Click “View Transaction Details” in that row
//   const viewIcon = targetRow.locator('span.m_view[ng-click*="getTransactionDetails"]').first();
//   await viewIcon.waitFor({ state: 'visible', timeout: 20_000 });
//   await viewIcon.click();

//   // Parse GL
//   const gl = await parseGl(accPage);

//   const actualOutcome = {
//     matchedCombo,
//     gl: { lines: gl.lines, totals: gl.totals, balanced: gl.balanced },
//     audit: gl.audit,
//   };

//   // Evaluate rules (simple default: GL must be balanced)
//   let passed = !!gl.balanced;
//   let reason = '';
//   if (!gl.balanced) {
//     reason = `GL not balanced: DR=${gl.totals.totalDR}, CR=${gl.totals.totalCR}`;
//   }

//   await finalizeValidation(testInfo, validation, { actual: actualOutcome, passed, reason });

//   // Also assert to produce test pass/fail
//   if (!passed) {
//     throw new Error(reason || 'Validation failed');
//   }
// }

// // Convenience wrappers for each checkpoint
// export async function validateAfterAmendment({ accPage, testInfo, input }) {
//   // NOTE: In your DOM, "Invoice + OPEN" often doesn’t exist; many environments show "Receipt + OPEN".
//   const expected = {
//     caseId: 'GL-HOTEL-AMEND-001',
//     preReq: [
//       'Booking amended (Hotel) and payment by Cash completed',
//       'Customer Transaction List opened for the booking',
//     ],
//     requiredCombos: [
//       ['Invoice', 'OPEN'],   // business-preferred, try first
//       ['Receipt', 'OPEN'],   // fallback: exists in your dump
//       ['Journal']            // optional, if your amend posts journals
//     ],
//     rules: ['GL DR equals CR'],
//   };
//   await validateAccounting({ accPage, testInfo, input, expected, tag: 'After-Amendment' });
// }

// export async function validateAfterCancellation({ accPage, testInfo, input }) {
//   const expected = {
//     caseId: 'GL-HOTEL-CANCEL-001',
//     preReq: [
//       'Amended Hotel item cancelled',
//       'Customer Transaction List opened for the booking (post-cancel)',
//     ],
//     requiredCombos: [
//       ['Invoice Cancellation'],  // preferred post-cancel
//       ['Receipt', 'OPEN']        // refunds/fees often appear here
//     ],
//     rules: ['GL DR equals CR'],
//   };
//   await validateAccounting({ accPage, testInfo, input, expected, tag: 'After-Cancellation' });
// }

// // helpers/accountingValidation.js
// import { resolveVisibleGrid, findRowByTexts, snapshotRenderedRows } from '../helpers/uiGrid.js';
// import { finalizeValidation, createValidation } from '../scripts/reporting.js'; // ✅ path fix

// const round2 = (n) => Math.round(n * 100);

// // Parse GL lines
// async function parseGl(accPage) {
//   const glRows = accPage.locator(
//     'div[ng-repeat="glAcc in glAccountList"] div[ng-if="glAcc.glAccId1 != null"] dl.two_dl'
//   );
//   await glRows.first().waitFor({ state: 'visible', timeout: 20_000 });

//   const lines = [];
//   for (let i = 0; i < await glRows.count(); i++) {
//     const row = glRows.nth(i);
//     const name = (await row.locator('dt.auto_height.wid_70 input.text-small').inputValue()).trim();
//     const amountText = (await row.locator('dt.auto_height.wid_30 input.text-small').inputValue()).trim();
//     const amount = parseFloat(amountText.replace(/,/g, ''));
//     const upper = name.toUpperCase();
//     const drcr = upper.startsWith('DR') ? 'DR' : upper.startsWith('CR') ? 'CR' : 'UNK';
//     lines.push({ accountName: name, drcr, amountText, amount });
//   }
//   const totalDR = lines.filter(l => l.drcr === 'DR').reduce((s, l) => s + l.amount, 0);
//   const totalCR = lines.filter(l => l.drcr === 'CR').reduce((s, l) => s + l.amount, 0);

//   // Audit fields
//   const audit = {
//     journalDate: await accPage.locator('input[name="widgetmodel_transactionVO_txnDateFormat"]').inputValue(),
//     datePosted:  await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_datePosted"]').inputValue(),
//     timePosted:  await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_timePosted"]').inputValue(),
//     postedBy:    await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_postedBy"]').inputValue(),
//     postedLocationIP: await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_postedLocation"]').inputValue(),
//     transactionPeriod: await accPage.locator('input[name="widgetmodel_transactionVO_txnPeriod"]').inputValue(),
//   };

//   return { lines, totals: { totalDR, totalCR }, audit, balanced: round2(totalDR) === round2(totalCR) };
// }

// // Core validator used by both checkpoints
// export async function validateAccounting({ accPage, testInfo, input, expected, tag }) {
//   const validation = createValidation({
//     caseId: expected.caseId || `GL-${tag}`,
//     title: `Accounting GL validation — ${tag}`,
//     input,
//     preReq: expected.preReq || [],
//     expected,
//   });

//   const { grid } = await resolveVisibleGrid(accPage);
//   const gridSnap = await snapshotRenderedRows(grid);

//   // Try expected row combinations in order (first success wins)
//   let targetRow = null;
//   let matchedCombo = null;
//   for (const combo of expected.requiredCombos) {
//     // ✅ Prefer latest OPEN invoice
//     targetRow = await findRowByTexts(accPage, grid, combo, { preferLatest: true });
//     if (targetRow) { matchedCombo = combo; break; }
//   }

//   if (!targetRow) {
//     const actualCounts = {
//       invoiceOpen:        gridSnap.rows.filter(r => /Invoice/i.test(r.type) && /OPEN/i.test(r.status)).length,
//       invoiceCancellation:gridSnap.rows.filter(r => /Invoice Cancellation/i.test(r.type)).length,
//       receiptOpen:        gridSnap.rows.filter(r => /Receipt/i.test(r.type) && /OPEN/i.test(r.status)).length,
//       open:               gridSnap.rows.filter(r => /OPEN/i.test(r.status)).length,
//       cancelled:          gridSnap.rows.filter(r => /CANCELLED/i.test(r.status)).length,
//     };
//     const actualOutcome = { gridSnap, actualCounts, matchedCombo: null };
//     await finalizeValidation(testInfo, validation, {
//       actual: actualOutcome,
//       passed: false,
//       reason: `Required row(s) not found for combos: ${JSON.stringify(expected.requiredCombos)}`
//     });
//     throw new Error(validation.reason);
//   }

//   // Click “View Transaction Details” in that row
//   const viewIcon = targetRow.locator('span.m_view[ng-click*="getTransactionDetails"]').first();
//   await viewIcon.waitFor({ state: 'visible', timeout: 20_000 });
//   await viewIcon.click();

//   // Parse GL
//   const gl = await parseGl(accPage);

//   const actualOutcome = {
//     matchedCombo,
//     gl: { lines: gl.lines, totals: gl.totals, balanced: gl.balanced },
//     audit: gl.audit,
//   };

//   // Evaluate rules (default: GL must be balanced)
//   let passed = !!gl.balanced;
//   let reason = '';
//   if (!gl.balanced) {
//     reason = `GL not balanced: DR=${gl.totals.totalDR}, CR=${gl.totals.totalCR}`;
//   }

//   await finalizeValidation(testInfo, validation, { actual: actualOutcome, passed, reason });

//   if (!passed) {
//     throw new Error(reason || 'Validation failed');
//   }
// }

// // Convenience wrappers for each checkpoint
// export async function validateAfterAmendment({ accPage, testInfo, input }) {
//   // BUSINESS RULE: After amendment, we expect a NEW OPEN invoice.
//   const expected = {
//     caseId: 'GL-HOTEL-AMEND-INV-OPEN',
//     preReq: [
//       'Booking amended (Hotel) and payment by Cash completed',
//       'Customer Transaction List opened for the booking',
//     ],
//     requiredCombos: [
//       ['Invoice', 'OPEN'],   // only accept Invoice + OPEN
//     ],
//     rules: ['GL DR equals CR'],
//   };
//   await validateAccounting({ accPage, testInfo, input, expected, tag: 'After-Amendment' });
// }

// export async function validateAfterCancellation({ accPage, testInfo, input }) {
//   // BUSINESS RULE: After cancellation of the amendment, a NEW OPEN invoice exists (per your clarification).
//   const expected = {
//     caseId: 'GL-HOTEL-CANCEL-INV-OPEN',
//     preReq: [
//       'Amended Hotel item cancelled',
//       'Customer Transaction List opened for the booking (post-cancel)',
//     ],
//     requiredCombos: [
//       ['Invoice', 'OPEN'],   // only accept Invoice + OPEN
//     ],
//     rules: ['GL DR equals CR'],
//   };
//   await validateAccounting({ accPage, testInfo, input, expected, tag: 'After-Cancellation' });
// }

// helpers/accountingValidation.js
// import { resolveVisibleGrid, findRowByTexts, snapshotRenderedRows } from '../helpers/uiGrid.js';
// import { finalizeValidation, createValidation } from '../scripts/reporting.js';
// import { appendValidationRow } from './excel.js';

// const round2 = (n) => Math.round(n * 100);

// /** Parse GL lines from Transaction Details */
// async function parseGl(accPage) {
//   const glRows = accPage.locator(
//     'div[ng-repeat="glAcc in glAccountList"] div[ng-if="glAcc.glAccId1 != null"] dl.two_dl'
//   );
//   await glRows.first().waitFor({ state: 'visible', timeout: 20_000 });

//   const lines = [];
//   for (let i = 0; i < await glRows.count(); i++) {
//     const row = glRows.nth(i);
//     const name = (await row.locator('dt.auto_height.wid_70 input.text-small').inputValue()).trim();
//     const amountText = (await row.locator('dt.auto_height.wid_30 input.text-small').inputValue()).trim();
//     const amount = parseFloat(amountText.replace(/,/g, ''));
//     const upper = name.toUpperCase();
//     const drcr = upper.startsWith('DR') ? 'DR' : upper.startsWith('CR') ? 'CR' : 'UNK';
//     lines.push({ accountName: name, drcr, amountText, amount });
//   }

//   const totalDR = lines.filter(l => l.drcr === 'DR').reduce((s, l) => s + l.amount, 0);
//   const totalCR = lines.filter(l => l.drcr === 'CR').reduce((s, l) => s + l.amount, 0);

//   const audit = {
//     journalDate: await accPage.locator('input[name="widgetmodel_transactionVO_txnDateFormat"]').inputValue(),
//     datePosted:  await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_datePosted"]').inputValue(),
//     timePosted:  await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_timePosted"]').inputValue(),
//     postedBy:    await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_postedBy"]').inputValue(),
//     postedLocationIP: await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_postedLocation"]').inputValue(),
//     transactionPeriod: await accPage.locator('input[name="widgetmodel_transactionVO_txnPeriod"]').inputValue(),
//   };

//   return { lines, totals: { totalDR, totalCR }, audit, balanced: round2(totalDR) === round2(totalCR) };
// }

// /** Core validator (used by both checkpoints) */
// export async function validateAccounting({ accPage, testInfo, input, expected, tag }) {
//   const validation = createValidation({
//     caseId: expected.caseId || `GL-${tag}`,
//     title: `Accounting GL validation — ${tag}`,
//     input,
//     preReq: expected.preReq || [],
//     expected,
//   });

//   const { grid } = await resolveVisibleGrid(accPage);
//   const gridSnap = await snapshotRenderedRows(grid);

//   // 1) Find "Invoice + OPEN" (prefer latest)
//   const combo = ['Invoice', 'OPEN'];
//   const targetRow = await findRowByTexts(accPage, grid, combo, { preferLatest: true });

//   if (!targetRow) {
//     const actualCounts = {
//       invoiceOpen:        gridSnap.rows.filter(r => /Invoice/i.test(r.type) && /OPEN/i.test(r.status)).length,
//       invoiceCancellation:gridSnap.rows.filter(r => /Invoice Cancellation/i.test(r.type)).length,
//       receiptOpen:        gridSnap.rows.filter(r => /Receipt/i.test(r.type) && /OPEN/i.test(r.status)).length,
//       open:               gridSnap.rows.filter(r => /OPEN/i.test(r.status)).length,
//       cancelled:          gridSnap.rows.filter(r => /CANCELLED/i.test(r.status)).length,
//     };
//     const actualOutcome = { gridSnap, actualCounts, matchedCombo: null };
//     await finalizeValidation(testInfo, validation, {
//       actual: actualOutcome,
//       passed: false,
//       reason: `Required row not found: Invoice + OPEN`
//     });

//     // Excel row (Actual shows NOT FOUND)
//     const expectedStr = 'Invoice + OPEN present; GL DR equals GL CR (balanced)';
//     const actualStr = 'Invoice + OPEN NOT FOUND; GL N/A';
//     appendValidationRow({
//       checkpoint: tag,
//       input: `Booking ID=${input.bookingId}, Amended Item=Hotel, Location=${input.location}`,
//       preReq: (expected.preReq || []).join(' | '),
//       expected: expectedStr,
//       actual: actualStr,
//       status: (expectedStr === actualStr) ? 'PASSED' : 'FAILED'
//     });

//     throw new Error(validation.reason);
//   }

//   // 2) Click “View Transaction Details”
//   const viewIcon = targetRow.locator('span.m_view[ng-click*="getTransactionDetails"]').first();
//   await viewIcon.waitFor({ state: 'visible', timeout: 20_000 });
//   await viewIcon.click();

//   // 3) Parse GL & compute PASS/FAIL
//   const gl = await parseGl(accPage);
//   const expectedStr = 'Invoice + OPEN present; GL DR equals GL CR (balanced)';
//   const actualStr =
//     (gl.balanced)
//       ? 'Invoice + OPEN present; GL DR equals GL CR (balanced)'
//       : `Invoice + OPEN present; GL DR=${gl.totals.totalDR}, CR=${gl.totals.totalCR}, Balanced=FALSE`;

//   const passed = (expectedStr === actualStr);
//   const reason = passed ? '' : `GL not balanced: DR=${gl.totals.totalDR}, CR=${gl.totals.totalCR}`;

//   const actualOutcome = {
//     matchedCombo: combo,
//     gl: { lines: gl.lines, totals: gl.totals, balanced: gl.balanced },
//     audit: gl.audit,
//     strings: { expectedStr, actualStr, passed }
//   };

//   await finalizeValidation(testInfo, validation, { actual: actualOutcome, passed, reason });

//   // 4) Write Excel row (single-sheet, single Expected/Actual columns)
//   appendValidationRow({
//     checkpoint: tag,
//     input: `Booking ID=${input.bookingId}, Amended Item=Hotel, Location=${input.location}`,
//     preReq: (expected.preReq || []).join(' | '),
//     expected: expectedStr,
//     actual: actualStr,
//     status: passed ? 'PASSED' : 'FAILED'
//   });

//   if (!passed) throw new Error(reason || 'Validation failed');
// }

// /** Wrapper: After Amendment */
// export async function validateAfterAmendment({ accPage, testInfo, input }) {
//   const expected = {
//     caseId: 'GL-HOTEL-AMEND-INV-OPEN',
//     preReq: [
//       'Booking amended (Hotel) & Cash payment completed',
//       'Customer Transaction List opened for booking',
//     ],
//     rules: ['GL DR equals CR'],
//   };
//   await validateAccounting({ accPage, testInfo, input, expected, tag: 'After Amendment' });
// }

// /** Wrapper: After Cancellation */
// export async function validateAfterCancellation({ accPage, testInfo, input }) {
//   const expected = {
//     caseId: 'GL-HOTEL-CANCEL-INV-OPEN',
//     preReq: [
//       'Amended Hotel item cancelled',
//       'Customer Transaction List opened for booking (post-cancel)',
//     ],
//     rules: ['GL DR equals CR'],
//   };
//   await validateAccounting({ accPage, testInfo, input, expected, tag: 'After Cancellation' });
// }

// // helpers/accountingValidation.js
// import { resolveVisibleGrid, findInvoiceOpenRowStrict } from '../helpers/uiGrid.js';
// import { finalizeValidation, createValidation } from '../scripts/reporting.js';
// import { appendValidationRow } from './excel.js';

// const round2 = (n) => Math.round(n * 100);

// /** Parse GL lines from Transaction Details */
// async function parseGl(accPage) {
//   const glRows = accPage.locator(
//     'div[ng-repeat="glAcc in glAccountList"] div[ng-if="glAcc.glAccId1 != null"] dl.two_dl'
//   );
//   await glRows.first().waitFor({ state: 'visible', timeout: 20_000 });

//   const lines = [];
//   for (let i = 0; i < await glRows.count(); i++) {
//     const row = glRows.nth(i);
//     const name = (await row.locator('dt.auto_height.wid_70 input.text-small').inputValue()).trim();
//     const amountText = (await row.locator('dt.auto_height.wid_30 input.text-small').inputValue()).trim();
//     const amount = parseFloat(amountText.replace(/,/g, ''));
//     const upper = name.toUpperCase();
//     const drcr = upper.startsWith('DR') ? 'DR' : upper.startsWith('CR') ? 'CR' : 'UNK';
//     lines.push({ accountName: name, drcr, amountText, amount });
//   }

//   const totalDR = lines.filter(l => l.drcr === 'DR').reduce((s, l) => s + l.amount, 0);
//   const totalCR = lines.filter(l => l.drcr === 'CR').reduce((s, l) => s + l.amount, 0);

//   const audit = {
//     journalDate: await accPage.locator('input[name="widgetmodel_transactionVO_txnDateFormat"]').inputValue(),
//     datePosted:  await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_datePosted"]').inputValue(),
//     timePosted:  await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_timePosted"]').inputValue(),
//     postedBy:    await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_postedBy"]').inputValue(),
//     postedLocationIP: await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_postedLocation"]').inputValue(),
//     transactionPeriod: await accPage.locator('input[name="widgetmodel_transactionVO_txnPeriod"]').inputValue(),
//   };

//   return { lines, totals: { totalDR, totalCR }, audit, balanced: round2(totalDR) === round2(totalCR) };
// }

// /** Validate a single Invoice+OPEN transaction and record Excel */
// export async function validateAccounting({ accPage, testInfo, input, expected, tag }) {
//   const validation = createValidation({
//     caseId: expected.caseId || `GL-${tag}`,
//     title: `Accounting GL validation — ${tag}`,
//     input,
//     preReq: expected.preReq || [],
//     expected,
//   });

//   // 1) Resolve grid & find ONLY Invoice + OPEN
//   const { grid } = await resolveVisibleGrid(accPage);
//   const targetRow = await findInvoiceOpenRowStrict(accPage, grid, { preferLatest: true });

//   const expectedStr = 'Invoice + OPEN present; GL DR equals GL CR (balanced)';

//   if (!targetRow) {
//     const actualStr = 'Invoice + OPEN NOT FOUND; GL N/A';
//     const passed = (expectedStr === actualStr);

//     await finalizeValidation(testInfo, validation, {
//       actual: { matchedCombo: null, strings: { expectedStr, actualStr, passed } },
//       passed,
//       reason: 'Required row not found: Invoice + OPEN'
//     });

//     // Write Excel row
//     appendValidationRow({
//       checkpoint: tag,
//       input: `Booking ID=${input.bookingId}, Amended Item=Hotel, Location=${input.location}`,
//       preReq: (expected.preReq || []).join(' | '),
//       expected: expectedStr,
//       actual: actualStr,
//       status: passed ? 'PASSED' : 'FAILED'
//     });

//     throw new Error('Required row not found: Invoice + OPEN');
//   }

//   // 2) Open “Transaction Details”
//   const viewIcon = targetRow.locator('span.m_view[ng-click*="getTransactionDetails"]').first();
//   await viewIcon.waitFor({ state: 'visible', timeout: 20_000 });
//   await viewIcon.click();

//   // Optional: Assert header fields show Invoice + OPEN
//   await accPage.locator('span[sp-label="lbl.customerTransactionDetailEnquiryWidgetModel.gl.heading"]').waitFor({ state: 'visible' });
//   const txnType    = await accPage.locator('input[name="widgetmodel_transactionVO_transactionType"]').inputValue().catch(() => 'Invoice');
//   const txnStatus  = await accPage.locator('input[name="widgetmodel_transactionVO_transactionStatus"]').inputValue().catch(() => 'OPEN');

//   // 3) Parse GL & compute Actual string
//   const gl = await parseGl(accPage);

//   // If headers do not reflect Invoice/OPEN, we still strictly report failure
//   const isInvoiceOpenHeader = /invoice/i.test(txnType) && /open/i.test(txnStatus);

//   const actualStr =
//     (isInvoiceOpenHeader && gl.balanced)
//       ? 'Invoice + OPEN present; GL DR equals GL CR (balanced)'
//       : `Invoice + OPEN present; GL DR=${gl.totals.totalDR}, CR=${gl.totals.totalCR}, Balanced=${gl.balanced ? 'TRUE' : 'FALSE'}`;

//   const passed = (expectedStr === actualStr);
//   const reason = passed ? '' : `GL not balanced OR header mismatch (type=${txnType}, status=${txnStatus})`;

//   const actualOutcome = {
//     matchedCombo: ['Invoice','OPEN'],
//     headers: { txnType, txnStatus },
//     gl: { lines: gl.lines, totals: gl.totals, balanced: gl.balanced },
//     strings: { expectedStr, actualStr, passed }
//   };

//   await finalizeValidation(testInfo, validation, { actual: actualOutcome, passed, reason });

//   // 4) Excel row
//   appendValidationRow({
//     checkpoint: tag,
//     input: `Booking ID=${input.bookingId}, Amended Item=Hotel, Location=${input.location}`,
//     preReq: (expected.preReq || []).join(' | '),
//     expected: expectedStr,
//     actual: actualStr,
//     status: passed ? 'PASSED' : 'FAILED'
//   });

//   if (!passed) throw new Error(reason || 'Validation failed');
// }

// /** After Amendment (strict Invoice+OPEN) */
// export async function validateAfterAmendment({ accPage, testInfo, input }) {
//   const expected = {
//     caseId: 'GL-HOTEL-AMEND-INV-OPEN',
//     preReq: [
//       'Booking amended (Hotel) & Cash payment completed',
//       'Customer Transaction List opened for booking',
//     ],
//     rules: ['GL DR equals CR'],
//   };
//   await validateAccounting({ accPage, testInfo, input, expected, tag: 'After Amendment' });
// }

// /** After Cancellation (strict Invoice+OPEN) */
// export async function validateAfterCancellation({ accPage, testInfo, input }) {
//   const expected = {
//     caseId: 'GL-HOTEL-CANCEL-INV-OPEN',
//     preReq: [
//       'Amended Hotel item cancelled',
//       'Customer Transaction List opened for booking (post-cancel)',
//     ],
//     rules: ['GL DR equals CR'],
//   };
//   await validateAccounting({ accPage, testInfo, input, expected, tag: 'After Cancellation' });
// }
// ``

// helpers/accountingValidation.js
import { finalizeValidation, createValidation } from '../scripts/reporting.js';
import { appendValidationRow } from './excel.js';
import { openInvoiceOpenByClickVerify } from './accounting.js';  // ← use new helper

const round2 = (n) => Math.round(n * 100);

async function parseGl(accPage) {
  const glRows = accPage.locator(
    'div[ng-repeat="glAcc in glAccountList"] div[ng-if="glAcc.glAccId1 != null"] dl.two_dl'
  );
  await glRows.first().waitFor({ state: 'visible', timeout: 20_000 });

  const lines = [];
  for (let i = 0; i < await glRows.count(); i++) {
    const row = glRows.nth(i);
    const name = (await row.locator('dt.auto_height.wid_70 input.text-small').inputValue()).trim();
    const amountText = (await row.locator('dt.auto_height.wid_30 input.text-small').inputValue()).trim();
    const amount = parseFloat(amountText.replace(/,/g, ''));
    const drcr = name.toUpperCase().startsWith('DR') ? 'DR'
               : name.toUpperCase().startsWith('CR') ? 'CR'
               : 'UNK';
    lines.push({ accountName: name, drcr, amountText, amount });
  }
  const totalDR = lines.filter(l => l.drcr === 'DR').reduce((s, l) => s + l.amount, 0);
  const totalCR = lines.filter(l => l.drcr === 'CR').reduce((s, l) => s + l.amount, 0);

  const audit = {
    journalDate: await accPage.locator('input[name="widgetmodel_transactionVO_txnDateFormat"]').inputValue(),
    datePosted:  await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_datePosted"]').inputValue(),
    timePosted:  await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_timePosted"]').inputValue(),
    postedBy:    await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_postedBy"]').inputValue(),
    postedLocationIP: await accPage.locator('input[name="widgetmodel_transactionVO_transactionAuditVO_postedLocation"]').inputValue(),
    transactionPeriod: await accPage.locator('input[name="widgetmodel_transactionVO_txnPeriod"]').inputValue(),
  };

  return { lines, totals: { totalDR, totalCR }, audit, balanced: round2(totalDR) === round2(totalCR) };
}

export async function validateAccounting({ accPage, testInfo, input, expected, tag }) {
  const validation = createValidation({
    caseId: expected.caseId || `GL-${tag}`,
    title: `Accounting GL validation — ${tag}`,
    input,
    preReq: expected.preReq || [],
    expected,
  });

  // 1) Open the Invoice+OPEN transaction via click+verify
  const expectedStr = 'Invoice + OPEN present; GL DR equals GL CR (balanced)';
  let txId = null;

  try {
    txId = await openInvoiceOpenByClickVerify(accPage);
  } catch (e) {
    const actualStr = 'Invoice + OPEN NOT FOUND; GL N/A';
    const passed = (expectedStr === actualStr);

    await finalizeValidation(testInfo, validation, {
      actual: { txId: null, strings: { expectedStr, actualStr, passed } },
      passed,
      reason: 'Required row not found: Invoice + OPEN'
    });

    appendValidationRow({
      checkpoint: tag,
      input: `Booking ID=${input.bookingId}, Amended Item=Hotel, Location=${input.location}`,
      preReq: (expected.preReq || []).join(' | '),
      expected: expectedStr,
      actual: actualStr,
      status: passed ? 'PASSED' : 'FAILED'
    });

    throw e;
  }

  // 2) Parse GL & compute Actual
  const gl = await parseGl(accPage);

  const actualStr =
    (gl.balanced)
      ? 'Invoice + OPEN present; GL DR equals GL CR (balanced)'
      : `Invoice + OPEN present; GL DR=${gl.totals.totalDR}, CR=${gl.totals.totalCR}, Balanced=FALSE`;

  const passed = (expectedStr === actualStr);
  const reason = passed ? '' : `GL not balanced: DR=${gl.totals.totalDR}, CR=${gl.totals.totalCR}`;

  const actualOutcome = {
    txId,
    gl: { lines: gl.lines, totals: gl.totals, balanced: gl.balanced },
    strings: { expectedStr, actualStr, passed }
  };

  await finalizeValidation(testInfo, validation, { actual: actualOutcome, passed, reason });

  appendValidationRow({
    checkpoint: tag,
    input: `Booking ID=${input.bookingId}, Amended Item=Hotel, Location=${input.location}`,
    preReq: (expected.preReq || []).join(' | '),
    expected: expectedStr,
    actual: actualStr,
    status: passed ? 'PASSED' : 'FAILED'
  });

  if (!passed) throw new Error(reason || 'Validation failed');
}

export async function validateAfterAmendment({ accPage, testInfo, input }) {
  const expected = {
    caseId: 'GL-HOTEL-AMEND-INV-OPEN',
    preReq: [
      'Booking amended (Hotel) & Cash payment completed',
      'Customer Transaction List opened for booking',
    ],
    rules: ['GL DR equals CR'],
  };
  await validateAccounting({ accPage, testInfo, input, expected, tag: 'After Amendment' });
}

export async function validateAfterCancellation({ accPage, testInfo, input }) {
  const expected = {
    caseId: 'GL-HOTEL-CANCEL-INV-OPEN',
    preReq: [
      'Amended Hotel item cancelled',
      'Customer Transaction List opened for booking (post-cancel)',
    ],
    rules: ['GL DR equals CR'],
  };
  await validateAccounting({ accPage, testInfo, input, expected, tag: 'After Cancellation' });
}
