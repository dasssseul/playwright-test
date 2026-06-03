# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 프로젝트 개요

hiworks.com 대상 E2E 테스트 자동화 프로젝트. Next.js 대시보드(포트 3000)에서 Playwright 테스트를 브라우저로 실행·모니터링한다. 패키지 매니저는 pnpm.

## 명령어

```bash
# Next.js 대시보드
pnpm dev          # 개발 서버 (http://localhost:3000 → /dashboard 자동 리다이렉트)

# Playwright 테스트
pnpm test                  # 전체 테스트 (setup → chromium 순서)
pnpm test:login            # 로그인 테스트만
pnpm test:ui               # Playwright UI 모드 (모든 테스트)
pnpm test:explore          # 선택자 탐색 전용 (UI 모드, explore 프로젝트)
pnpm test:codegen          # Playwright codegen (선택자 자동 생성)
```

## 환경 변수 (.env.local)

`.env.example`을 복사해 `.env.local` 작성:

| 변수 | 설명 |
|------|------|
| `BASE_URL` | 테스트 대상 URL (기본: `https://hiworks.com`) |
| `TEST_EMAIL` | 테스트 계정 이메일 |
| `TEST_PASSWORD` | 테스트 계정 비밀번호 |
| `TOTP_SECRET` | Google OTP base32 시크릿 (자동 생성 모드) |
| `TEST_OTP` | 수동 OTP 코드 (대시보드 모달에서 입력 시 우선 적용) |

## 아키텍처

### 두 개의 독립된 레이어

1. **Next.js 대시보드** (`src/`): 테스트를 브라우저 UI로 실행하는 도구
   - `/dashboard` — 테스트 파일 트리 + 실시간 로그 (SSE 스트리밍)
   - `GET /api/tests` — `tests/specs/**/*.spec.ts` 스캔 후 목록 반환 (`*.setup.ts` 제외)
   - `POST /api/run-test` — `npx playwright test` 서브프로세스 실행, stdout/stderr를 SSE로 스트리밍

2. **Playwright 테스트** (`tests/`): 실제 E2E 테스트 코드
   - `tests/specs/` — 테스트 스펙 (폴더명이 대시보드 카테고리)
   - `tests/pages/` — Page Object Model 클래스
   - `tests/utils/` — 유틸리티 (현재 TOTP 생성기만 있음)

### Playwright 프로젝트 구성 (playwright.config.ts)

3개의 named project가 순서대로 실행된다:
- `setup`: `auth.setup.ts`만 실행 → `.auth/user.json`에 storageState 저장
- `chromium`: setup 완료 후 나머지 스펙 실행 (`explore.spec.ts` 제외)
- `explore`: `explore.spec.ts`만 실행 (setup 의존성 없음, 선택자 탐색 전용)

### 인증 플로우

hiworks 로그인은 3단계: 이메일 → 비밀번호 → OTP. `auth.setup.ts`가 최초 1회 로그인 후 `.auth/user.json`에 쿠키·세션을 저장하면 이후 테스트는 재로그인 없이 재사용한다.

OTP 처리 우선순위: `TEST_OTP` 환경변수 → `TOTP_SECRET`으로 자동 생성 (`tests/utils/totp.ts`의 순수 Node.js crypto 구현).

### 새 테스트 추가 방법

1. `tests/specs/<폴더명>/<이름>.spec.ts` 생성
2. 파일 상단에 `/** <설명> */` JSDoc 주석 작성 → 대시보드 description으로 자동 표시
3. 필요 시 `tests/pages/`에 Page Object 추가
4. `auth.setup.ts`의 storageState가 필요하면 `playwright.config.ts`의 `chromium` 프로젝트에 자동 포함됨 (setup 불필요 테스트는 `explore` 프로젝트처럼 별도 project 추가)
