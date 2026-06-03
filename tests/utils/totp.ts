/**
 * Google OTP (TOTP) 코드 생성 유틸리티
 * 외부 라이브러리 없이 순수 Node.js crypto로 구현
 *
 * 사용 조건: .env에 TOTP_SECRET 설정 필요
 * TOTP_SECRET = Google Authenticator 등록 시 발급받은 base32 시크릿 키
 */

import { createHmac } from 'crypto';

/**
 * Base32 디코딩 (RFC 4648)
 */
function base32Decode(base32: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const input = base32.toUpperCase().replace(/=+$/, '');

  let bits = 0;
  let value = 0;
  const output: number[] = [];

  for (const char of input) {
    const index = alphabet.indexOf(char);
    if (index === -1) continue;

    value = (value << 5) | index;
    bits += 5;

    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return Buffer.from(output);
}

/**
 * 현재 시각 기준 TOTP 코드 생성 (Google OTP 호환)
 * @param secret - base32 인코딩된 시크릿 키
 * @param window - 시간 오차 허용 범위 (기본 0 = 현재 30초 구간)
 */
export function generateTOTP(secret: string, window = 0): string {
  const key = base32Decode(secret);

  // 30초 단위 타임스텝
  const timeStep = Math.floor(Date.now() / 1000 / 30) + window;

  // 8바이트 빅엔디안으로 변환
  const timeBuffer = Buffer.alloc(8);
  timeBuffer.writeUInt32BE(Math.floor(timeStep / 2 ** 32), 0);
  timeBuffer.writeUInt32BE(timeStep >>> 0, 4);

  // HMAC-SHA1
  const hmac = createHmac('sha1', key).update(timeBuffer).digest();

  // Dynamic Truncation
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  // 6자리 코드 (앞에 0 패딩)
  return String(code % 10 ** 6).padStart(6, '0');
}

/**
 * OTP 코드 반환
 * 우선순위 1: TEST_OTP 환경변수 (대시보드에서 수동 입력한 값)
 * 우선순위 2: TOTP_SECRET으로 자동 생성
 */
export function getCurrentOTP(): string {
  // 대시보드 모달에서 전달된 수동 OTP
  const manualOtp = process.env.TEST_OTP;
  if (manualOtp) return manualOtp;

  // TOTP_SECRET 자동 생성 모드
  const secret = process.env.TOTP_SECRET;
  if (!secret) {
    throw new Error(
      'TEST_OTP 또는 TOTP_SECRET 환경변수가 필요합니다.\n' +
      '대시보드에서 OTP를 직접 입력하거나, .env.local에 TOTP_SECRET을 설정하세요.'
    );
  }

  const secondsInWindow = Math.floor(Date.now() / 1000) % 30;
  return generateTOTP(secret, secondsInWindow >= 25 ? 1 : 0);
}
