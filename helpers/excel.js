
// // helpers/excel.js
// import fs from 'fs';
// import * as XLSX from 'xlsx';

// const SHEET = 'Validation';
// const HEADERS = ['Checkpoint', 'Input', 'Pre-req', 'Expected Outcome', 'Actual Outcome', 'Status'];

// /**
//  * Append one validation row to an Excel file.
//  * Creates the file/sheet if it doesn't exist.
//  */
// export function appendValidationRow({
//   filePath = 'Accounting_Validation.xlsx',
//   checkpoint,
//   input,
//   preReq,
//   expected,
//   actual,
//   status
// }) {
//   let wb, ws;

//   if (fs.existsSync(filePath)) {
//     wb = XLSX.readFile(filePath);
//     ws = wb.Sheets[SHEET];
//     if (!ws) {
//       ws = XLSX.utils.aoa_to_sheet([HEADERS]);
//       XLSX.utils.book_append_sheet(wb, ws, SHEET);
//     }
//   } else {
//     wb = XLSX.utils.book_new();
//     ws = XLSX.utils.aoa_to_sheet([HEADERS]);
//     XLSX.utils.book_append_sheet(wb, ws, SHEET);
//   }

//   const existing = XLSX.utils.sheet_to_json(ws, { header: 1 });
//   existing.push([checkpoint, input, preReq, expected, actual, status]);

//   const newWs = XLSX.utils.aoa_to_sheet(existing);
//   wb.Sheets[SHEET] = newWs;
//   XLSX.writeFile(wb, filePath);
// }

// // helpers/excel.js
// import fs from 'fs';
// import * as XLSX from 'xlsx';

// const SHEET = 'Validation';
// const HEADERS = ['Checkpoint', 'Input', 'Pre-req', 'Expected Outcome', 'Actual Outcome', 'Status'];

// export function appendValidationRow({
//   filePath = 'Accounting_Validation.xlsx',
//   checkpoint,
//   input,
//   preReq,
//   expected,
//   actual,
//   status
// }) {
//   let wb, ws;

//   if (fs.existsSync(filePath)) {
//     const buf = fs.readFileSync(filePath);             // read raw bytes
//     wb = XLSX.read(buf, { type: 'buffer' });           // parse buffer
//     ws = wb.Sheets[SHEET] || XLSX.utils.aoa_to_sheet([HEADERS]);
//     if (!wb.Sheets[SHEET]) XLSX.utils.book_append_sheet(wb, ws, SHEET);
//   } else {
//     wb = XLSX.utils.book_new();
//     ws = XLSX.utils.aoa_to_sheet([HEADERS]);
//     XLSX.utils.book_append_sheet(wb, ws, SHEET);
//   }

//   const existing = XLSX.utils.sheet_to_json(ws, { header: 1 });
//   existing.push([checkpoint, input, preReq, expected, actual, status]);

//   wb.Sheets[SHEET] = XLSX.utils.aoa_to_sheet(existing);
//   XLSX.writeFile(wb, filePath, { bookType: 'xlsx' });  // write is fine
// }

// helpers/excel.js
import fs from 'fs';
import * as XLSX from 'xlsx';

const SHEET = 'Validation';
const HEADERS = ['Checkpoint', 'Input', 'Pre-req', 'Expected Outcome', 'Actual Outcome', 'Status'];

export function appendValidationRow({
  filePath = 'Accounting_Validation.xlsx',
  checkpoint,
  input,
  preReq,
  expected,
  actual,
  status
}) {
  let wb, ws;

  if (fs.existsSync(filePath)) {
    const buf = fs.readFileSync(filePath);
    wb = XLSX.read(buf, { type: 'buffer' });           // ← buffer-based read
    ws = wb.Sheets[SHEET] || XLSX.utils.aoa_to_sheet([HEADERS]);
    if (!wb.Sheets[SHEET]) XLSX.utils.book_append_sheet(wb, ws, SHEET);
  } else {
    wb = XLSX.utils.book_new();
    ws = XLSX.utils.aoa_to_sheet([HEADERS]);
    XLSX.utils.book_append_sheet(wb, ws, SHEET);
  }

  const existing = XLSX.utils.sheet_to_json(ws, { header: 1 });
  existing.push([checkpoint, input, preReq, expected, actual, status]);

  wb.Sheets[SHEET] = XLSX.utils.aoa_to_sheet(existing);
  XLSX.writeFile(wb, filePath, { bookType: 'xlsx' });  // write works fine in ESM
}
