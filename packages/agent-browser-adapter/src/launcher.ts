import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { err, fromAsyncThrowable, ok } from 'neverthrow';
import type { AgentBrowserError } from './types';
type BinaryError = Extract<AgentBrowserError, { type: 'not_installed' }>;

/** agent-browser 0.45.1 のランチャーが使う内部 API。更新時は実行ファイルの解決方法を確認する。 */
type NativeResolver = {
  nativeTarget: () => object | null;
  findNativeBinary: (root: string, target: object) => string | null;
};

/**
 * フローの作業ディレクトリや PATH に依存せず、enbu の依存先から一度だけ解決する。
 * Linux の libc 判定で変更される診断レポート設定は、同じプロセスの VS Code 拡張に影響させない。
 */
const resolveBinary = fromAsyncThrowable(
  async () => {
    const script = createRequire(import.meta.url).resolve('agent-browser/scripts/native.js');
    const resolver: NativeResolver = await import(pathToFileURL(script).href);
    const report: typeof process.report & { excludeNetwork?: boolean } = process.report;
    const previous = report.excludeNetwork;
    try {
      const target = resolver.nativeTarget();
      return target && resolver.findNativeBinary(dirname(dirname(script)), target);
    } finally {
      if (previous === undefined) delete report.excludeNetwork;
      else report.excludeNetwork = previous;
    }
  },
  (error): BinaryError => ({
    type: 'not_installed',
    message: `Failed to resolve agent-browser: ${String(error)}`,
  }),
);

/** ネイティブ版が欠けている場合、別バージョンの CLI を起動せずに失敗を呼び出し元へ伝える。 */
export const agentBrowserBinary = resolveBinary().andThen((binary) =>
  binary
    ? ok(binary)
    : err<never, BinaryError>({
        type: 'not_installed',
        message: `Native agent-browser binary not found for ${process.platform}/${process.arch}. Reinstall with optional dependencies enabled.`,
      }),
);
