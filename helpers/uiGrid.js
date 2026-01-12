

// // helpers/uiGrid.js
// export async function resolveVisibleGrid(page) {
//   const pagerSelect = page
//     .locator('.ui-grid-pager-panel:not(.ng-hide) .ui-grid-pager-row-count-picker select')
//     .first();

//   await pagerSelect.scrollIntoViewIfNeeded();
//   await pagerSelect.waitFor({ state: 'visible', timeout: 10_000 });

//   const grid = page.locator('.ui-grid').filter({ has: pagerSelect }).first();
//   await grid.locator('.ui-grid-canvas').first().waitFor({ state: 'visible', timeout: 10_000 });

//   return { grid, pagerSelect };
// }

// export async function scrollAllViewports(page, grid, { step = 800, loops = 30, pauseMs = 150 } = {}) {
//   const vps = grid.locator('.ui-grid-viewport');
//   await vps.first().waitFor({ state: 'visible', timeout: 10_000 });
//   await vps.evaluateAll(els => els.forEach(el => { el.scrollTop = 0; }));

//   for (let i = 0; i < loops; i++) {
//     await vps.evaluateAll((els, s) => {
//       els.forEach(el => {
//         el.scrollTop = Math.min(el.scrollTop + s, el.scrollHeight);
//       });
//     }, step);
//     await page.waitForTimeout(pauseMs);
//   }
// }

// /**
//  * Find a row containing ALL given cell texts.
//  * If preferLatest=true, return the last matching row (newest / bottom-most).
//  */
// export async function findRowByTexts(page, grid, texts, { preferLatest = false } = {}) {
//   const rows = grid.locator('.ui-grid-row, [role="row"]');
//   let candidate = rows;
//   const hasCell = (t) => grid.locator('div.ui-grid-cell-contents', { hasText: new RegExp(t, 'i') });

//   for (const t of texts) candidate = candidate.filter({ has: hasCell(t) });

//   let count = await candidate.count();
//   if (count > 0) return preferLatest ? candidate.last() : candidate.first();

//   await scrollAllViewports(page, grid, { loops: 20 });
//   count = await candidate.count();
//   if (count > 0) return preferLatest ? candidate.last() : candidate.first();

//   const pagerSelect = grid.locator('.ui-grid-pager-panel:not(.ng-hide) .ui-grid-pager-row-count-picker select').first();
//   try { await pagerSelect.selectOption({ label: '100' }); } catch { await pagerSelect.selectOption('number:100'); }
//   await page.waitForTimeout(300);

//   count = await candidate.count();
//   if (count > 0) return preferLatest ? candidate.last() : candidate.first();

//   const nextBtn = grid.locator('.ui-grid-pager-next').first();
//   for (let p = 0; p < 50; p++) {
//     if ((await nextBtn.count()) === 0 || (await nextBtn.getAttribute('disabled')) !== null) break;
//     await nextBtn.click();
//     await page.waitForTimeout(350);
//     await scrollAllViewports(page, grid, { loops: 10 });
//     count = await candidate.count();
//     if (count > 0) return preferLatest ? candidate.last() : candidate.first();
//   }

//   return null;
// }

// export async function snapshotRenderedRows(grid) {
//   const rows = grid.locator('.ui-grid-row, [role="row"]');
//   const count = await rows.count();
//   const out = [];

//   for (let i = 0; i < count; i++) {
//     const cells = rows.nth(i).locator('.ui-grid-cell-contents');
//     const n = await cells.count();
//     const data = { type: '', status: '', currency: '', amount: '', ids: [] };
//     for (let c = 0; c < n; c++) {
//       const t = (await cells.nth(c).textContent())?.trim() || '';
//       if (/^(Invoice|Invoice Cancellation|Receipt|Journal)$/i.test(t)) data.type = t;
//       else if (/^(OPEN|CANCELLED)$/i.test(t)) data.status = t;
//       else if (/^[A-Z]{3}$/.test(t)) data.currency = t;
//       else if (/^-?\d{1,3}(,\d{3})*(\.\d{2})?$/.test(t)) data.amount = t;
//       else if (/^[A-Z]{1,2}\d{3,}[A-Z]?$/i.test(t)) data.ids.push(t);
//     }
//     out.push(data);
//   }

//   return { count, rows: out };
// }

