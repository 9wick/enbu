import { generateE2ESessionName } from '../../packages/core/src/orchestrator/run-flows';
import {
  asAnyTextSelector,
  asUrl,
  browserClose,
  browserOpen,
} from '@packages/agent-browser-adapter';
import { expect, it } from 'vitest';
import { handleAssertNotVisible } from '../../packages/core/src/executor/commands/assertions';
import { getE2EServerPort } from '../utils/e2e-test-helpers';

/**
 * 実ブラウザで非表示、表示、CLI 起動失敗を区別する。
 * ページの読み込みを計測から除外し、通常の待機上限まで待つ退行を検出する。
 */
it('テキストが1秒間現れなかった場合だけ非表示と判定する', async () => {
  const sessionName = generateE2ESessionName();
  const context = {
    sessionName,
    executeOptions: { sessionName, headed: false, timeoutMs: 30000, cwd: process.cwd() },
    env: {},
    autoWaitTimeoutMs: 30000,
    autoWaitIntervalMs: 100,
  };
  const check = (text: string) =>
    handleAssertNotVisible(
      { command: 'assertNotVisible', anyText: asAnyTextSelector(text)._unsafeUnwrap() },
      context,
    );

  try {
    const url = asUrl(`http://localhost:${getE2EServerPort()}/assertions.html`)._unsafeUnwrap();
    (await browserOpen(url, context.executeOptions))._unsafeUnwrap();

    // ページ安定待ちとプロセス起動のばらつきを許容しつつ、従来の約25秒を検出する。
    const absent = (await check('予約しました。'))._unsafeUnwrap();
    expect(absent.duration).toBeGreaterThanOrEqual(1000);
    expect(absent.duration).toBeLessThan(10000);

    expect((await check('これは表示されています'))._unsafeUnwrapErr()).toMatchObject({
      type: 'assertion_failed',
      actual: true,
    });

    // NUL はプロセス引数に渡せないため、テキスト確認だけが実行に失敗する。
    expect((await check('会議室\0A'))._unsafeUnwrapErr()).toMatchObject({
      type: 'command_failed',
    });
  } finally {
    (await browserClose(sessionName))._unsafeUnwrap();
  }
});
