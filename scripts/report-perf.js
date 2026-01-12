
  
// scripts/report-perf.js
// import fs from 'fs';
// import path from 'path';
// import XLSX from 'xlsx';

// (async function main() {
//   try {
//     const perfDir = path.join(process.cwd(), 'perf');
//     const rawFile = path.join(perfDir, 'raw-steps.json');

//     // 1) Ensure source JSON exists and has data
//     if (!fs.existsSync(rawFile)) {
//       console.error('❌ No raw steps file found at:', rawFile);
//       console.error('   Run your tests for each env to generate it (StepRecorder.saveRaw()).');
//       process.exit(1);
//     }

//     const jsonText = await fs.promises.readFile(rawFile, 'utf8');
//     let rows;
//     try {
//       rows = JSON.parse(jsonText);
//     } catch (e) {
//       console.error('❌ raw-steps.json is invalid JSON:', e.message);
//       process.exit(1);
//     }
//     if (!Array.isArray(rows) || rows.length === 0) {
//       console.error('❌ raw-steps.json is empty. Run tests to populate it.');
//       process.exit(1);
//     }

//     console.log(`📦 Source JSON: ${rawFile}`);
//     console.log(`🧮 Raw rows:    ${rows.length}`);

//     // --- helpers ---
//     const normalizeEnv = (raw) => {
//       const s = String(raw || '').trim().toLowerCase();
//       if (['sit1', 'sit-1', 'sit 1'].includes(s)) return 'SIT1';
//       if (['sit2', 'sit-2', 'sit 2'].includes(s)) return 'SIT2';
//       if (['staging2', 'staging 2', 'stg2', 'stg-2', 'stg 2'].includes(s)) return 'STAGING2';
//       return null; // unknown environment -> skip
//     };

//     const normalizeStep = (raw) => {
//       // Trim and collapse internal whitespace
//       const s = String(raw || '').trim().replace(/\s+/g, ' ');
//       return s;
//     };

//     const avg = (arr) =>
//       (arr.length ? Math.round(arr.reduce((s, v) => s + v, 0) / arr.length) : null);

//     // 2) Group by step and accumulate per-env durations, also track first execution index
//     // rows: [{ env: 'SIT1'|'SIT2'|'STAGING2', step: string, duration_ms: number }]
//     const stepsMap = new Map(); // step -> { SIT1:[], SIT2:[], STAGING2:[] }
//     const stepFirstIndex = new Map(); // step -> first occurrence index

//     rows.forEach((r, idx) => {
//       const step = normalizeStep(r.step);
//       const envKey = normalizeEnv(r.env);
//       const dur = Number(r.duration_ms);

//       // skip bad rows
//       if (!step || !envKey || Number.isNaN(dur)) return;

//       if (!stepsMap.has(step)) {
//         stepsMap.set(step, { SIT1: [], SIT2: [], STAGING2: [] });
//         stepFirstIndex.set(step, idx); // first time we see this step
//       }
//       stepsMap.get(step)[envKey].push(dur);
//     });

//     // 3) Build summary rows
//     const buildSummary = () => {
//       const summary = [];
//       for (const [step, buckets] of stepsMap.entries()) {
//         const sit1Avg = avg(buckets.SIT1);
//         const sit2Avg = avg(buckets.SIT2);
//         const stgAvg  = avg(buckets.STAGING2);

//         const present = [sit1Avg, sit2Avg, stgAvg].filter((v) => typeof v === 'number');
//         const min = present.length ? Math.min(...present) : '';
//         const max = present.length ? Math.max(...present) : '';
//         const range = min !== '' && max !== '' ? max - min : '';

//         let fastestEnv = '';
//         if (present.length) {
//           const pairs = [
//             ['SIT1', sit1Avg],
//             ['SIT2', sit2Avg],
//             ['STAGING2', stgAvg],
//           ]
//             .filter(([, v]) => typeof v === 'number')
//             .sort((a, b) => a[1] - b[1]); // ascending by avg
//           fastestEnv = pairs[0][0];
//         }

//         summary.push({
//           Step: step,
//           'SIT1 Avg [ms]': sit1Avg ?? '',
//           'SIT2 Avg [ms]': sit2Avg ?? '',
//           'STAGING2 Avg [ms]': stgAvg ?? '',
//           'Min [ms]': min,
//           'Max [ms]': max,
//           'Range [ms]': range,
//           'Fastest Env': fastestEnv,
//           _execIndex: stepFirstIndex.get(step), // for execution-order sorting
//         });
//       }
//       return summary;
//     };

//     const summary = buildSummary();

//     // 4) Write Excel with two views: alphabetical and execution order
//     if (!fs.existsSync(perfDir)) fs.mkdirSync(perfDir, { recursive: true });
//     const outXlsx = path.join(perfDir, 'performance-comparison.xlsx');

