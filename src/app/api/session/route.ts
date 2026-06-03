/**
 * GET  /api/session — 현재 저장된 로그인 세션 정보 조회
 * DELETE /api/session — 세션 파일 삭제 (계정 변경 시 강제 재로그인용)
 */

import { NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs';

const AUTH_DIR = path.join(process.cwd(), '.auth');
const AUTH_FILE = path.join(AUTH_DIR, 'user.json');
const SESSION_INFO_FILE = path.join(AUTH_DIR, 'session-info.json');

export async function GET() {
  if (!fs.existsSync(AUTH_FILE)) {
    return NextResponse.json({ exists: false });
  }

  let email = '';
  let createdAt = 0;
  try {
    if (fs.existsSync(SESSION_INFO_FILE)) {
      const info = JSON.parse(fs.readFileSync(SESSION_INFO_FILE, 'utf-8'));
      email = info.email ?? '';
      createdAt = info.createdAt ?? 0;
    }
  } catch {}

  return NextResponse.json({ exists: true, email, createdAt });
}

export async function DELETE() {
  try {
    if (fs.existsSync(AUTH_FILE)) fs.unlinkSync(AUTH_FILE);
    if (fs.existsSync(SESSION_INFO_FILE)) fs.unlinkSync(SESSION_INFO_FILE);
  } catch {}

  return NextResponse.json({ success: true });
}
