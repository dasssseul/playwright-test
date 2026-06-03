/**
 * 개인 주소록 — 연락처 삭제 및 영구 삭제
 */

import { test } from '@playwright/test';
import { AddressBookPage } from '../../../pages/AddressBookPage';

test('연락처 삭제 및 영구 삭제', async ({ page }) => {
  const ts = Date.now();
  const contactName = `삭제테스트_${ts}`;

  const ab = await AddressBookPage.open(page);

  await test.step('사전 조건: 삭제할 연락처 추가', async () => {
    await ab.addContactButton.click();
    await ab.expectAddContactModalVisible();
    await ab.nameInput.fill(contactName);
    await ab.saveButton.click();
  });

  await test.step('추가된 연락처 검색 확인', async () => {
    await ab.search(contactName);
    await ab.expectContactVisible(contactName);
  });

  await test.step('연락처 삭제 (휴지통으로 이동)', async () => {
    await ab.deleteContact(contactName);
  });

  await test.step('휴지통에서 영구 삭제', async () => {
    await ab.permanentDeleteAll();
  });

  await test.step('영구 삭제 후 검색 결과에 없음 확인', async () => {
    await ab.search(contactName);
    await ab.expectContactHidden(contactName);
  });
});
