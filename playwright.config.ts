import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/specs',
  fullyParallel: false, // 로그인 테스트는 순차 실행
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,

  reporter: [
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['json', { outputFile: 'test-results/results.json' }],
    ['line'],
  ],

  use: {
    baseURL: process.env.BASE_URL || 'https://hiworks.com',
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },

  projects: [
    // 1단계: 인증 셋업 (storageState 저장) — 솔루션 테스트의 공통 선행 조건
    {
      name: 'setup',
      testMatch: '**/auth.setup.ts',
    },

    // 인증 테스트 — 로그인 플로우 자체를 검증하므로 직접 로그인, setup 불필요
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      testMatch: '**/auth/**',
      testIgnore: ['**/auth.setup.ts', '**/explore.spec.ts'],
    },

    // 주소록 테스트 — setup 선행 필수, storageState로 재로그인 없이 실행
    {
      name: 'addressbook',
      use: {
        ...devices['Desktop Chrome'],
        storageState: '.auth/user.json',
      },
      dependencies: ['setup'],
      testMatch: '**/addressbook/**',
    },

    // 선택자 탐색 전용 (setup 없이 바로 실행)
    {
      name: 'explore',
      use: { ...devices['Desktop Chrome'] },
      testMatch: '**/explore.spec.ts',
    },
  ],
});
