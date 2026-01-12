
// utils/reporting.js
export function createValidation({ caseId, title, input, preReq, expected }) {
  return {
    caseId,
    title,
    timestamp: new Date().toISOString(),
    input,        // object (bookingId, product, currency, env, location etc.)
    preReq,       // array of strings
    expected,     // object (rules, required rows, GL balance expectations)
    actual: null, // will be filled later
    result: null, // 'PASSED' | 'FAILED'
    reason: null, // failure reason string (optional)
  };
}

export async function finalizeValidation(testInfo, validation, { actual, passed, reason }) {
  validation.actual = actual || {};
  validation.result = passed ? 'PASSED' : 'FAILED';
  validation.reason = reason || null;

  const md =
`# Test Validation: ${validation.title}
**Case ID:** ${validation.caseId || '-'}
**Timestamp:** ${validation.timestamp}

## a) Input
\`\`\`json
${JSON.stringify(validation.input || {}, null, 2)}
\`\`\`

## b) Pre-req data/setup
${(validation.preReq || []).map((s, i) => `- ${i + 1}. ${s}`).join('\n') || '-'}

## c) Expected Outcome
\`\`\`json
${JSON.stringify(validation.expected || {}, null, 2)}
\`\`\`

## d) Actual Outcome
\`\`\`json
${JSON.stringify(validation.actual || {}, null, 2)}
\`\`\`

---

## Final Result: **${validation.result}**
${validation.reason ? `\n**Reason:** ${validation.reason}\n` : ''}
`;

  await testInfo.attach('Validation.md', { body: md, contentType: 'text/markdown' });
  await testInfo.attach('Validation.json', {
    body: JSON.stringify(validation, null, 2),
    contentType: 'application/json'
  });

  // Console summary
  console.log('\n================= VALIDATION SUMMARY =================');
  console.log(md);
  console.log('======================================================\n');
}
