/**
 * 개인 주소록 — 연락처 추가
 */

import { test } from '@playwright/test';
import { AddressBookPage } from '../../../pages/AddressBookPage';

const ts = Date.now();
const TEST_CONTACT = {
  name: `테스트_${ts}`,
  email: `test_${ts}@test.com`,
  phone: '010-1234-5678',
  company: '가비아',
  department: '개발',
  position: '파트장',
  address: '서울특별시 테스트구 테스트로',
  homepage: 'https://gabiaoffice.hiworks.com',
  birthday: '20250603',
  memo: '메모 테스트',
};

test('연락처 추가', async ({ page }) => {
  const ab = await AddressBookPage.open(page);

  await test.step('연락처 추가 버튼 클릭', async () => {
    await ab.addContactButton.click();
  });

  await test.step('연락처 추가 모달이 열림', async () => {
    await ab.expectAddContactModalVisible();
  });

  await test.step('개인 주소록 탭이 선택되어 있음', async () => {
    await ab.expectPersonalTabSelected();
  });

  await test.step('추가 입력 버튼 클릭', async () => {
    await ab.moreFieldsButton.click();
  });

  await test.step('모든 폼 필드가 렌더링됨', async () => {
    await ab.expectAllFormFieldsVisible();
  });

  await test.step('각 필드에 값 입력', async () => {
    await ab.nameInput.fill(TEST_CONTACT.name);
    await ab.emailInput.fill(TEST_CONTACT.email);
    await ab.phoneInput.fill(TEST_CONTACT.phone);
    await ab.companyInput.fill(TEST_CONTACT.company);
    await ab.departmentInput.fill(TEST_CONTACT.department);
    await ab.positionInput.fill(TEST_CONTACT.position);
    await ab.addressInput.fill(TEST_CONTACT.address);
    await ab.homepageInput.fill(TEST_CONTACT.homepage);
    await ab.birthdayInput.fill(TEST_CONTACT.birthday);
    await ab.memoInput.fill(TEST_CONTACT.memo);
  });

  await test.step('저장 후 검색으로 확인', async () => {
    await ab.saveButton.click();
    await ab.search(TEST_CONTACT.name);
    await ab.expectContactVisible(TEST_CONTACT.name);
  });
});
