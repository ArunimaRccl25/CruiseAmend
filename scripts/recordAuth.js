// import { chromium } from 'playwright';
// import dotenv from 'dotenv';
// import readline from 'readline';

// dotenv.config();

// function wait(msg) {
//   const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
//   return new Promise((resolve) =>
//     rl.question(msg, () => {
//       rl.close();
//       resolve();
//     })
//   );
// }

// (async () => {
//   const base = process.env.SIT1_BASE_URL;
//   const login = process.env.SIT1_LOGIN_URL;

//   const browser = await chromium.launch({ headless: false });
//   const context = await browser.newContext();
//   const page = await context.newPage();

//   await page.goto(base + login);
//   console.log("🚀 SIT1: Please manually login & complete MFA.");

//   await wait("Press ENTER here AFTER completing MFA... ");

//   await context.storageState({ path: 'auth.sit1.json' });
//   console.log("✅ Saved auth.sit1.json");

//   await browser.close();
// })();

import { chromium } from 'playwright';
import dotenv from 'dotenv';

dotenv.config();
const GLOBAL_TIMEOUT = Number(process.env.GLOBAL_TIMEOUT);
(async () => {
  const base = process.env.SIT1_BASE_URL;
  const login = process.env.SIT1_LOGIN_URL;
  const username = process.env.SIT1_USERNAME;

  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();

  await page.goto(base + login);
  await page.waitForTimeout(GLOBAL_TIMEOUT);
  console.log("🚀 Login page opened. Auto-entering username...");

  // 2) Auto-fill username and click Next (if possible)
  try {
    await page.fill('#username1', username);
    await page.waitForTimeout(GLOBAL_TIMEOUT);
    console.log("✓ Username auto-filled.");

    await page.click('button[ng-click="goNext(loginUserForm)"]');
    console.log("✓ Clicked Next. Please enter your password & MFA manually.");
  } catch (e) {
    console.log("⚠️ Could not auto-fill username or click Next. Please do it manually.");
  }

  console.log("🔐 Now enter your password & complete MFA in the browser window.");

  // 3) Wait until dashboard is loaded (Selling App tile visible)
  //    This means login + MFA are finished.
  await page.waitForSelector('div.widget-item_name:has-text("Selling App")', {
    timeout: 600000, // up to 10 minutes for you to finish MFA
  });

  console.log("🏠 Dashboard detected. Saving authenticated session...");

  // 4) Save storage state to auth.sit1.json
  await context.storageState({ path: 'auth.sit1.json' });
  console.log("✅ Saved auth.sit1.json");

  await browser.close();
})();