/**
 * 개인 주소록 — 연락처 검색
 */

import { test } from '@playwright/test';
import { AddressBookPage } from '../../../pages/AddressBookPage';

test('연락처 검색', async ({ page }) => {
  const ab = await AddressBookPage.open(page);

  await test.step('검색어 입력', async () => {
    await ab.search('테스트');
  });

  await test.step('검색 결과 목록 표시 확인', async () => {
    await ab.page.waitForLoadState('networkidle');
    await ab.expectContactListVisible();
  });
});
