/**
 * POST /api/run-test
 * Body: { testId: string }
 *
 * Playwright 테스트를 서버에서 실행하고 결과를 스트리밍으로 반환
 */

import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';

interface LogEntry {
  type: 'start' | 'log' | 'error' | 'done';
  message?: string;
}

interface RunRecord {
  id: string;
  testId: string;
  testName: string;
  timestamp: number;
  success: boolean;
  exitCode: number;
  summary: { total: number; passed: number; failed: number; duration: number } | null;
  logs: LogEntry[];
}

export async function POST(req: NextRequest) {
  const { testId, email, password, otp, reuseSession } = await req.json();

  if (!testId) {
    return NextResponse.json({ error: 'testId가 필요합니다' }, { status: 400 });
  }

  // 폴더명으로 실행할 Playwright 프로젝트 결정
  // 새 솔루션 추가 시 여기에 한 줄 추가
  const FOLDER_TO_PROJECT: Record<string, string> = {
    auth:        'chromium',
    addressbook: 'addressbook',
  };
  const folder = testId.split('/')[0];
  const projectName = FOLDER_TO_PROJECT[folder] ?? 'chromium';

  // auth 테스트는 로그인 플로우 자체를 검증 → 항상 자격증명 필요
  // 솔루션 테스트는 세션 재사용 시 자격증명 불필요
  const needsCredentials = folder === 'auth' || !reuseSession;

  if (needsCredentials && (!email || !password)) {
    return NextResponse.json({ error: '이메일과 비밀번호가 필요합니다' }, { status: 400 });
  }

  // 계정 변경(재로그인) 요청 시 기존 세션 삭제 → auth.setup.ts가 새로 로그인
  if (!reuseSession && folder !== 'auth') {
    const authDir = path.join(process.cwd(), '.auth');
    const authFile = path.join(authDir, 'user.json');
    const sessionInfoFile = path.join(authDir, 'session-info.json');
    try {
      if (fs.existsSync(authFile)) fs.unlinkSync(authFile);
      if (fs.existsSync(sessionInfoFile)) fs.unlinkSync(sessionInfoFile);
    } catch {}
  }

  const testFile = `tests/specs/${testId}.spec.ts`;
  const fullPath = path.join(process.cwd(), testFile);

  if (!fs.existsSync(fullPath)) {
    return NextResponse.json(
      { error: `테스트 파일을 찾을 수 없습니다: ${testFile}` },
      { status: 404 }
    );
  }

  // Server-Sent Events로 실시간 로그 스트리밍
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const send = (data: object) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      const allLogs: LogEntry[] = [];

      send({ type: 'start', message: `테스트 시작: ${testId}`, timestamp: Date.now() });
      allLogs.push({ type: 'start', message: `테스트 시작: ${testId}` });

      // npx playwright test 실행 (모달에서 입력한 자격증명을 env로 전달)
      const proc = spawn(
        'npx',
        ['playwright', 'test', testFile, '--reporter=line', '--headed', `--project=${projectName}`],
        {
          cwd: process.cwd(),
          env: {
            ...process.env,
            ...(needsCredentials ? { TEST_EMAIL: email, TEST_PASSWORD: password } : {}),
            ...(otp ? { TEST_OTP: otp } : {}),
          },
          shell: true,
        }
      );

      proc.stdout.on('data', (data: Buffer) => {
        const lines = data.toString().split('\n').filter(Boolean);
        lines.forEach(line => {
          send({ type: 'log', message: line });
          allLogs.push({ type: 'log', message: line });
        });
      });

      proc.stderr.on('data', (data: Buffer) => {
        const lines = data.toString().split('\n').filter(Boolean);
        lines.forEach(line => {
          send({ type: 'error', message: line });
          allLogs.push({ type: 'error', message: line });
        });
      });

      proc.on('close', (code) => {
        const success = code === 0;

        // JSON 결과 파일 읽기
        let summary = null;
        try {
          const resultPath = path.join(process.cwd(), 'test-results', 'results.json');
          if (fs.existsSync(resultPath)) {
            const raw = JSON.parse(fs.readFileSync(resultPath, 'utf-8'));
            summary = {
              total: raw.stats?.expected ?? 0,
              passed: raw.stats?.expected ?? 0,
              failed: raw.stats?.unexpected ?? 0,
              duration: raw.stats?.duration ?? 0,
            };
          }
        } catch {}

        // history.json에 실행 이력 저장
        try {
          const historyPath = path.join(process.cwd(), 'test-results', 'history.json');
          const record: RunRecord = {
            id: Date.now().toString(),
            testId,
            testName: testId.split('/').pop() ?? testId,
            timestamp: Date.now(),
            success,
            exitCode: code ?? -1,
            summary,
            logs: allLogs.slice(-200),
          };
          let history: RunRecord[] = [];
          if (fs.existsSync(historyPath)) {
            history = JSON.parse(fs.readFileSync(historyPath, 'utf-8'));
          }
          history.unshift(record);
          if (history.length > 100) history = history.slice(0, 100);
          fs.writeFileSync(historyPath, JSON.stringify(history, null, 2));
        } catch {}

        send({
          type: 'done',
          success,
          exitCode: code,
          summary,
          reportUrl: '/playwright-report/index.html',
          timestamp: Date.now(),
        });

        controller.close();
      });

      proc.on('error', (err) => {
        send({ type: 'error', message: `프로세스 오류: ${err.message}` });
        controller.close();
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
