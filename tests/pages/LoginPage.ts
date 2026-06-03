import { Page, Locator, expect } from '@playwright/test';
import { getCurrentOTP } from '../utils/totp';

export class LoginPage {
  readonly page: Page;

  // ── 1단계: 이메일 ──────────────────────────────────────
  readonly emailInput: Locator;
  readonly nextButton: Locator;

  // ── 2단계: 비밀번호 ─────────────────────────────────────
  readonly passwordInput: Locator;
  readonly loginButton: Locator;

  // ── 3단계: OTP ──────────────────────────────────────────
  readonly otpInput: Locator;
  readonly otpSubmitButton: Locator;

  // ── 에러 메시지 ──────────────────────────────────────────
  readonly errorMessage: Locator;

  constructor(page: Page) {
    this.page = page;

    this.emailInput      = page.getByRole('textbox', { name: 'id@company.onhiworks.com' });
    this.nextButton      = page.getByRole('button', { name: /다음|Next/i });
    this.passwordInput   = page.getByRole('textbox', { name: /비밀번호|Password/i });
    this.loginButton     = page.getByRole('button', { name: /^(로그인|Sign-in|Login)$/i });
    this.otpInput        = page.getByRole('textbox', { name: /자리 인증번호|digit.*code|verification/i });
    this.otpSubmitButton = page.getByRole('button', { name: /^확인$/ });

    // 에러 텍스트를 직접 탐지 (role="alert" 미사용)
    this.errorMessage = page.locator('[class*="error"],[class*="Error"],[class*="invalid"],[role="alert"]').first();
  }

  async goto() {
    await this.page.goto('/');
    await this.page.waitForLoadState('networkidle');
  }

  /** 이메일 → 다음 → 비밀번호 → 로그인 (2단계 플로우) */
  async fillCredentials(email: string, password: string) {
    await this.emailInput.fill(email);
    await this.nextButton.click();

    await this.passwordInput.waitFor({ state: 'visible' });
    await this.passwordInput.fill(password);
    await this.loginButton.click();
  }

  /** OTP 입력창이 나타나면 자동 입력 */
  async fillOTP() {
    await this.otpInput.waitFor({ state: 'visible' });
    const otp = getCurrentOTP();
    await this.otpInput.fill(otp);
    await this.otpSubmitButton.click();
  }

  /** 로그인 성공 = 로그인 페이지에서 벗어남 */
  async expectLoginSuccess() {
    await expect(this.page).not.toHaveURL(/login/i, { timeout: 15_000 });
  }

  /** 에러 메시지 확인 — 텍스트 직접 매칭 */
  async expectError(message: string) {
    await expect(this.page.getByText(message, { exact: false })).toBeVisible({ timeout: 5_000 });
  }
}
