// pages/LoginPage.sit2.js

export class LoginPageSit2 {
  constructor(page) {
    this.page = page;

    // SIT2 Login Locators
    this.usernameField = '#username1';
    this.nextButton = 'button[ng-click="goNext(loginUserForm)"]';
    this.passwordField = '#password1';
    this.loginButton = 'button[ng-click="submit(loginPassForm)"]';
  }

  async gotoLogin(path) {
    await this.page.goto(path);
  }

  async login(username, password) {
    // Step 1: Enter username
    await this.page.fill(this.usernameField, username);

    // Step 2: Click Next
    await this.page.click(this.nextButton);

    // Step 3: Enter password
    await this.page.fill(this.passwordField, password);

    // Step 4: Click Login
    await Promise.all([
      this.page.waitForLoadState('networkidle'),
      this.page.click(this.loginButton),
    ]);
  }
}
