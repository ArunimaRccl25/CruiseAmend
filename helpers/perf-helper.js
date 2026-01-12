

// import XLSX from 'xlsx';
// import fs from 'fs';

// export function getDuration(start, end) {
//   return ((end - start) / 1000).toFixed(2); // seconds
// }

// export function writeToExcel(data) {
//   const filePath = 'performance-results.xlsx';
//   let workbook;
//   let worksheetData = [];

//   if (fs.existsSync(filePath)) {
//     workbook = XLSX.readFile(filePath);
//     worksheetData = XLSX.utils.sheet_to_json(workbook.Sheets['Results']);
//     // Remove old sheet to avoid duplicates
//     delete workbook.Sheets['Results'];
//     workbook.SheetNames = workbook.SheetNames.filter(n => n !== 'Results');
//   } else {
//     workbook = XLSX.utils.book_new();
//   }

//   worksheetData.push(data);

//   const worksheet = XLSX.utils.json_to_sheet(worksheetData);
//   XLSX.utils.book_append_sheet(workbook, worksheet, 'Results');
//   XLSX.writeFile(workbook, filePath);

// }



// helpers/step-recorder.js
import fs from 'fs';
import path from 'path';

/**
 * Lightweight step recorder using Date.now()
 * Persists run results to perf/raw-steps.json (append-only).
 */
export class StepRecorder {
  constructor(env) {
    this.env = (env || process.env.TEST_ENV || 'sit2').toUpperCase();
    this.steps = [];          // { step, duration_ms }
    this._running = new Map(); // name -> start time
  }

  start(stepName) {
    this._running.set(stepName, Date.now());
  }

  end(stepName) {
    const t0 = this._running.get(stepName);
    if (!t0) return; // silently ignore if not started
    const t1 = Date.now();
    this._running.delete(stepName);
    this.steps.push({
      step: stepName,
      duration_ms: t1 - t0,
    });
  }

  /**
   * Append this run’s steps to perf/raw-steps.json
   * Shape: [{ env, step, duration_ms }, ...]
   */
  async saveRaw() {
    const outDir = path.join(process.cwd(), 'perf');
    const outFile = path.join(outDir, 'raw-steps.json');
    if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

    const existing = fs.existsSync(outFile)
      ? JSON.parse(await fs.promises.readFile(outFile, 'utf8') || '[]')
      : [];

      
     const rows = this.steps.map(s => ({
      env: this.env,
      step: s.step,
      duration_ms: s.duration_ms,
    }));

    existing.push(...rows);
    await fs.promises.writeFile(outFile, JSON.stringify(existing, null, 2), 'utf8');
    return outFile;
  }
}



// // helpers/step-recorder.js
// import fs from 'fs';
// import path from 'path';

// function normalize(label) {
//   return String(label || '')
//     .replace(/\s+/g, ' ')       // collapse internal whitespace
//     .trim();                    // remove leading/trailing whitespace
// }

// /**
//  * Simple step recorder using Date.now(); appends rows to perf/raw-steps.json
//  * Row: { env: 'SIT1'|'SIT2'|'STAGING2', step: string, duration_ms: number }
//  */
// export class StepRecorder {
//   constructor(env) {
//     this.env = (env || process.env.TEST_ENV || 'sit2').toUpperCase();
//     this.steps = [];
//     this._running = new Map(); // name -> start time
//   }
//   start(name) {
//     const key = normalize(name);
//     this._running.set(key, Date.now());
//   }
//   end(name) {
//     const key = normalize(name);
//     const t0 = this._running.get(key);
//     if (!t0) return;
//     const t1 = Date.now();
//     this._running.delete(key);
//     this.steps.push({ step: key, duration_ms: t1 - t0 });
//   }
//   async saveRaw() {
//     const outDir = path.join(process.cwd(), 'perf');
//     const outFile = path.join(outDir, 'raw-steps.json');
//     if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

//     const existing = fs.existsSync(outFile)
//       ? JSON.parse(await fs.promises.readFile(outFile, 'utf8') || '[]')
//       : [];

//     const rows = this.steps.map(s => ({
//       env: this.env,
//       step: s.step,
//       duration_ms: s.duration_ms,
//     }));

//     existing.push(...rows);
//     await fs.promises.writeFile(outFile, JSON.stringify(existing, null, 2), 'utf8');
//     return outFile;
//   }
// }
