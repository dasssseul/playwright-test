/**
 * GET /api/tests
 * tests/specs 폴더를 스캔해서 테스트 파일 목록 반환
 */

import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export interface TestFile {
  id: string;
  name: string;
  path: string;       // 상대 경로
  folder: string;     // 폴더명 (auth, payment 등)
  description: string;
}

function scanTestFiles(dir: string, base: string = ''): TestFile[] {
  const results: TestFile[] = [];

  if (!fs.existsSync(dir)) return results;

  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const relativePath = path.join(base, entry.name);

    if (entry.isDirectory()) {
      results.push(...scanTestFiles(fullPath, relativePath));
    } else if (entry.name.endsWith('.spec.ts') && !entry.name.includes('setup')) {
      const folder = base || 'root';
      const name = entry.name.replace('.spec.ts', '');

      // 테스트 파일 첫 줄 주석을 description으로 사용
      let description = '';
      try {
        const content = fs.readFileSync(fullPath, 'utf-8');
        const match = content.match(/\/\*\*\s*\n\s*\*\s*(.+?)\s*[\n*]/);
        if (match) description = match[1].replace(/^[/*\s]+/, '');
      } catch {}

      results.push({
        id: relativePath.replace(/\\/g, '/').replace('.spec.ts', ''),
        name,
        path: relativePath.replace(/\\/g, '/'),
        folder,
        description,
      });
    }
  }

  return results;
}

export async function GET() {
  const specsDir = path.join(process.cwd(), 'tests', 'specs');
  const files = scanTestFiles(specsDir);

  return NextResponse.json({ tests: files });
}
