/**
 * auth.setup.ts — 로그인 상태를 .auth/user.json에 저장
 * 이후 테스트들은 이 storageState를 재사용하므로 매번 로그인 불필요
 *
 * - .auth/user.json이 이미 존재하면 로그인 건너뜀 (세션 재사용)
 * - 파일이 없을 때만 실제 로그인 후 저장 (계정 변경 시 API가 파일 삭제)
 */

import { test as setup } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import path from 'path';
import fs from 'fs';

const AUTH_DIR = path.join(process.cwd(), '.auth');
const AUTH_FILE = path.join(AUTH_DIR, 'user.json');
const SESSION_INFO_FILE = path.join(AUTH_DIR, 'session-info.json');

setup('로그인 상태 저장 (storageState)', async ({ page }) => {
  // 유효한 세션 파일이 있으면 재사용 (로그인 스킵)
  if (fs.existsSync(AUTH_FILE)) {
    console.log('✅ 기존 세션 재사용:', AUTH_FILE);
    return;
  }

  const email    = process.env.TEST_EMAIL!;
  const password = process.env.TEST_PASSWORD!;

  if (!email || !password) {
    throw new Error('TEST_EMAIL, TEST_PASSWORD 환경변수가 필요합니다.');
  }

  fs.mkdirSync(AUTH_DIR, { recursive: true });

  const loginPage = new LoginPage(page);

  await loginPage.goto();
  await loginPage.fillCredentials(email, password);
  await loginPage.fillOTP();  // OTP 입력창 등장 자동 감지
  await loginPage.expectLoginSuccess();

  await page.context().storageState({ path: AUTH_FILE });

  // 세션 정보 저장 (대시보드 세션 표시용)
  fs.writeFileSync(SESSION_INFO_FILE, JSON.stringify({ email, createdAt: Date.now() }));

  console.log(`✅ 로그인 상태 저장 완료: ${AUTH_FILE}`);
});