// // helpers/uiGrid.js
// export async function resolveVisibleGrid(page) {
//   const pagerSelect = page
//     .locator('.ui-grid-pager-panel:not(.ng-hide) .ui-grid-pager-row-count-picker select')
//     .first();

//   await pagerSelect.scrollIntoViewIfNeeded();
//   await pagerSelect.waitFor({ state: 'visible', timeout: 10_000 });

//   const grid = page.locator('.ui-grid').filter({ has: pagerSelect }).first();
//   await grid.locator('.ui-grid-canvas').first().waitFor({ state: 'visible', timeout: 10_000 });

//   return { grid, pagerSelect };
// }

// export async function scrollAllViewports(page, grid, { step = 800, loops = 30, pauseMs = 150 } = {}) {
//   const vps = grid.locator('.ui-grid-viewport');
//   await vps.first().waitFor({ state: 'visible', timeout: 10_000 });
//   await vps.evaluateAll(els => els.forEach(el => { el.scrollTop = 0; }));

//   for (let i = 0; i < loops; i++) {
//     await vps.evaluateAll((els, s) => {
//       els.forEach(el => { el.scrollTop = Math.min(el.scrollTop + s, el.scrollHeight); });
//     }, step);
//     await page.waitForTimeout(pauseMs);
//   }
// }

// /**
//  * Strict: find ONLY a row that contains BOTH 'Invoice' and 'OPEN'.
//  * preferLatest=true returns the last match (newest).
//  */
// export async function findInvoiceOpenRowStrict(page, grid, { preferLatest = true } = {}) {
//   const rows = grid.locator('.ui-grid-row, [role="row"]');
//   const hasCell = (t) => grid.locator('div.ui-grid-cell-contents', { hasText: new RegExp(t, 'i') });

//   let candidate = rows
//     .filter({ has: hasCell('Invoice') })
//     .filter({ has: hasCell('OPEN') });

//   let count = await candidate.count();
//   if (count > 0) return preferLatest ? candidate.last() : candidate.first();

//   // Scroll current page
//   await scrollAllViewports(page, grid, { loops: 20 });
//   count = await candidate.count();
//   if (count > 0) return preferLatest ? candidate.last() : candidate.first();

//   // Increase results per page
//   const pagerSelect = grid.locator('.ui-grid-pager-panel:not(.ng-hide) .ui-grid-pager-row-count-picker select').first();
//   try { await pagerSelect.selectOption({ label: '100' }); } catch { await pagerSelect.selectOption('number:100'); }
//   await page.waitForTimeout(300);

//   // Re-check
//   count = await candidate.count();
//   if (count > 0) return preferLatest ? candidate.last() : candidate.first();

//   // Paginate ‘Next’
//   const nextBtn = grid.locator('.ui-grid-pager-next').first();
//   for (let p = 0; p < 50; p++) {
//     if ((await nextBtn.count()) === 0 || (await nextBtn.getAttribute('disabled')) !== null) break;
//     await nextBtn.click();
//     await page.waitForTimeout(350);

//     await scrollAllViewports(page, grid, { loops: 10 });
//     count = await candidate.count();
//     if (count > 0) return preferLatest ? candidate.last() : candidate.first();
//   }

//   return null;
// }


// // helpers/uiGrid.js
// import { expect } from '@playwright/test';

// export async function resolveVisibleGrid(page) {
//   const pagerSelect = page
//     .locator('.ui-grid-pager-panel:not(.ng-hide) .ui-grid-pager-row-count-picker select')
//     .first();

//   await pagerSelect.scrollIntoViewIfNeeded();
//   await pagerSelect.waitFor({ state: 'visible', timeout: 10_000 });

//   const grid = page.locator('.ui-grid').filter({ has: pagerSelect }).first();
//   await grid.locator('.ui-grid-canvas').first().waitFor({ state: 'visible', timeout: 10_000 });

//   return { grid, pagerSelect };
// }

// export async function scrollAllViewports(page, grid, { step = 800, loops = 30, pauseMs = 150 } = {}) {
//   const vps = grid.locator('.ui-grid-viewport');
//   await vps.first().waitFor({ state: 'visible', timeout: 10_000 });
//   await vps.evaluateAll(els => els.forEach(el => { el.scrollTop = 0; }));

//   for (let i = 0; i < loops; i++) {
//     await vps.evaluateAll((els, s) => {
//       els.forEach(el => { el.scrollTop = Math.min(el.scrollTop + s, el.scrollHeight); });
//     }, step);
//     await page.waitForTimeout(pauseMs);
//   }
// }

