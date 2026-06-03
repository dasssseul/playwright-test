/**
 * explore.spec.ts — 선택자 탐색 전용 (실제 테스트 아님)
 *
 * 사용법:
 * 1. pnpm test:explore 실행
 * 2. Playwright UI에서 이 테스트 선택
 * 3. 화면이 멈추면 좌측 "Pick locator" 버튼으로 요소 클릭
 * 4. 나온 선택자를 LoginPage.ts에 복사
 */

import { test } from '@playwright/test';

test('hiworks 로그인 화면 선택자 탐색', async ({ page }) => {
  // 로그인 페이지 열기
  await page.goto('/login');
  await page.waitForLoadState('networkidle');

  // 여기서 일시정지 → UI에서 "Pick locator"로 요소 클릭
  await page.pause();
});
