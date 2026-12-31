/**
 * アサーション系コマンドハンドラ
 *
 * assertVisible, assertNotVisible, assertEnabled, assertChecked などの
 * 検証系コマンドを処理する。
 */

import type { AgentBrowserError, CliSelector } from '@packages/agent-browser-adapter';
import {
  browserIsChecked,
  browserIsEnabled,
  browserIsVisible,
  browserTextAppearsWithin,
  browserWaitForNetworkIdle,
  browserWaitForSelector,
  browserWaitForText,
} from '@packages/agent-browser-adapter';
import { errAsync, okAsync, type ResultAsync } from 'neverthrow';
import type {
  ResolvedAssertCheckedCommand,
  ResolvedAssertEnabledCommand,
  ResolvedAssertNotVisibleCommand,
  ResolvedAssertVisibleCommand,
  ResolvedSelectorSpec,
} from '../../types';
import { UseDefault } from '../../types/utility-types';
import type {
  AssertionFailedError,
  CommandResult,
  ExecutionContext,
  ExecutorError,
} from '../result';
import {
  getSelectorForErrorMessage,
  getSelectorString,
  isTextSelector,
  resolveCliSelector,
} from './cli-selector-utils';

/**
 * 要素の出現を待機する
 *
 * CSSセレクタ/@ref形式の場合: browserWaitForSelector
 * テキストの場合: browserWaitForText
 *
 * @param spec - セレクタ指定
 * @param context - 実行コンテキスト
 * @returns 成功時はok(undefined)、失敗時はerr(AgentBrowserError)
 */
const waitForElement = (
  spec: ResolvedSelectorSpec,
  context: ExecutionContext,
): ResultAsync<undefined, AgentBrowserError> => {
  // テキストセレクタの場合: browserWaitForText
  if (isTextSelector(spec)) {
    const text = getSelectorString(spec);
    return browserWaitForText(text, context.executeOptions).map(() => undefined);
  }

  // CSSセレクタまたはRefセレクタの場合: browserWaitForSelector
  return resolveCliSelector(spec, context)
    .andThen((selector) => browserWaitForSelector(selector, context.executeOptions))
    .map(() => undefined);
};

/**
 * ページの安定状態（networkidle）を待機する
 *
 * @param context - 実行コンテキスト
 * @returns 成功時はok(undefined)、失敗時はerr(AgentBrowserError)
 */
const waitForPageStable = (context: ExecutionContext): ResultAsync<undefined, AgentBrowserError> =>
  browserWaitForNetworkIdle(context.executeOptions).map(() => undefined);

/**
 * 表示状態を確認するヘルパー関数
 */
const checkVisibility = (
  selectorStr: string,
  data: { visible: boolean },
  startTime: number,
): ResultAsync<CommandResult, AssertionFailedError> => {
  const duration = Date.now() - startTime;

  if (!data.visible) {
    const error: AssertionFailedError = {
      type: 'assertion_failed',
      message: `Element "${selectorStr}" is not visible`,
      command: 'assertVisible',
      selector: selectorStr,
      expected: true,
      actual: false,
    };
    return errAsync(error);
  }

  return okAsync({
    stdout: JSON.stringify(data),
    duration,
  });
};

/**
 * 可視性チェックのコンテキスト型
 */
type VisibilityContext = {
  readonly selector: CliSelector;
  readonly selectorStr: string;
  readonly startTime: number;
};

/**
 * セレクタを取得して表示状態を確認する
 */
const getAndCheckVisibility = (
  spec: ResolvedSelectorSpec,
  context: ExecutionContext,
  startTime: number,
): ResultAsync<CommandResult, ExecutorError> =>
  resolveCliSelector(spec, context)
    .map(
      (selector): VisibilityContext => ({
        selector,
        selectorStr: getSelectorForErrorMessage(spec, context),
        startTime,
      }),
    )
    .andThen((ctx) =>
      browserIsVisible(ctx.selector, context.executeOptions).map((data) => ({ ctx, data })),
    )
    .andThen(({ ctx, data }) => checkVisibility(ctx.selectorStr, data, ctx.startTime));

/**
 * TextSelectorのassertVisible処理
 *
 * TextSelectorの場合、browserWaitForTextの成功自体が表示確認となる。
 * browserIsVisibleはCLIセレクタを必要とするため使用できない。
 *
 * @param selectorStr - セレクタ文字列
 * @param context - 実行コンテキスト
 * @param startTime - 開始時刻
 * @returns コマンド実行結果
 */