// /**
//  * Strict: find ONLY a row that contains BOTH 'Invoice' and 'OPEN'.
//  * preferLatest=true returns the last match (newest).
//  * NOTE: This can fail when pinned columns split cells into different viewports.
//  */
// export async function findInvoiceOpenRowStrict(page, grid, { preferLatest = true } = {}) {
//   const rows = grid.locator('.ui-grid-row, [role="row"]');
//   const hasCell = (t) => grid.locator('div.ui-grid-cell-contents', { hasText: new RegExp(t, 'i') });

//   let candidate = rows
//     .filter({ has: hasCell('Invoice') })
//     .filter({ has: hasCell('\\bOPEN\\b') });

//   let count = await candidate.count();
//   if (count > 0) return preferLatest ? candidate.last() : candidate.first();

//   // Scroll current page
//   await scrollAllViewports(page, grid, { loops: 20 });
//   count = await candidate.count();
//   if (count > 0) return preferLatest ? candidate.last() : candidate.first();

//   // Increase results per page
//   const pagerSelect = grid.locator('.ui-grid-pager-panel:not(.ng-hide) .ui-grid-pager-row-count-picker select').first();
//   try { await pagerSelect.selectOption({ label: '100' }); } catch { await pagerSelect.selectOption('number:100'); }
//   await page.waitForTimeout(300);

//   // Re-check after page size change
//   count = await candidate.count();
//   if (count > 0) return preferLatest ? candidate.last() : candidate.first();

//   // Paginate ‘Next’
//   const nextBtn = grid.locator('.ui-grid-pager-next').first();
//   for (let p = 0; p < 50; p++) {
//     if ((await nextBtn.count()) === 0 || (await nextBtn.getAttribute('disabled')) !== null) break;
//     await nextBtn.click();
//     await page.waitForTimeout(350);

//     await scrollAllViewports(page, grid, { loops: 10 });
//     count = await candidate.count();
//     if (count > 0) return preferLatest ? candidate.last() : candidate.first();
//   }

//   return null;
// }

// /**
//  * OPEN the Invoice + OPEN transaction details.
//  * Tries strict same-row match first; if not found, matches by TX id across viewports.
//  *
//  * @returns {Promise<string>} Transaction No (TX...) that was opened.
//  */
// export async function openInvoiceOpenDetails(page, grid) {
//   const rows = grid.locator('.ui-grid-row, [role="row"]');
//   const cell = (re) => grid.locator('div.ui-grid-cell-contents', { hasText: re });

//   // --- Fast path: strict same-row match (works when both cells are in one viewport)
//   let invoiceOpenRow = await findInvoiceOpenRowStrict(page, grid, { preferLatest: true });
//   if (invoiceOpenRow) {
//     const viewIcon = invoiceOpenRow.locator('span.m_view[ng-click*="getTransactionDetails"]').first();
//     await expect(viewIcon).toBeVisible({ timeout: 20_000 });
//     await viewIcon.click();
//     // Try to read the TX id from the row cells
//     const texts = await invoiceOpenRow.locator('div.ui-grid-cell-contents').allTextContents();
//     const txId = texts.map(t => t.trim()).find(t => /^[A-Z]{1,2}\d+[A-Z]?$/.test(t)) || 'UNKNOWN';
//     return txId;
//   }

//   // --- Robust path: match by TX id across viewports (handles pinned columns)
//   const vps = grid.locator('.ui-grid-viewport');

//   async function scrollPage(loopCount = 20) {
//     await vps.first().waitFor({ state: 'visible', timeout: 10_000 });
//     await vps.evaluateAll(els => els.forEach(el => { el.scrollTop = 0; }));
//     for (let i = 0; i < loopCount; i++) {
//       await vps.evaluateAll(els =>
//         els.forEach(el => { el.scrollTop = Math.min(el.scrollTop + 800, el.scrollHeight); })
//       );
//       await page.waitForTimeout(150);
//     }
//   }

//   async function getTxIdFromRow(row) {
//     const texts = await row.locator('div.ui-grid-cell-contents').allTextContents();
//     return texts.map(t => t.trim()).find(t => /^[A-Z]{1,2}\d+[A-Z]?$/.test(t)) || null;
//   }

