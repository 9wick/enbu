import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { browserClose } from '@packages/agent-browser-adapter';
import { expect, it } from 'vitest';
import { generateE2ESessionName } from '../../packages/core/src/orchestrator/run-flows';
import { getE2EServerPort } from '../utils/e2e-test-helpers';
import { runCli } from '../utils/test-helpers';

/**
 * 表示中の要素を非表示と期待して、ブラウザ起動後に同じフローを二度失敗させる。
 * 手動実行のプロファイルだけが残ることを、他の並列テストから隔離して確認する。
 */
it('自動テストの失敗後も手動デバッグ用のブラウザだけが残る', async () => {
  await mkdir('.tmp', { recursive: true });
  const tempDir = await mkdtemp(join('.tmp', 'profiles-'));
  const flow = join(tempDir, '表示確認.enbu.yaml');
  const manual = generateE2ESessionName();
  const profiles = async () =>
    (await readdir(tempDir)).filter((name) => name.startsWith('agent-browser-chrome-'));

  try {
    await writeFile(
      flow,
      `steps:
  - open: http://localhost:${getE2EServerPort()}/assertions.html
  - assertNotVisible: これは表示されています
`,
    );
    const debug = (
      await runCli(['--session', manual, flow], { manual: true, tempDir })
    )._unsafeUnwrap();
    expect(debug.stdout + debug.stderr).toContain('Step 2 failed');
    const retained = await profiles();
    expect(retained).toHaveLength(1);

    const automatic = (await runCli([flow], { tempDir }))._unsafeUnwrap();
    expect(automatic.exitCode).toBe(1);
    expect(automatic.stdout + automatic.stderr).toContain('Step 2 failed');
    expect(automatic.stdout + automatic.stderr).not.toContain('Failed to close session');
    await expect.poll(profiles).toEqual(retained);
  } finally {
    (await browserClose(manual))._unsafeUnwrap();
    await rm(tempDir, { recursive: true, force: true });
  }
});
