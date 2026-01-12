// helpers/auth.js
import { LoginPageSit2 } from '../pages/Loginpage.sit2.js';
import { LoginPageStaging2 } from '../pages/Loginpage.staging2.js';

export async function ensureAuth(page, env) {
  // SIT1 uses stored auth file, no automated login
  if (env === 'sit1') return;

  const prefix = env.toUpperCase();
  const loginPath = process.env[`${prefix}_LOGIN_URL`];
  const user = process.env[`${prefix}_USERNAME`];
  const pass = process.env[`${prefix}_PASSWORD`];

  // Create login page object depending on environment
  let lp = null;

  if (env === 'sit2') {
    lp = new LoginPageSit2(page);
  } else if (env === 'staging2') {
    lp = new LoginPageStaging2(page);
  }

  // If no valid environment → throw error
  if (!lp) {
    throw new Error(
      `No login page found for env "${env}". Only sit2 and staging2 use automated login.`
    );
  }

  // Perform login
  await lp.gotoLogin(loginPath);
  await lp.login(user, pass);

  console.log(`Logged in to ${env.toUpperCase()} (session not saved).`);
}