const handleTextSelectorVisible = (
  selectorStr: string,
  context: ExecutionContext,
  startTime: number,
): ResultAsync<CommandResult, ExecutorError> =>
  browserWaitForText(selectorStr, context.executeOptions)
    .map(
      (): CommandResult => ({
        stdout: JSON.stringify({ visible: true }),
        duration: Date.now() - startTime,
      }),
    )
    .mapErr(
      (): ExecutorError => ({
        type: 'assertion_failed',
        message: `Text "${selectorStr}" is not visible`,
        command: 'assertVisible',
        selector: selectorStr,
        expected: true,
        actual: false,
      }),
    );

/**
 * assertVisible コマンドのハンドラ
 *
 * 指定されたセレクタの要素が表示されていることを確認する。
 *
 * 処理の流れ:
 * - TextSelector: browserWaitForTextで直接確認（成功=表示）
 *   （注: ResolvedSelectorSpecにはtextは含まれないが、後方互換のためチェック）
 * - CSSセレクタ/Ref/XPath:
 *   1. agent-browserのwaitコマンドで要素の出現を待機
 *   2. agent-browserのis visibleコマンドで表示状態を確認
 *
 * 要素が表示されていない場合は assertion_failed エラーを返す。
 *
 * @param command - assertVisible コマンドのパラメータ（解決済み）
 * @param context - 実行コンテキスト
 * @returns コマンド実行結果を含むResult型
 */
export const handleAssertVisible = (
  command: ResolvedAssertVisibleCommand,
  context: ExecutionContext,
): ResultAsync<CommandResult, ExecutorError> => {
  const startTime = Date.now();
  const selectorStr = getSelectorString(command);

  // TextSelectorの場合: browserWaitForTextで直接確認
  if (isTextSelector(command)) {
    return handleTextSelectorVisible(selectorStr, context, startTime);
  }

  // CSSセレクタの場合
  // 1. 要素の出現を待機
  const waitStep = waitForElement(command, context).mapErr(
    (): ExecutorError => ({
      type: 'timeout',
      command: 'wait',
      args: [selectorStr],
      timeoutMs: context.autoWaitTimeoutMs,
    }),
  );

  // 2. セレクタを解決して表示状態を確認
  return waitStep.andThen(() => getAndCheckVisibility(command, context, startTime));
};

/**
 * 非表示状態を確認するヘルパー関数
 */
const checkNotVisible = (
  selectorStr: string,
  data: { visible: boolean },
  startTime: number,
  subject: 'Element' | 'Text',
): ResultAsync<CommandResult, AssertionFailedError> => {
  const duration = Date.now() - startTime;

  if (data.visible) {
    const error: AssertionFailedError = {
      type: 'assertion_failed',
      message: `${subject} "${selectorStr}" is visible`,
      command: 'assertNotVisible',
      selector: selectorStr,
      expected: false,
      actual: true,
    };
    return errAsync(error);
  }

  return okAsync({
    stdout: JSON.stringify(data),
    duration,
  });
};

/**
 * セレクタを取得して非表示状態を確認する
 */
const getAndCheckNotVisible = (
  spec: ResolvedSelectorSpec,
  context: ExecutionContext,
  startTime: number,
): ResultAsync<CommandResult, ExecutorError> =>
  resolveCliSelector(spec, context)
    .map(
      (selector): VisibilityContext => ({
        selector,
        selectorStr: getSelectorForErrorMessage(spec, context),
        startTime,
      }),
    )
    .andThen((ctx) =>
      browserIsVisible(ctx.selector, context.executeOptions).map((data) => ({ ctx, data })),
    )
    .andThen(({ ctx, data }) => checkNotVisible(ctx.selectorStr, data, ctx.startTime, 'Element'));

/**
 * assertNotVisible コマンドのハンドラ
 *
 * 指定されたセレクタの要素が表示されていないことを確認する。
 *
 * 処理の流れ:
 * - TextSelector: networkidleを待機後、1秒間テキストが出現しなければ成功
 * - CSSセレクタ/Ref/XPath:
 *   1. agent-browserのwaitコマンドでページの安定状態（networkidle）を待機
 *   2. agent-browserのis visibleコマンドで表示状態を確認
 *
 * 要素が表示されている場合は assertion_failed エラーを返す。
 *
 * @param command - assertNotVisible コマンドのパラメータ（解決済み）
 * @param context - 実行コンテキスト
 * @returns コマンド実行結果を含むResult型
 */
