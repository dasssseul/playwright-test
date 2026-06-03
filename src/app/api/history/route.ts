import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs';

export async function GET(req: NextRequest) {
  const testId = req.nextUrl.searchParams.get('testId');
  const historyPath = path.join(process.cwd(), 'test-results', 'history.json');

  if (!fs.existsSync(historyPath)) {
    return NextResponse.json({ runs: [] });
  }

  let history = JSON.parse(fs.readFileSync(historyPath, 'utf-8'));
  if (testId) {
    history = history.filter((r: { testId: string }) => r.testId === testId);
  }

  return NextResponse.json({ runs: history });
}
