/**
 * 개인 주소록 — 연락처 목록 조회
 */

import { test } from '@playwright/test';
import { AddressBookPage } from '../../../pages/AddressBookPage';

test('연락처 목록 조회', async ({ page }) => {
  const ab = await AddressBookPage.open(page);

  await test.step('연락처 목록 컨테이너가 표시됨', async () => {
    await ab.expectContactListVisible();
  });

  await test.step('연락처 항목이 1개 이상 있음', async () => {
    await ab.expectContactsNotEmpty();
  });
});