export const handleAssertNotVisible = (
  command: ResolvedAssertNotVisibleCommand,
  context: ExecutionContext,
): ResultAsync<CommandResult, ExecutorError> => {
  const startTime = Date.now();
  if (isTextSelector(command)) {
    const text = getSelectorString(command);
    return waitForPageStable(context)
      .andThen(() => browserTextAppearsWithin(text, 1000, context.executeOptions))
      .andThen((visible) => checkNotVisible(text, { visible }, startTime, 'Text'));
  }

  // CSSセレクタまたはRefセレクタの場合
  // 1. ページの安定状態を待機
  return waitForPageStable(context)
    .mapErr(
      (): ExecutorError => ({
        type: 'timeout',
        command: 'wait',
        args: ['--load', 'networkidle'],
        timeoutMs: context.autoWaitTimeoutMs,
      }),
    )
    .andThen(() => getAndCheckNotVisible(command, context, startTime));
};

/**
 * assertEnabled コマンドのハンドラ
 *
 * 指定されたセレクタの要素が有効化されていることを確認する。
 * agent-browser の is enabled コマンドを実行し、その結果を検証する。
 * 要素が有効化されていない場合は assertion_failed エラーを返す。
 *
 * @param command - assertEnabled コマンドのパラメータ（解決済み）
 * @param context - 実行コンテキスト
 * @returns コマンド実行結果を含むResult型
 */
/**
 * enabled状態のチェック結果を処理する
 */
const checkEnabled = (
  selectorStr: string,
  data: { enabled: boolean },
  startTime: number,
): ResultAsync<CommandResult, AssertionFailedError> => {
  const duration = Date.now() - startTime;

  if (!data.enabled) {
    const error: AssertionFailedError = {
      type: 'assertion_failed',
      message: `Element "${selectorStr}" is not enabled`,
      command: 'assertEnabled',
      selector: selectorStr,
      expected: true,
      actual: false,
    };
    return errAsync(error);
  }

  return okAsync({
    stdout: JSON.stringify(data),
    duration,
  });
};

export const handleAssertEnabled = (
  command: ResolvedAssertEnabledCommand,
  context: ExecutionContext,
): ResultAsync<CommandResult, ExecutorError> => {
  const startTime = Date.now();
  const selectorStr = getSelectorForErrorMessage(command, context);

  return resolveCliSelector(command, context)
    .map(
      (selector): VisibilityContext => ({
        selector,
        selectorStr,
        startTime,
      }),
    )
    .andThen((ctx) =>
      browserIsEnabled(ctx.selector, context.executeOptions).map((data) => ({ ctx, data })),
    )
    .andThen(({ ctx, data }) => checkEnabled(ctx.selectorStr, data, ctx.startTime));
};

/**
 * assertChecked コマンドのハンドラ
 *
 * 指定されたセレクタのチェックボックスがチェックされているか、または指定された状態であることを確認する。
 * agent-browser の is checked コマンドを実行し、その結果を検証する。
 * 期待値と実際の状態が一致しない場合は assertion_failed エラーを返す。
 *
 * @param command - assertChecked コマンドのパラメータ（解決済み）
 * @param context - 実行コンテキスト
 * @returns コマンド実行結果を含むResult型
 */
/**
 * checked状態のチェック結果を処理する
 */
const checkChecked = (
  selectorStr: string,
  data: { checked: boolean },
  startTime: number,
  expectedChecked: boolean,
): ResultAsync<CommandResult, AssertionFailedError> => {
  const duration = Date.now() - startTime;
  const actualChecked = data.checked;

  if (actualChecked !== expectedChecked) {
    const error: AssertionFailedError = {
      type: 'assertion_failed',
      message: `Element "${selectorStr}" checked state is ${actualChecked}, expected ${expectedChecked}`,
      command: 'assertChecked',
      selector: selectorStr,
      expected: expectedChecked,
      actual: actualChecked,
    };
    return errAsync(error);
  }

  return okAsync({
    stdout: JSON.stringify(data),
    duration,
  });
};

/**
 * checkedチェック用のコンテキスト型
 */
type CheckedContext = VisibilityContext & {
  readonly expectedChecked: boolean;
};

export const handleAssertChecked = (
  command: ResolvedAssertCheckedCommand,
  context: ExecutionContext,
): ResultAsync<CommandResult, ExecutorError> => {
  const startTime = Date.now();
  const selectorStr = getSelectorForErrorMessage(command, context);
  const expectedChecked: boolean = command.checked === UseDefault ? true : command.checked;

  return resolveCliSelector(command, context)
    .map(
      (selector): CheckedContext => ({
        selector,
        selectorStr,
        startTime,
        expectedChecked,
      }),
    )
    .andThen((ctx) =>
      browserIsChecked(ctx.selector, context.executeOptions).map((data) => ({ ctx, data })),
    )
    .andThen(({ ctx, data }) =>
      checkChecked(ctx.selectorStr, data, ctx.startTime, ctx.expectedChecked),
    );
};