//   function rowsWithTx(txId) {
//     return rows.filter({ has: cell(new RegExp(txId, 'i')) });
//   }
//   async function hasTextForTx(txId, re) {
//     return (await rowsWithTx(txId).filter({ has: cell(re) }).count()) > 0;
//   }

//   async function findTxIdInvoiceOpen() {
//     const count = await rows.count();
//     for (let i = 0; i < count; i++) {
//       const row = rows.nth(i);
//       const hasInvoice = await row.locator('div.ui-grid-cell-contents', { hasText: /\bInvoice\b/i }).count();
//       if (!hasInvoice) continue;

//       const txId = await getTxIdFromRow(row);
//       if (!txId) continue;

//       const typeOk = await hasTextForTx(txId, /\bInvoice\b/i);
//       const statusOk = await hasTextForTx(txId, /\bOPEN\b/i);
//       if (typeOk && statusOk) return txId;
//     }
//     return null;
//   }

//   // 1) Current page
//   let txId = await findTxIdInvoiceOpen();
//   if (!txId) {
//     // 2) Scroll current page
//     await scrollPage(20);
//     txId = await findTxIdInvoiceOpen();
//   }

//   if (!txId) {
//     // 3) Set Results per page to 100 and scroll again
//     const pagerSelect = page
//       .locator('.ui-grid-pager-panel:not(.ng-hide) .ui-grid-pager-row-count-picker select')
//       .first();
//     await pagerSelect.scrollIntoViewIfNeeded();
//     await expect(pagerSelect).toBeVisible({ timeout: 10_000 });

//     try { await pagerSelect.selectOption({ label: '100' }); }
//     catch { await pagerSelect.selectOption('number:100'); }
//     await page.waitForTimeout(300);

//     await scrollPage(20);
//     txId = await findTxIdInvoiceOpen();
//   }

//   if (!txId) {
//     // 4) Paginate next
//     const nextBtn = page.locator('.ui-grid-pager-next').first();
//     for (let p = 0; p < 50 && !txId; p++) {
//       const exists = await nextBtn.count();
//       const disabled = exists ? (await nextBtn.getAttribute('disabled')) !== null : true;
//       if (!exists || disabled) break;

//       await nextBtn.click();
//       await page.waitForTimeout(350);

//       await scrollPage(10);
//       txId = await findTxIdInvoiceOpen();
//     }
//   }

//   if (!txId) {
//     throw new Error('Invoice + OPEN not found after scroll/page-size/pagination.');
//   }

//   // Click View Transaction Details for that TX
//   const txRow = rowsWithTx(txId).first();
//   const viewIcon = txRow.locator('span.m_view[ng-click*="getTransactionDetails"]').first();
//   await expect(viewIcon).toBeVisible({ timeout: 20_000 });
//   await viewIcon.click();

//   return txId;
// }

// helpers/uiGrid.js
import { expect } from '@playwright/test';

export async function resolveVisibleGrid(page) {
  const pagerSelect = page
    .locator('.ui-grid-pager-panel:not(.ng-hide) .ui-grid-pager-row-count-picker select')
    .first();

  await pagerSelect.scrollIntoViewIfNeeded();
  await pagerSelect.waitFor({ state: 'visible', timeout: 10_000 });

  const grid = page.locator('.ui-grid').filter({ has: pagerSelect }).first();
  await grid.locator('.ui-grid-canvas').first().waitFor({ state: 'visible', timeout: 10_000 });

  return { grid, pagerSelect };
}

export async function scrollAllViewports(
  page,
  grid,
  { step = 800, loops = 30, pauseMs = 150 } = {}
) {
  const vps = grid.locator('.ui-grid-viewport');
  await vps.first().waitFor({ state: 'visible', timeout: 10_000 });
  await vps.evaluateAll(els => els.forEach(el => { el.scrollTop = 0; }));

  for (let i = 0; i < loops; i++) {
    await vps.evaluateAll((els, s) => {
      els.forEach(el => { el.scrollTop = Math.min(el.scrollTop + s, el.scrollHeight); });
    }, step);
    await page.waitForTimeout(pauseMs);
  }
}

/**
 * Scroll until the candidate locator is found OR the grid reaches bottom.
 * Returns true if found, false if reached bottom without finding.
 */
