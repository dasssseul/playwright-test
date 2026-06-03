'use client';

import { useEffect, useState, useRef } from 'react';

interface TestFile {
  id: string;
  name: string;
  path: string;
  folder: string;
  description: string;
}

interface LogEntry {
  type: 'start' | 'log' | 'error' | 'done';
  message?: string;
  success?: boolean;
  summary?: {
    total: number;
    passed: number;
    failed: number;
    duration: number;
  };
  reportUrl?: string;
  timestamp?: number;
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

interface Credentials {
  email: string;
  password: string;
  otp: string;
}

interface SessionInfo {
  exists: boolean;
  email: string;
  createdAt: number;
}

type RunStatus = 'idle' | 'running' | 'passed' | 'failed';

// auth 폴더 테스트는 로그인 플로우 자체를 검증 → 항상 자격증명 입력 필요
const isAuthTest = (test: TestFile | null) => test?.folder === 'auth';

export default function DashboardPage() {
  const [tests, setTests] = useState<TestFile[]>([]);
  const [selectedTest, setSelectedTest] = useState<TestFile | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [status, setStatus] = useState<RunStatus>('idle');
  const [openFolders, setOpenFolders] = useState<Set<string>>(new Set(['auth']));
  const [showCredModal, setShowCredModal] = useState(false);
  const [creds, setCreds] = useState<Credentials>({ email: '', password: '', otp: '' });
  const [history, setHistory] = useState<RunRecord[]>([]);
  const [expandedRunId, setExpandedRunId] = useState<string | null>(null);
  const [sessionInfo, setSessionInfo] = useState<SessionInfo | null>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const otpRef = useRef<HTMLInputElement>(null);

  const fetchSessionInfo = () => {
    fetch('/api/session')
      .then(r => r.json())
      .then(d => setSessionInfo(d.exists ? d : null));
  };

  useEffect(() => {
    fetch('/api/tests')
      .then(r => r.json())
      .then(d => setTests(d.tests ?? []));
    fetchSessionInfo();
  }, []);

  const fetchHistory = (testId: string) => {
    fetch(`/api/history?testId=${encodeURIComponent(testId)}`)
      .then(r => r.json())
      .then(d => setHistory(d.runs ?? []));
  };

  useEffect(() => {
    if (selectedTest) {
      fetchHistory(selectedTest.id);
      setExpandedRunId(null);
    } else {
      setHistory([]);
    }
  }, [selectedTest]);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [logs]);

  useEffect(() => {
    if (showCredModal) {
      setTimeout(() => otpRef.current?.focus(), 50);
    }
  }, [showCredModal]);

  const toggleFolder = (folder: string) => {
    setOpenFolders(prev => {
      const next = new Set(prev);
      next.has(folder) ? next.delete(folder) : next.add(folder);
      return next;
    });
  };

  // 테스트 목록을 폴더 경로 기준으로 중첩 트리로 변환
  interface TreeNode {
    name: string;
    fullPath: string;
    children: Record<string, TreeNode>;
    tests: TestFile[];
  }

  const buildTree = (files: TestFile[]): TreeNode => {
    const root: TreeNode = { name: '', fullPath: '', children: {}, tests: [] };
    for (const file of files) {
      const parts = file.folder.split('/');
      let node = root;
      let pathSoFar = '';
      for (const part of parts) {
        pathSoFar = pathSoFar ? `${pathSoFar}/${part}` : part;
        if (!node.children[part]) {
          node.children[part] = { name: part, fullPath: pathSoFar, children: {}, tests: [] };
        }
        node = node.children[part];
      }
      node.tests.push(file);
    }
    return root;
  };

  const tree = buildTree(tests);

