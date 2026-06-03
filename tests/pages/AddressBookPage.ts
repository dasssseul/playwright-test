import { Page, Locator, expect } from '@playwright/test';

export class AddressBookPage {
  readonly page: Page;

  // ── 연락처 목록 ──────────────────────────────────────────
  readonly contactList: Locator;
  readonly contactItem: Locator;

  // ── 검색 ─────────────────────────────────────────────────
  readonly searchInput: Locator;

  // ── 연락처 추가 버튼 / 모달 ───────────────────────────────
  readonly addContactButton: Locator;
  readonly addContactModal: Locator;
  readonly personalTab: Locator;

  // ── 연락처 삭제 ───────────────────────────────────────────
  readonly moreActionsButton: Locator;
  readonly deleteButton: Locator;
  readonly trashLink: Locator;
  readonly selectAllCheckbox: Locator;
  readonly permanentDeleteButton: Locator;
  readonly confirmPermanentDeleteButton: Locator;

  // ── 연락처 추가 폼 (기본) ─────────────────────────────────
  readonly nameInput: Locator;
  readonly emailInput: Locator;
  readonly phoneInput: Locator;
  readonly moreFieldsButton: Locator;

  // ── 연락처 추가 폼 (추가 입력) ────────────────────────────
  readonly companyInput: Locator;
  readonly departmentInput: Locator;
  readonly positionInput: Locator;
  readonly addressInput: Locator;
  readonly homepageInput: Locator;
  readonly birthdayInput: Locator;
  readonly memoInput: Locator;

  readonly saveButton: Locator;

  constructor(page: Page) {
    this.page = page;

    this.contactList = page.locator('[class*="contact-list"],[class*="contactList"]').first();
    this.contactItem = page.locator('[class*="contact-item"],[class*="contactItem"]');

    this.searchInput = page.getByRole('textbox', { name: '이름, 회사명, 전화번호 검색' });

    this.addContactButton = page.getByRole('button', { name: '연락처 추가' });
    // mantine dialog — role='dialog' 가 없으면 '연락처 추가' 헤딩으로 fallback
    this.addContactModal = page.getByRole('dialog');
    // 모달 내 탭 버튼 — getByRole('button')으로 고유하게 1개 매칭됨
    this.personalTab = page.getByRole('button', { name: '개인 주소록' });

    // TODO: 사이드바 더보기(...) 버튼 — codegen 결과가 '#mantine-xxx-target > .mantine-focus-auto' 형태로
    // mantine 랜덤 ID라 불안정. Inspector에서 aria-label 또는 data-* 속성 확인 후 안정적인 선택자로 교체 필요
    // 현재 임시: ID가 '-target'으로 끝나는 div 안의 .mantine-focus-auto
    this.moreActionsButton = page.locator('[id$="-target"] > .mantine-focus-auto').last();
    this.deleteButton = page.getByRole('button', { name: '삭제' });
    this.trashLink = page.getByRole('link', { name: '휴지통' });
    this.selectAllCheckbox = page.getByRole('checkbox').first();
    this.permanentDeleteButton = page.getByRole('button', { name: '완전 삭제' }).first();
    this.confirmPermanentDeleteButton = page.getByRole('dialog').getByRole('button', { name: '완전 삭제' });

    this.nameInput = page.getByRole('textbox', { name: '이름 *' });
    this.emailInput = page.getByRole('textbox', { name: '이메일' });
    this.phoneInput = page.getByRole('textbox', { name: '전화번호', exact: true });
    this.moreFieldsButton = page.getByRole('button', { name: '추가 입력 열기' });

    this.companyInput = page.getByRole('textbox', { name: '회사', exact: true });
    this.departmentInput = page.getByRole('textbox', { name: '부서' });
    this.positionInput = page.getByRole('textbox', { name: '직급' });
    this.addressInput = page.getByRole('textbox', { name: '주소' });
    this.homepageInput = page.getByRole('textbox', { name: '홈페이지' });
    this.birthdayInput = page.getByRole('textbox', { name: '생일' });
    this.memoInput = page.getByRole('textbox', { name: '메모' });
    this.saveButton = page.getByRole('button', { name: '저장', exact: true });
  }

  /** 주소록 솔루션 URL로 직접 이동 (storageState로 로그인된 상태 전제) */
  static async open(page: Page): Promise<AddressBookPage> {
    const url = process.env.ADDRESSBOOK_URL ?? 'https://address-book.gabiaoffice.hiworks.com';
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    return new AddressBookPage(page);
  }

  /** 연락처 검색 */
  async search(keyword: string) {
    await this.searchInput.waitFor({ state: 'visible' });
    await this.searchInput.fill(keyword);
    await this.page.keyboard.press('Enter');
  }

  /** 연락처 추가 모달이 열렸는지 확인 */
  async expectAddContactModalVisible() {
    await expect(this.addContactModal).toBeVisible({ timeout: 5_000 });
  }

  /** 개인 주소록 탭이 선택되어 있는지 확인 */
  async expectPersonalTabSelected() {
    await expect(this.personalTab).toBeVisible({ timeout: 5_000 });
    // 선택 상태: aria-pressed, aria-selected, data-active 중 실제 DOM 속성 확인 후 추가
  }

  /** 추가 입력 열기 후 모든 폼 필드가 렌더링됐는지 확인 */
  async expectAllFormFieldsVisible() {
    await expect(this.nameInput).toBeVisible();
    await expect(this.emailInput).toBeVisible();
    await expect(this.phoneInput).toBeVisible();
    await expect(this.companyInput).toBeVisible();
    await expect(this.departmentInput).toBeVisible();
    await expect(this.positionInput).toBeVisible();
    await expect(this.addressInput).toBeVisible();
    await expect(this.homepageInput).toBeVisible();
    await expect(this.birthdayInput).toBeVisible();
    await expect(this.memoInput).toBeVisible();
  }

  /** 연락처 목록 컨테이너가 표시되는지 확인 */
  async expectContactListVisible() {
    await expect(this.contactList).toBeVisible({ timeout: 10_000 });
  }

  /** 연락처 항목이 1개 이상 있는지 확인 */
  async expectContactsNotEmpty() {
    await this.contactItem.first().waitFor({ state: 'visible', timeout: 10_000 });
    const count = await this.contactItem.count();
    expect(count).toBeGreaterThan(0);
  }

  /** 특정 이름의 연락처가 목록에 표시되는지 확인 */
  async expectContactVisible(name: string) {
    await expect(this.page.getByRole('cell').filter({ hasText: name }).first()).toBeVisible({ timeout: 10_000 });
  }

  /** 특정 이름의 연락처가 목록에서 사라졌는지 확인 */
  async expectContactHidden(name: string) {
    await expect(this.page.getByRole('cell').filter({ hasText: name }).first()).toBeHidden({ timeout: 10_000 });
  }

  /** 연락처 삭제 (휴지통으로 이동) */
  async deleteContact(name: string) {
    await this.page.getByRole('cell').filter({ hasText: name }).first().click();
    // TODO: moreActionsButton 선택자 불안정 — Inspector에서 aria-label 확인 후 교체
    await this.moreActionsButton.click();
    await this.deleteButton.click();
  }

  /** 휴지통에서 전체 영구 삭제 */
  async permanentDeleteAll() {
    await this.trashLink.click();
    await this.selectAllCheckbox.check();
    await this.permanentDeleteButton.click();
    // 확인 버튼 클릭 후 앱이 페이지 전체를 reload하므로 navigation과 함께 처리
    await Promise.all([
      this.page.waitForLoadState('networkidle'),
      this.confirmPermanentDeleteButton.click(),
    ]);
  }
}