async function scrollUntilFound(page, grid, candidate, { step = 800, pauseMs = 150, maxRounds = 200 } = {}) {
  const vps = grid.locator('.ui-grid-viewport');
  await vps.first().waitFor({ state: 'visible', timeout: 10_000 });

  // Reset to top
  await vps.evaluateAll(els => els.forEach(el => { el.scrollTop = 0; }));
  if (await candidate.count() > 0) return true;

  for (let round = 0; round < maxRounds; round++) {
    // Scroll all viewports one step and return whether all hit bottom
    const reachedBottom = await vps.evaluateAll((els, s) => {
      let allBottom = true;
      els.forEach(el => {
        const maxScrollTop = el.scrollHeight - el.clientHeight;
        if (el.scrollTop < maxScrollTop - 1) allBottom = false;
        el.scrollTop = Math.min(el.scrollTop + s, el.scrollHeight);
      });
      return allBottom;
    }, step);

    await page.waitForTimeout(pauseMs);

    // Check after this step
    if (await candidate.count() > 0) return true;
    if (reachedBottom) break;
  }

  return (await candidate.count()) > 0;
}

/**
 * Strict: find ONLY a row that contains BOTH 'Invoice' and 'OPEN'.
 * preferLatest=true returns the last match (newest).
 * NOTE: This can fail when pinned columns split cells into different viewports.
 *       We now scroll UNTIL FOUND after setting page size = 100 (as requested).
 */
export async function findInvoiceOpenRowStrict(page, grid, { preferLatest = true } = {}) {
  const rows = grid.locator('.ui-grid-row, [role="row"]');
  const hasCell = (t) => grid.locator('div.ui-grid-cell-contents', { hasText: new RegExp(t, 'i') });

  let candidate = rows
    .filter({ has: hasCell('\\bInvoice\\b') })
    .filter({ has: hasCell('\\bOPEN\\b') });

  // 1) Initial render
  let count = await candidate.count();
  if (count > 0) return preferLatest ? candidate.last() : candidate.first();

  // 2) Scroll current page UNTIL FOUND
  const foundOnPage = await scrollUntilFound(page, grid, candidate, { step: 800, pauseMs: 150, maxRounds: 200 });
  if (foundOnPage) return preferLatest ? candidate.last() : candidate.first();

  // 3) Increase results per page to 100
  const pagerSelect = grid.locator('.ui-grid-pager-panel:not(.ng-hide) .ui-grid-pager-row-count-picker select').first();
  try { await pagerSelect.selectOption({ label: '100' }); }
  catch { await pagerSelect.selectOption('number:100'); }
  await page.waitForTimeout(300);

  // 4) Scroll AGAIN UNTIL FOUND (critical after page-size change)
  const foundAfterSize = await scrollUntilFound(page, grid, candidate, { step: 800, pauseMs: 150, maxRounds: 300 });
  if (foundAfterSize) return preferLatest ? candidate.last() : candidate.first();

  // 5) Paginate ‘Next’ and scroll each page UNTIL FOUND
  const nextBtn = grid.locator('.ui-grid-pager-next').first();
  for (let p = 0; p < 50; p++) {
    const exists = await nextBtn.count();
    const disabled = exists ? (await nextBtn.getAttribute('disabled')) !== null : true;
    if (!exists || disabled) break;

    await nextBtn.click();
    await page.waitForTimeout(350);

    const foundOnNext = await scrollUntilFound(page, grid, candidate, { step: 800, pauseMs: 150, maxRounds: 200 });
    if (foundOnNext) return preferLatest ? candidate.last() : candidate.first();
  }

  // Not found
  return null;
}

/**
 * OPEN the Invoice + OPEN transaction details.
 * Tries strict same-row match first; if not found, matches by TX id across viewports.
 *
 * @returns {Promise<string>} Transaction No (TX...) that was opened.
 */
