import { createRequire } from 'node:module';

/**
 * enbu が依存する agent-browser の起動スクリプトを解決する。
 * フローの作業ディレクトリに別バージョンがあっても、実行と終了で同じ CLI を使う。
 */
export const agentBrowserLauncher = createRequire(import.meta.url).resolve(
  'agent-browser/bin/agent-browser.js',
);