//     const wb = XLSX.utils.book_new();

//     // Alphabetical sheet
//     const summaryAlpha = [...summary].sort((a, b) => a.Step.localeCompare(b.Step));
//     summaryAlpha.forEach(r => delete r._execIndex); // remove hidden key from output
//     const wsAlpha = XLSX.utils.json_to_sheet(summaryAlpha);
//     XLSX.utils.book_append_sheet(wb, wsAlpha, 'Comparison (A–Z)');

//     // Execution-order sheet
//     const summaryExec = [...summary].sort((a, b) => (a._execIndex ?? 0) - (b._execIndex ?? 0));
//     summaryExec.forEach(r => delete r._execIndex);
//     const wsExec = XLSX.utils.json_to_sheet(summaryExec);
//     XLSX.utils.book_append_sheet(wb, wsExec, 'Comparison (Execution Order)');

//     XLSX.writeFile(wb, outXlsx);

//     // 5) Report status
//     console.log(`✅ Wrote Excel: ${outXlsx}`);
//     console.log(`🧾 Steps in report: ${summary.length}`);
//   } catch (err) {
//     console.error('❌ Failed to build performance report:', err);
//     process.exit(1);
//   }
// })();

// scripts/report-perf.js
import fs from 'fs';
import path from 'path';
import XLSX from 'xlsx';