export async function openInvoiceOpenDetails(page, grid) {
  const rows = grid.locator('.ui-grid-row, [role="row"]');
  const cell = (re) => grid.locator('div.ui-grid-cell-contents', { hasText: re });

  // --- Fast path: strict same-row match
  let invoiceOpenRow = await findInvoiceOpenRowStrict(page, grid, { preferLatest: true });
  if (invoiceOpenRow) {
    const viewIcon = invoiceOpenRow.locator('span.m_view[ng-click*="getTransactionDetails"]').first();
    await expect(viewIcon).toBeVisible({ timeout: 20_000 });
    await viewIcon.click();
    const texts = await invoiceOpenRow.locator('div.ui-grid-cell-contents').allTextContents();
    const txId = texts.map(t => t.trim()).find(t => /^[A-Z]{1,2}\d+[A-Z]?$/.test(t)) || 'UNKNOWN';
    return txId;
  }

  // --- Robust path: match by TX id across viewports (handles pinned columns)
  const vps = grid.locator('.ui-grid-viewport');

  async function scrollPageUntilFoundTx(findTxFn, { step = 800, pauseMs = 150, maxRounds = 200 } = {}) {
    await vps.first().waitFor({ state: 'visible', timeout: 10_000 });
    await vps.evaluateAll(els => els.forEach(el => { el.scrollTop = 0; }));

    let txId = await findTxFn();
    if (txId) return txId;

    for (let round = 0; round < maxRounds; round++) {
      const reachedBottom = await vps.evaluateAll((els, s) => {
        let allBottom = true;
        els.forEach(el => {
          const maxScrollTop = el.scrollHeight - el.clientHeight;
          if (el.scrollTop < maxScrollTop - 1) allBottom = false;
          el.scrollTop = Math.min(el.scrollTop + s, el.scrollHeight);
        });
        return allBottom;
      }, step);
      await page.waitForTimeout(pauseMs);

      txId = await findTxFn();
      if (txId) return txId;
      if (reachedBottom) break;
    }
    return null;
  }

  async function getTxIdFromRow(row) {
    const texts = await row.locator('div.ui-grid-cell-contents').allTextContents();
    return texts.map(t => t.trim()).find(t => /^[A-Z]{1,2}\d+[A-Z]?$/.test(t)) || null;
  }

  function rowsWithTx(txId) {
    return rows.filter({ has: cell(new RegExp(txId, 'i')) });
  }
  async function hasTextForTx(txId, re) {
    return (await rowsWithTx(txId).filter({ has: cell(re) }).count()) > 0;
  }
  async function findTxIdInvoiceOpen() {
    const count = await rows.count();
    for (let i = 0; i < count; i++) {
      const row = rows.nth(i);
      const hasInvoice = await row.locator('div.ui-grid-cell-contents', { hasText: /\bInvoice\b/i }).count();
      if (!hasInvoice) continue;

      const txId = await getTxIdFromRow(row);
      if (!txId) continue;

      const typeOk = await hasTextForTx(txId, /\bInvoice\b/i);
      const statusOk = await hasTextForTx(txId, /\bOPEN\b/i);
      if (typeOk && statusOk) return txId;
    }
    return null;
  }

  // Current page: scroll UNTIL FOUND (by TX matching)
  let txId = await scrollPageUntilFoundTx(findTxIdInvoiceOpen, { step: 800, pauseMs: 150, maxRounds: 200 });

  if (!txId) {
    // Set 100 then scroll UNTIL FOUND
    const pagerSelect = page
      .locator('.ui-grid-pager-panel:not(.ng-hide) .ui-grid-pager-row-count-picker select')
      .first();
    await pagerSelect.scrollIntoViewIfNeeded();
    await expect(pagerSelect).toBeVisible({ timeout: 10_000 });

    try { await pagerSelect.selectOption({ label: '100' }); }
    catch { await pagerSelect.selectOption('number:100'); }
    await page.waitForTimeout(300);

    txId = await scrollPageUntilFoundTx(findTxIdInvoiceOpen, { step: 800, pauseMs: 150, maxRounds: 300 });
  }

  if (!txId) {
    // Paginate next then scroll UNTIL FOUND per page
    const nextBtn = page.locator('.ui-grid-pager-next').first();
    for (let p = 0; p < 50 && !txId; p++) {
      const exists = await nextBtn.count();
      const disabled = exists ? (await nextBtn.getAttribute('disabled')) !== null : true;
      if (!exists || disabled) break;

      await nextBtn.click();
      await page.waitForTimeout(350);

      txId = await scrollPageUntilFoundTx(findTxIdInvoiceOpen, { step: 800, pauseMs: 150, maxRounds: 200 });
    }
  }

  if (!txId) throw new Error('Invoice + OPEN not found after scroll/page-size/pagination.');

  // Click View icon for that TX
  const txRow = rowsWithTx(txId).first();
  const viewIcon = txRow.locator('span.m_view[ng-click*="getTransactionDetails"]').first();
  await expect(viewIcon).toBeVisible({ timeout: 20_000 });
  await viewIcon.click();

  return txId;
}
