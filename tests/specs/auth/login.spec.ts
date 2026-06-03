/**
 * login.spec.ts — hiworks 로그인 E2E 테스트
 *
 * 테스트 시나리오:
 * 1. 정상 로그인 (이메일 → 다음 → 비밀번호 → OTP)
 * 2. 존재하지 않는 이메일 → 에러 메시지 확인
 * 3. 잘못된 비밀번호 → 에러 메시지 확인
 * 4. 잘못된 OTP → 에러 메시지 확인
 * 5. 로그인 상태 유지 확인 (새로고침 후에도 로그인 유지)
 * 6. 로그아웃 후 접근 차단 확인
 */

import { test, expect } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';

test.describe('로그인', () => {

  // ── 1. 정상 로그인 ─────────────────────────────────────
  test('이메일 + 비밀번호 + OTP로 정상 로그인', async ({ page }) => {
    const loginPage = new LoginPage(page);

    await test.step('로그인 페이지 접속', async () => {
      await loginPage.goto();
    });

    await test.step('이메일 → 다음 → 비밀번호 → 로그인', async () => {
      await loginPage.fillCredentials(
        process.env.TEST_EMAIL!,
        process.env.TEST_PASSWORD!,
      );
    });

    await test.step('OTP 자동 입력', async () => {
      await loginPage.fillOTP();
    });

    await test.step('로그인 성공 확인', async () => {
      await loginPage.expectLoginSuccess();
    });
  });

  // ── 2. 존재하지 않는 이메일 ──────────────────────────────
  test('존재하지 않는 이메일 → 에러 메시지 표시', async ({ page }) => {
    const loginPage = new LoginPage(page);

    await loginPage.goto();

    await test.step('존재하지 않는 이메일 입력 후 다음 클릭', async () => {
      await loginPage.emailInput.fill('invalid-user-12345@notexist.com');
      await loginPage.nextButton.click();
    });

    await test.step('에러 메시지 확인', async () => {
      await loginPage.expectError('계정을 다시 확인해주세요');
    });
  });

  // ── 3. 잘못된 비밀번호 ────────────────────────────────
  test('잘못된 비밀번호 → 에러 메시지 표시', async ({ page }) => {
    const loginPage = new LoginPage(page);

    await loginPage.goto();
    await loginPage.fillCredentials(
      process.env.TEST_EMAIL!,
      'wrong-password-12345',
    );

    await test.step('에러 메시지 확인', async () => {
      await loginPage.expectError('ID 또는 비밀번호를 다시 확인해주세요');
    });
  });

  // ── 4. 잘못된 OTP ────────────────────────────────────
  test('잘못된 OTP 코드 → 에러 메시지 표시', async ({ page }) => {
    const loginPage = new LoginPage(page);

    await loginPage.goto();
    await loginPage.fillCredentials(
      process.env.TEST_EMAIL!,
      process.env.TEST_PASSWORD!,
    );

    await test.step('잘못된 OTP 코드 입력', async () => {
      await loginPage.otpInput.waitFor({ state: 'visible' });
      await loginPage.otpInput.fill('000000');
      await loginPage.otpSubmitButton.click();
    });

    await test.step('OTP 에러 메시지 확인', async () => {
      await loginPage.expectError('OTP인증번호가 다릅니다');
    });
  });

  // ── 5. 로그인 상태 유지 ───────────────────────────────
  test('로그인 후 새로고침해도 세션 유지', async ({ page }) => {
    const loginPage = new LoginPage(page);

    await loginPage.goto();
    await loginPage.fillCredentials(
      process.env.TEST_EMAIL!,
      process.env.TEST_PASSWORD!,
    );
    await loginPage.fillOTP();
    await loginPage.expectLoginSuccess();

    await test.step('새로고침 후 세션 유지 확인', async () => {
      await page.reload();
      await loginPage.expectLoginSuccess();
    });
  });

  // ── 6. 로그아웃 후 접근 차단 ─────────────────────────
  test('로그아웃 후 보호된 페이지 접근 시 로그인으로 리다이렉트', async ({ page }) => {
    const loginPage = new LoginPage(page);

    await loginPage.goto();
    await loginPage.fillCredentials(
      process.env.TEST_EMAIL!,
      process.env.TEST_PASSWORD!,
    );
    await loginPage.fillOTP();
    await loginPage.expectLoginSuccess();

    await test.step('로그아웃', async () => {
      await page.getByRole('button', { name: '프로필' }).click();
      await page.getByRole('link', { name: '로그아웃' }).click();
      await expect(page).toHaveURL(/login/);
    });

    await test.step('보호된 페이지 접근 시 로그인으로 리다이렉트', async () => {
      await page.goto('/');
      await expect(page).toHaveURL(/login/);
    });
  });

});