  const renderTreeNode = (node: TreeNode, depth: number): React.ReactNode => {
    const isOpen = openFolders.has(node.fullPath);
    const folderPadding = depth * 12 + 16;
    const testPadding = depth * 12 + 32;
    const hasChildren = Object.keys(node.children).length > 0;
    const hasTests = node.tests.length > 0;

    return (
      <div key={node.fullPath}>
        <button
          onClick={() => toggleFolder(node.fullPath)}
          style={{
            width: '100%',
            display: 'flex', alignItems: 'center', gap: '6px',
            padding: `8px 16px 8px ${folderPadding}px`,
            background: 'none', border: 'none',
            color: '#94a3b8', cursor: 'pointer',
            fontSize: '12px', letterSpacing: '0.05em', textAlign: 'left',
          }}
        >
          <span style={{ fontSize: '10px' }}>{isOpen ? '▼' : '▶'}</span>
          <span>{depth === 0 ? '📁' : '📂'}</span>
          <span>{node.name}</span>
        </button>

        {isOpen && (
          <>
            {Object.values(node.children).map(child => renderTreeNode(child, depth + 1))}

            {hasTests && node.tests.map(t => (
              <button
                key={t.id}
                onClick={() => { setSelectedTest(t); setLogs([]); setStatus('idle'); }}
                style={{
                  width: '100%',
                  display: 'flex', alignItems: 'center', gap: '8px',
                  padding: `8px 16px 8px ${testPadding}px`,
                  background: selectedTest?.id === t.id ? '#1a1f2e' : 'none',
                  border: 'none',
                  borderLeft: selectedTest?.id === t.id ? '2px solid #6366f1' : '2px solid transparent',
                  color: selectedTest?.id === t.id ? '#a5b4fc' : '#64748b',
                  cursor: 'pointer', fontSize: '12px', textAlign: 'left',
                  transition: 'all 0.15s',
                }}
              >
                <span>🧪</span>
                <span>{t.name}</span>
              </button>
            ))}
          </>
        )}
      </div>
    );
  };

