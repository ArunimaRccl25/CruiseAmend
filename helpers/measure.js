
// helpers/measure.js
export async function measure(recorder, label, fn) {
  recorder.start(label);
  try { return await fn(); } finally { recorder.end(label); }
}

export async function measureLocator(recorder, selector, action, fn) {
  const label = `${action} locator('${selector}')`;
  recorder.start(label);
  try { return await fn(); } finally { recorder.end(label); }
}