(async function main() {
  try {
    const perfDir = path.join(process.cwd(), 'perf');
    const rawFile = path.join(perfDir, 'raw-steps.json');

    // 1) Ensure source JSON exists and has data
    if (!fs.existsSync(rawFile)) {
      console.error('❌ No raw steps file found at:', rawFile);
      console.error('   Run your tests for each env to generate it (StepRecorder.saveRaw()).');
      process.exit(1);
    }

    const jsonText = await fs.promises.readFile(rawFile, 'utf8');
    let rows;
    try {
      rows = JSON.parse(jsonText);
    } catch (e) {
      console.error('❌ raw-steps.json is invalid JSON:', e.message);
      process.exit(1);
    }
    if (!Array.isArray(rows) || rows.length === 0) {
      console.error('❌ raw-steps.json is empty. Run tests to populate it.');
      process.exit(1);
    }

    console.log(`📦 Source JSON: ${rawFile}`);
    console.log(`🧮 Raw rows:    ${rows.length}`);

    // --- helpers ---

    // Flexible env normalization using regex and common variants
    const normalizeEnv = (raw) => {
      const s = String(raw || '').trim();
      if (!s) return null;

      const lower = s.toLowerCase();

      // Straight matches
      if (['sit1', 'sit-1', 'sit 1'].includes(lower)) return 'SIT1';
      if (['sit2', 'sit-2', 'sit 2'].includes(lower)) return 'SIT2';
      if (['staging2', 'staging 2', 'stg2', 'stg-2', 'stg 2'].includes(lower)) return 'STAGING2';

      // Regex variants (handles extras like "SIT-1A", "sit_1", "SIT(1)")
      if (/^sit[\s\-_]*1([a-z0-9]*)$/i.test(s)) return 'SIT1';
      if (/^sit[\s\-_]*2([a-z0-9]*)$/i.test(s)) return 'SIT2';
      if (/^staging[\s\-_]*2([a-z0-9]*)$/i.test(s)) return 'STAGING2';
      if (/^stg[\s\-_]*2([a-z0-9]*)$/i.test(s)) return 'STAGING2';

      // Optional: some teams log only "SIT" to mean SIT1 — enable if needed
      if (/^sit$/i.test(s)) return 'SIT1';

      return null; // unknown env -> skip row
    };

    // Normalize step text (collapse whitespace)
    const normalizeStep = (raw) => String(raw || '').trim().replace(/\s+/g, ' ');

    // Parse durations robustly: remove commas, spaces, and non-digits
    const parseDuration = (raw) => {
      if (raw == null) return NaN;
      // Allow negative? If not needed, keep positive only
      const cleaned = String(raw).replace(/[^0-9.\-]/g, ''); // keep digits, dot, minus
      // If it's "3,278" or "3278ms", cleaned becomes "3278"
      const n = Number(cleaned);
      return Number.isFinite(n) ? n : NaN;
    };

    const avg = (arr) =>
      (arr.length ? Math.round(arr.reduce((s, v) => s + v, 0) / arr.length) / 1 : null);

    // Diagnostics
    const envCounts = new Map(); // raw env -> count
    const normalizedEnvCounts = { SIT1: 0, SIT2: 0, STAGING2: 0, UNKNOWN: 0 };
    const skipSamples = []; // up to 20 samples

    // 2) Group by step/env and track first execution index
    // rows: [{ env: 'SIT1'|'SIT2'|'STAGING2', step: string, duration_ms: number }]
    const stepsMap = new Map(); // step -> { SIT1:[], SIT2:[], STAGING2:[] }
    const stepFirstIndex = new Map(); // step -> first occurrence index

    rows.forEach((r, idx) => {
      const rawEnv = r.env;
      const step = normalizeStep(r.step);
      const envKey = normalizeEnv(rawEnv);
      const dur = parseDuration(r.duration_ms);

      // Track env distribution
      const envKeyForCount = String(rawEnv ?? '').trim();
      envCounts.set(envKeyForCount, (envCounts.get(envKeyForCount) ?? 0) + 1);
      if (!envKey) normalizedEnvCounts.UNKNOWN++;
      else normalizedEnvCounts[envKey]++;

      // skip bad rows
      const isBad = !step || !envKey || Number.isNaN(dur);
      if (isBad && skipSamples.length < 20) {
        skipSamples.push({
          idx,
          step: r.step,
          env: r.env,
          duration_ms: r.duration_ms,
          reason: !step ? 'Missing/blank step'
            : !envKey ? `Unrecognized env: "${r.env}"`
            : Number.isNaN(dur) ? `Non-numeric duration (after cleaning): "${r.duration_ms}"`
            : 'Unknown',
        });
      }
      if (isBad) return;

      if (!stepsMap.has(step)) {
        stepsMap.set(step, { SIT1: [], SIT2: [], STAGING2: [] });
        stepFirstIndex.set(step, idx);
      }
      stepsMap.get(step)[envKey].push(dur);
    });

    // Print diagnostics to console
    console.log('🔎 Env label distribution (raw values):');
    for (const [env, count] of envCounts.entries()) {
      console.log(`   - "${env}": ${count}`);
    }
    console.log('🔎 Normalized env counts:', normalizedEnvCounts);

    if (skipSamples.length) {
      console.log('⚠️ Sample skipped rows (up to 20):');
      skipSamples.forEach(s => {
        console.log(`   #${s.idx}: step="${s.step}", env="${s.env}", duration="${s.duration_ms}" -> ${s.reason}`);
      });
    }

    // 3) Build summary rows
    const summary = [];
    for (const [step, buckets] of stepsMap.entries()) {
      const sit1Avg = avg(buckets.SIT1);
      const sit2Avg = avg(buckets.SIT2);
      const stgAvg  = avg(buckets.STAGING2);

      const present = [sit1Avg, sit2Avg, stgAvg].filter((v) => typeof v === 'number');
      const min = present.length ? Math.min(...present) : '';
      const max = present.length ? Math.max(...present) : '';
      const range = min !== '' && max !== '' ? max - min : '';

      let fastestEnv = '';
      if (present.length) {
        const pairs = [
          ['SIT1', sit1Avg],
          ['SIT2', sit2Avg],
          ['STAGING2', stgAvg],
        ]
          .filter(([, v]) => typeof v === 'number')
          .sort((a, b) => a[1] - b[1]); // ascending by avg
        fastestEnv = pairs[0][0];
      }

      summary.push({
        Step: step,
        'SIT1 Avg [ms]': sit1Avg ?? '',
        'SIT2 Avg [ms]': sit2Avg ?? '',
        'STAGING2 Avg [ms]': stgAvg ?? '',
        'Min [ms]': min,
        'Max [ms]': max,
        'Range [ms]': range,
        'Fastest Env': fastestEnv,
        _execIndex: stepFirstIndex.get(step), // for execution-order sorting
      });
    }

    // 4) Write Excel with two views: alphabetical and execution order
    if (!fs.existsSync(perfDir)) fs.mkdirSync(perfDir, { recursive: true });
    const outXlsx = path.join(perfDir, 'performance-comparison.xlsx');

    const wb = XLSX.utils.book_new();

    // Alphabetical sheet
    const summaryAlpha = [...summary].sort((a, b) => a.Step.localeCompare(b.Step));
    summaryAlpha.forEach(r => delete r._execIndex); // remove hidden key from output
    const wsAlpha = XLSX.utils.json_to_sheet(summaryAlpha);
    XLSX.utils.book_append_sheet(wb, wsAlpha, 'Comparison (A–Z)');

    // Execution-order sheet
    const summaryExec = [...summary].sort((a, b) => (a._execIndex ?? 0) - (b._execIndex ?? 0));
    summaryExec.forEach(r => delete r._execIndex);
    const wsExec = XLSX.utils.json_to_sheet(summaryExec);
    XLSX.utils.book_append_sheet(wb, wsExec, 'Comparison (Execution Order)');

    XLSX.writeFile(wb, outXlsx);

    // 5) Report status
    console.log(`✅ Wrote Excel: ${outXlsx}`);
    console.log(`🧾 Steps in report: ${summary.length}`);
  } catch (err) {
    console.error('❌ Failed to build performance report:', err);
    process.exit(1);
  }
})();
``