  const runTest = async (credentials: Credentials, reuseSession: boolean) => {
    setLogs([]);
    setStatus('running');

    try {
      const res = await fetch('/api/run-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          testId: selectedTest!.id,
          reuseSession,
          ...(!reuseSession ? {
            email: credentials.email,
            password: credentials.password,
            otp: credentials.otp,
          } : {}),
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        setLogs([{ type: 'error', message: err.error }]);
        setStatus('failed');
        return;
      }

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const text = decoder.decode(value);
        const lines = text.split('\n').filter(l => l.startsWith('data: '));

        for (const line of lines) {
          const entry: LogEntry = JSON.parse(line.replace('data: ', ''));
          setLogs(prev => [...prev, entry]);

          if (entry.type === 'done') {
            setStatus(entry.success ? 'passed' : 'failed');
            if (selectedTest) fetchHistory(selectedTest.id);
            fetchSessionInfo(); // 로그인 후 세션 정보 갱신
          }
        }
      }
    } catch (e) {
      setLogs(prev => [...prev, { type: 'error', message: `연결 오류: ${e}` }]);
      setStatus('failed');
    }
  };

  // 실행 버튼 클릭: 세션 유무에 따라 바로 실행 또는 모달 표시
  const handleRunClick = () => {
    if (!selectedTest || status === 'running') return;

    if (!isAuthTest(selectedTest) && sessionInfo) {
      // 세션 있는 솔루션 테스트 → 바로 실행 (모달 없음)
      runTest({ email: '', password: '', otp: '' }, true);
    } else {
      // auth 테스트이거나 세션 없음 → 자격증명 입력 필요
      setCreds(prev => ({ ...prev, otp: '' }));
      setShowCredModal(true);
    }
  };

  // 계정 변경 클릭: 항상 모달 표시 (기존 세션 덮어씀)
  const handleChangeAccount = () => {
    if (status === 'running') return;
    setCreds(prev => ({ ...prev, otp: '' }));
    setShowCredModal(true);
  };

  // 모달 제출: 새 자격증명으로 로그인 (reuseSession=false → 세션 파일 삭제 후 재로그인)
  const handleCredSubmit = () => {
    if (!creds.email || !creds.password) return;
    setShowCredModal(false);
    runTest(creds, false);
  };

  const statusColor = {
    idle: '#6b7280',
    running: '#f59e0b',
    passed: '#10b981',
    failed: '#ef4444',
  };

  const statusLabel = {
    idle: '대기 중',
    running: '실행 중...',
    passed: '✅ 통과',
    failed: '❌ 실패',
  };

  const lastDone = logs.findLast(l => l.type === 'done');

  // 세션 재사용으로 바로 실행 가능한 상태인지
  const canReuseSession = !isAuthTest(selectedTest) && !!sessionInfo;

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: '280px 1fr',
      height: '100vh',
      fontFamily: "'Geist Mono', 'JetBrains Mono', monospace",
      background: '#0d0d0d',
      color: '#e2e8f0',
    }}>

      {/* ── 자격증명 모달 ── */}
      {showCredModal && (
        <div
          onClick={() => setShowCredModal(false)}
          style={{
            position: 'fixed', inset: 0,
            background: 'rgba(0,0,0,0.7)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 100,
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              background: '#111827',
              border: '1px solid #1e2433',
              borderRadius: '10px',
              padding: '28px 32px',
              width: '360px',
              display: 'flex',
              flexDirection: 'column',
              gap: '18px',
            }}
          >
            <div style={{ fontSize: '14px', fontWeight: 600, color: '#e2e8f0' }}>
              {canReuseSession ? '계정 변경' : '테스트 계정 입력'}
            </div>

            {/* 이메일 */}
            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span style={{ fontSize: '11px', color: '#64748b', letterSpacing: '0.05em' }}>이메일</span>
              <input
                type="email"
                value={creds.email}
                onChange={e => setCreds(p => ({ ...p, email: e.target.value }))}
                placeholder="test@company.com"
                style={inputStyle}
              />
            </label>

            {/* 비밀번호 */}
            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span style={{ fontSize: '11px', color: '#64748b', letterSpacing: '0.05em' }}>비밀번호</span>
              <input
                type="password"
                value={creds.password}
                onChange={e => setCreds(p => ({ ...p, password: e.target.value }))}
                placeholder="비밀번호 입력"
                style={inputStyle}
              />
            </label>

            {/* OTP */}
            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span style={{ fontSize: '11px', color: '#64748b', letterSpacing: '0.05em' }}>
                OTP 코드
                <span style={{ color: '#4a5568', marginLeft: '8px' }}>Google Authenticator</span>
              </span>
              <input
                ref={otpRef}
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={creds.otp}
                onChange={e => setCreds(p => ({ ...p, otp: e.target.value.replace(/\D/g, '') }))}
                onKeyDown={e => e.key === 'Enter' && handleCredSubmit()}
                placeholder="6자리 숫자"
                style={{ ...inputStyle, letterSpacing: '0.3em', fontSize: '18px' }}
              />
              <span style={{ fontSize: '10px', color: '#4a5568' }}>
                ⏱ OTP는 30초마다 갱신됩니다. 앱에서 확인 후 즉시 입력하세요.
              </span>
            </label>

            {/* 버튼 */}
            <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
              <button
                onClick={() => setShowCredModal(false)}
                style={{
                  flex: 1, padding: '9px',
                  borderRadius: '6px', border: '1px solid #1e2433',
                  background: 'none', color: '#64748b',
                  cursor: 'pointer', fontSize: '13px',
                }}
              >
                취소
              </button>
              <button
                onClick={handleCredSubmit}
                disabled={!creds.email || !creds.password}
                style={{
                  flex: 2, padding: '9px',
                  borderRadius: '6px', border: 'none',
                  background: (!creds.email || !creds.password) ? '#1e2433' : '#6366f1',
                  color: (!creds.email || !creds.password) ? '#4a5568' : '#fff',
                  cursor: (!creds.email || !creds.password) ? 'not-allowed' : 'pointer',
                  fontSize: '13px', fontWeight: 500,
                }}
              >
                테스트 실행
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── 사이드바: 테스트 파일 트리 ── */}
      <aside style={{
        borderRight: '1px solid #1e2433',
        overflowY: 'auto',
        padding: '0',
        background: '#0a0a0f',
        display: 'flex',
        flexDirection: 'column',
      }}>
        <div style={{
          padding: '20px 16px 12px',
          borderBottom: '1px solid #1e2433',
          fontSize: '11px',
          letterSpacing: '0.1em',
          color: '#4a5568',
          textTransform: 'uppercase',
        }}>
          E2E 테스트
        </div>

        {/* 세션 상태 표시 */}
        <div style={{
          padding: '10px 16px',
          borderBottom: '1px solid #1e2433',
          display: 'flex', alignItems: 'center', gap: '8px',
        }}>
          {sessionInfo ? (
            <>
              <span style={{ fontSize: '9px', color: '#10b981' }}>●</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '11px', color: '#94a3b8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {sessionInfo.email || '세션 활성'}
                </div>
                <div style={{ fontSize: '10px', color: '#374151' }}>
                  세션 저장됨 · 재로그인 없이 실행 가능
                </div>
              </div>
            </>
          ) : (
            <>
              <span style={{ fontSize: '9px', color: '#4a5568' }}>●</span>
              <div style={{ fontSize: '11px', color: '#4a5568' }}>
                세션 없음 · 실행 시 로그인 필요
              </div>
            </>
          )}
        </div>

        <div style={{ flex: 1, overflowY: 'auto' }}>
          {Object.values(tree.children).map(node => renderTreeNode(node, 0))}
        </div>
      </aside>

      {/* ── 메인: 실행 + 로그 ── */}
      <main style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

        {/* 헤더 */}
        <div style={{
          padding: '16px 24px',
          borderBottom: '1px solid #1e2433',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          background: '#0a0a0f',
        }}>
          <div>
            {selectedTest ? (
              <>
                <div style={{ fontSize: '14px', color: '#e2e8f0', fontWeight: 500 }}>
                  {selectedTest.folder} / {selectedTest.name}
                </div>
                {selectedTest.description && (
                  <div style={{ fontSize: '11px', color: '#4a5568', marginTop: '2px' }}>
                    {selectedTest.description}
                  </div>
                )}
              </>
            ) : (
              <div style={{ fontSize: '13px', color: '#4a5568' }}>
                좌측에서 테스트를 선택하세요
              </div>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {/* 상태 뱃지 */}
            <div style={{
              padding: '4px 12px', borderRadius: '20px', fontSize: '12px',
              background: `${statusColor[status]}18`,
              color: statusColor[status],
              border: `1px solid ${statusColor[status]}40`,
            }}>
              {statusLabel[status]}
            </div>

            {/* 계정 변경 버튼 (세션 있는 솔루션 테스트일 때만 표시) */}
            {canReuseSession && status !== 'running' && (
              <button
                onClick={handleChangeAccount}
                style={{
                  padding: '8px 14px', borderRadius: '6px',
                  border: '1px solid #1e2433',
                  background: 'none', color: '#64748b',
                  cursor: 'pointer', fontSize: '12px',
                  transition: 'all 0.15s',
                }}
              >
                계정 변경
              </button>
            )}

            {/* 실행 버튼 */}
            <button
              onClick={handleRunClick}
              disabled={!selectedTest || status === 'running'}
              style={{
                padding: '8px 20px', borderRadius: '6px', border: 'none',
                background: status === 'running' ? '#1e2433' : '#6366f1',
                color: status === 'running' ? '#4a5568' : '#fff',
                cursor: !selectedTest || status === 'running' ? 'not-allowed' : 'pointer',
                fontSize: '13px', fontWeight: 500, letterSpacing: '0.02em',
                transition: 'all 0.15s',
              }}
            >
              {status === 'running' ? '⏳ 실행 중' : '▶ 실행'}
            </button>
          </div>
        </div>

        {/* 결과 요약 */}
        {lastDone?.summary && (
          <div style={{
            display: 'flex', gap: '1px',
            background: '#1e2433', borderBottom: '1px solid #1e2433',
          }}>
            {[
              { label: '전체', value: lastDone.summary.total, color: '#94a3b8' },
              { label: '통과', value: lastDone.summary.passed, color: '#10b981' },
              { label: '실패', value: lastDone.summary.failed, color: '#ef4444' },
              { label: '소요시간', value: `${(lastDone.summary.duration / 1000).toFixed(1)}s`, color: '#f59e0b' },
            ].map(stat => (
              <div key={stat.label} style={{
                flex: 1, padding: '10px 16px',
                background: '#0a0a0f', textAlign: 'center',
              }}>
                <div style={{ fontSize: '18px', fontWeight: 600, color: stat.color }}>
                  {stat.value}
                </div>
                <div style={{ fontSize: '11px', color: '#4a5568', marginTop: '2px' }}>
                  {stat.label}
                </div>
              </div>
            ))}
            {lastDone.reportUrl && (
              <div style={{ padding: '10px 16px', background: '#0a0a0f', display: 'flex', alignItems: 'center' }}>
                <a
                  href={lastDone.reportUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    fontSize: '12px', color: '#6366f1', textDecoration: 'none',
                    padding: '4px 10px', border: '1px solid #6366f140', borderRadius: '4px',
                  }}
                >
                  리포트 보기 →
                </a>
              </div>
            )}
          </div>
        )}

        {/* 로그 출력 */}
        <div
          ref={logRef}
          style={{
            flex: 1, overflowY: 'auto', padding: '16px 24px',
            fontSize: '12px', lineHeight: '1.7',
            fontFamily: "'Geist Mono', 'JetBrains Mono', 'Fira Code', monospace",
          }}
        >
          {logs.length === 0 && !selectedTest && (
            <div style={{ color: '#2d3748', textAlign: 'center', marginTop: '80px' }}>
              <div style={{ fontSize: '32px', marginBottom: '12px' }}>🧪</div>
              <div>좌측에서 테스트 파일을 선택하고</div>
              <div>실행 버튼을 누르세요</div>
            </div>
          )}

          {logs.length === 0 && selectedTest && status === 'idle' && (
            <div>
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                marginBottom: '16px', paddingBottom: '10px',
                borderBottom: '1px solid #1e2433',
              }}>
                <span style={{ fontSize: '12px', color: '#64748b', letterSpacing: '0.08em' }}>
                  이전 실행 이력
                </span>
                <span style={{ fontSize: '11px', color: '#374151' }}>
                  {history.length}건
                </span>
              </div>

              {history.length === 0 ? (
                <div style={{ color: '#2d3748', textAlign: 'center', marginTop: '60px' }}>
                  <div style={{ fontSize: '28px', marginBottom: '10px' }}>📋</div>
                  <div style={{ fontSize: '12px' }}>아직 실행 기록이 없습니다</div>
                  <div style={{ fontSize: '11px', color: '#4a5568', marginTop: '6px' }}>
                    {canReuseSession
                      ? '▶ 실행 버튼을 눌러 저장된 세션으로 바로 시작하세요'
                      : '실행 버튼을 눌러 첫 번째 테스트를 시작하세요'}
                  </div>
                </div>
              ) : (
                history.map(run => (
                  <div key={run.id} style={{ marginBottom: '1px' }}>
                    <button
                      onClick={() => setExpandedRunId(prev => prev === run.id ? null : run.id)}
                      style={{
                        width: '100%', display: 'flex', alignItems: 'center', gap: '12px',
                        padding: '10px 12px', background: expandedRunId === run.id ? '#111827' : 'transparent',
                        border: '1px solid', borderColor: expandedRunId === run.id ? '#1e2433' : 'transparent',
                        borderRadius: '6px', cursor: 'pointer', textAlign: 'left',
                        transition: 'all 0.1s',
                      }}
                    >
                      <span style={{ fontSize: '14px', flexShrink: 0 }}>
                        {run.success ? '✅' : '❌'}
                      </span>
                      <span style={{ fontSize: '11px', color: '#64748b', flexShrink: 0, minWidth: '120px' }}>
                        {new Date(run.timestamp).toLocaleString('ko-KR', {
                          month: '2-digit', day: '2-digit',
                          hour: '2-digit', minute: '2-digit',
                        })}
                      </span>
                      {run.summary && (
                        <span style={{ fontSize: '11px', color: '#4a5568', flexShrink: 0 }}>
                          {run.summary.passed}/{run.summary.total} 통과
                          &nbsp;·&nbsp;
                          {(run.summary.duration / 1000).toFixed(1)}s
                        </span>
                      )}
                      <span style={{
                        marginLeft: 'auto', fontSize: '10px',
                        color: expandedRunId === run.id ? '#6366f1' : '#374151',
                        flexShrink: 0,
                      }}>
                        {expandedRunId === run.id ? '접기 ▲' : '로그 보기 ▼'}
                      </span>
                    </button>

                    {expandedRunId === run.id && (
                      <div style={{
                        margin: '2px 0 6px 0',
                        padding: '12px 16px',
                        background: '#070b12',
                        border: '1px solid #1e2433',
                        borderRadius: '6px',
                        maxHeight: '260px',
                        overflowY: 'auto',
                        fontSize: '11px',
                        lineHeight: '1.7',
                      }}>
                        {run.logs.filter(l => l.type !== 'done').map((log, i) => (
                          <div key={i} style={{
                            color: log.type === 'error' ? '#fc8181' :
                                   log.type === 'start' ? '#76e4f7' : '#64748b',
                          }}>
                            {log.message}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {logs.map((log, i) => {
            const color =
              log.type === 'error' ? '#fc8181' :
              log.type === 'done' ? (log.success ? '#68d391' : '#fc8181') :
              log.type === 'start' ? '#76e4f7' :
              '#94a3b8';

            if (log.type === 'done') return null;

            return (
              <div key={i} style={{ color, marginBottom: '1px' }}>
                {log.type === 'start' && <span style={{ color: '#4a5568' }}>{'>'} </span>}
                {log.message}
              </div>
            );
          })}

          {status === 'running' && (
            <div style={{ color: '#f59e0b', marginTop: '8px' }}>
              <span>●</span> 테스트 실행 중...
            </div>
          )}

          {(status === 'passed' || status === 'failed') && (
            <div style={{
              marginTop: '16px', padding: '8px 12px',
              borderRadius: '6px', fontSize: '11px',
              background: '#0a0a0f', border: '1px solid #1e2433',
              color: '#4a5568',
            }}>
              💾 이 결과가 이력에 저장되었습니다. 다른 테스트를 선택하고 돌아와도 확인할 수 있습니다.
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  background: '#0d0d0d',
  border: '1px solid #1e2433',
  borderRadius: '6px',
  color: '#e2e8f0',
  fontSize: '13px',
  padding: '8px 12px',
  outline: 'none',
  width: '100%',
  boxSizing: 'border-box',
};
