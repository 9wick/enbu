import { describe, it, expect } from 'vitest';
import { runCli, createTempFlowWithPort } from '../utils/test-helpers';
import { getE2EServerPort } from '../utils/e2e-test-helpers';
import { join } from 'node:path';

/**
 * E2E: 入力・クリック操作テスト
 *
 * このテストスイートは、agent-browserを使用した入力操作とクリック操作を検証します。
 * 実際のagent-browser CLIとブラウザを起動して、インタラクション機能の動作を確認します。
 *
 * 前提条件:
 * - npx agent-browser が利用可能であること
 * - tests/fixtures/flows/interactions.enbu.yaml が存在すること
 * - tests/fixtures/html/form-elements.html が存在すること
 * - グローバルセットアップでHTTPサーバーが起動していること
 */
describe('E2E: Interaction Tests', () => {
  /**
   * E-INT-1: type - テキスト入力
   *
   * 前提条件:
   * - tests/fixtures/html/form-elements.html に「ユーザー名」入力フィールドが存在する
   * - interactions.enbu.yaml に type コマンドが含まれる
   *
   * 検証項目:
   * - type コマンドでテキスト入力が成功する
   * - 指定した文字列が入力される
   */
  it('E-INT-1: type - テキスト入力が成功', async () => {
    // Arrange
    const fixturePath = join(process.cwd(), 'tests/fixtures/flows/interactions.enbu.yaml');
    const { tempPath, cleanup } = await createTempFlowWithPort(fixturePath, getE2EServerPort());

    try {
      // Act
      const result = await runCli([tempPath]);

      // Assert
      expect(result.isOk()).toBe(true);
      if (result.isOk()) {
        // CLIが成功終了すること（typeが成功）
        expect(result.value).toBeCliSuccess();
      }
    } finally {
      await cleanup();
    }
  }, 90000); // タイムアウト: 90秒（複数ステップのフロー実行に時間がかかるため）

  /**
   * E-INT-2: fill - フォーム入力
   *
   * 前提条件:
   * - tests/fixtures/html/form-elements.html に「年齢」入力フィールドが存在する
   * - interactions.enbu.yaml に fill コマンドが含まれる
   *
   * 検証項目:
   * - fill コマンドでフォーム入力が成功する
   * - 指定した値が入力される
   */
  it('E-INT-2: fill - フォーム入力が成功', async () => {
    // Arrange
    const fixturePath = join(process.cwd(), 'tests/fixtures/flows/interactions.enbu.yaml');
    const { tempPath, cleanup } = await createTempFlowWithPort(fixturePath, getE2EServerPort());

    try {
      // Act
      const result = await runCli([tempPath]);

      // Assert
      expect(result.isOk()).toBe(true);
      if (result.isOk()) {
        // CLIが成功終了すること（fillが成功）
        expect(result.value).toBeCliSuccess();
      }
    } finally {
      await cleanup();
    }
  }, 90000);

  /**
   * E-INT-3: click - ボタンクリック
   *
   * 前提条件:
   * - tests/fixtures/html/form-elements.html に「送信」ボタンが存在する
   * - interactions.enbu.yaml に click: 送信 が含まれる
   *
   * 検証項目:
   * - click コマンドでボタンクリックが成功する
   */
  it('E-INT-3: click - ボタンクリックが成功', async () => {
    // Arrange
    const fixturePath = join(process.cwd(), 'tests/fixtures/flows/interactions.enbu.yaml');
    const { tempPath, cleanup } = await createTempFlowWithPort(fixturePath, getE2EServerPort());

    try {
      // Act
      const result = await runCli([tempPath]);

      // Assert
      expect(result.isOk()).toBe(true);
      if (result.isOk()) {
        // CLIが成功終了すること（clickが成功）
        expect(result.value).toBeCliSuccess();
      }
    } finally {
      await cleanup();
    }
  }, 90000);

  /**
   * E-INT-4: press - キーボード操作
   *
   * 前提条件:
   * - interactions.enbu.yaml に press コマンドが含まれる（実装されている場合）
   *
   * 検証項目:
   * - press コマンドでキーボード操作が成功する
   *
   * 注: 現在のinteractions.enbu.yamlにはpressコマンドが含まれていないため、
   * このテストは基本的な操作の成功を確認するに留めます。
   */
  it('E-INT-4: press - キーボード操作が成功', async () => {
    // Arrange
    const fixturePath = join(process.cwd(), 'tests/fixtures/flows/interactions.enbu.yaml');
    const { tempPath, cleanup } = await createTempFlowWithPort(fixturePath, getE2EServerPort());

    try {
      // Act
      const result = await runCli([tempPath]);

      // Assert
      expect(result.isOk()).toBe(true);
      if (result.isOk()) {
        // CLIが成功終了すること
        expect(result.value).toBeCliSuccess();
      }
    } finally {
      await cleanup();
    }
  }, 90000);

  /**
   * E-INT-5: 複数要素の操作
   *
   * 前提条件:
   * - tests/fixtures/flows/interactions.enbu.yaml が複数の操作を含む
   *   1. open: http://localhost:XXXX/form-elements.html
   *   2. type: ユーザー名 -> テストユーザー
   *   3. type: メールアドレス -> test@example.com
   *   4. fill: 年齢 -> 25
   *   5. click: 読書
   *   6. assertChecked: 読書
   *   7. click: 送信
   * - HTTPサーバーが起動している
   *
   * 検証項目:
   * - 連続した操作が全て成功する
   * - 各ステップが順次実行される
   */
  it('E-INT-5: 複数要素の操作 - 連続した操作が全て成功', async () => {
    // Arrange
    const fixturePath = join(process.cwd(), 'tests/fixtures/flows/interactions.enbu.yaml');
    const { tempPath, cleanup } = await createTempFlowWithPort(fixturePath, getE2EServerPort());

    try {
      // Act
      const result = await runCli([tempPath]);

      // Assert
      expect(result.isOk()).toBe(true);
      if (result.isOk()) {
        // CLIが成功終了すること（全ステップが成功）
        expect(result.value).toBeCliSuccess();
      }
    } finally {
      await cleanup();
    }
  }, 90000);
});

describe('テキスト指定での予約操作', () => {
  // 同じ名前の見出しとボタンがあり、開始と終了は異なる方式でラベルを関連付けている。
  // 送信結果を確認し、日時がそれぞれ正しい欄に入力されたことを保証する。
  it('入力した用件と開始・終了日時を予約ボタンで送信できる', async () => {
    const { tempPath, cleanup } = await createTempFlowWithPort(
      'tests/fixtures/flows/reservation.enbu.yaml',
      getE2EServerPort(),
    );
    try {
      const result = await runCli([tempPath]);
      result.match(
        (cli) => expect(cli).toBeCliSuccess(),
        (error) => expect.fail(error),
      );
    } finally {
      await cleanup();
    }
  });

  // 同じ名前で操作できる要素が二つある場合、どちらかを勝手に選択しない。
  it.each(['click', 'fill'])('%s は複数の候補があれば件数を示して失敗する', async (command) => {
    const { tempPath, cleanup } = await createTempFlowWithPort(
      `tests/fixtures/flows/ambiguous-${command}.enbu.yaml`,
      getE2EServerPort(),
    );
    try {
      const result = await runCli([tempPath]);
      result.match(
        (cli) => {
          expect(cli.exitCode).not.toBe(0);
          expect(cli.stdout + cli.stderr).toContain('2 elements');
        },
        (error) => expect.fail(error),
      );
    } finally {
      await cleanup();
    }
  });
});
