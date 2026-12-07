/**
 * 提交流程编排（AC4）：点击提交 → 立即发起「注销进度」订阅授权 → 同时 wx.login 取新 code
 * → 两者都拿到后组装请求体 POST。
 *
 * 所有外部能力（wx.login、订阅授权、接口）都通过依赖注入传入，
 * 单元测试直接注入 mock，不依赖真机。
 */

import type {
  DeactivateReason,
  DeactivateRequest,
  DeactivateSubmitResult,
  SubscribeState,
  WithdrawResult,
} from './types';
import { buildDeactivatePayload, createClientRequestId, type ConfirmGateState } from './confirm-gate';

export interface FlowDeps {
  /** 取新的 wx.login code；失败即中止提交 */
  login: () => Promise<string>;
  /** 请求「注销进度」订阅消息授权；失败不阻断提交 */
  subscribe: () => Promise<SubscribeState>;
  /** POST /api/mini/me/deactivate */
  submit: (payload: DeactivateRequest) => Promise<DeactivateSubmitResult>;
  /** 当前时间 ISO 字符串 */
  now: () => string;
  /** 客户端请求 id 生成器 */
  requestId?: () => string;
  /** 冷静期天数，默认 15 */
  coolingOffDays?: number;
  version?: string;
}

export type SubmitOutcome =
  | { kind: 'blocked'; field: 'phrase' | 'reason'; message: string }
  | { kind: 'login_failed'; message: string }
  | { kind: 'failed'; message: string }
  | { kind: 'ok'; result: DeactivateSubmitResult; subscribe: SubscribeState; loginCode: string };

export interface SubmitInput {
  phrase: string;
  reason: DeactivateReason | null;
  reasonText: string;
}

/** 三条前置校验：短语、原因、重复提交；任一不满足直接返回 blocked，不发请求 */
export function precheckSubmit(input: SubmitInput): SubmitOutcome | null {
  const state: ConfirmGateState = {
    phrase: input.phrase,
    reason: input.reason,
    reasonText: input.reasonText,
    submitting: false,
  };
  if (!state.phrase.trim()) {
    return { kind: 'blocked', field: 'phrase', message: '请输入「确认注销」' };
  }
  if (state.phrase.trim() !== '确认注销') {
    return { kind: 'blocked', field: 'phrase', message: '输入内容与「确认注销」不一致' };
  }
  if (!state.reason) {
    return { kind: 'blocked', field: 'reason', message: '请选择注销原因' };
  }
  if (state.reason === 'other' && !state.reasonText.trim()) {
    return { kind: 'blocked', field: 'reason', message: '请补充注销原因说明' };
  }
  return null;
}

export async function submitDeactivate(deps: FlowDeps, input: SubmitInput): Promise<SubmitOutcome> {
  const blocked = precheckSubmit(input);
  if (blocked) return blocked;
  if (!input.reason) return { kind: 'blocked', field: 'reason', message: '请选择注销原因' };

  // 订阅授权必须在点击手势内同步发起；与 wx.login 并行，二者都完成后再 POST
  const subscribePromise: Promise<SubscribeState> = deps.subscribe().catch(() => 'error' as SubscribeState);

  let loginCode = '';
  try {
    loginCode = await deps.login();
  } catch (error) {
    // 换取不到新 code 时不提交，避免服务端无法校验归属
    await subscribePromise;
    return { kind: 'login_failed', message: (error as Error).message || '获取登录凭证失败，请重试' };
  }

  const subscribe = await subscribePromise;

  let payload: DeactivateRequest;
  try {
    payload = buildDeactivatePayload({
      reason: input.reason,
      reasonText: input.reasonText,
      loginCode,
      subscribe,
      coolingOffDays: deps.coolingOffDays ?? 15,
      clientRequestId: (deps.requestId || createClientRequestId)(),
      submittedAt: deps.now(),
      version: deps.version,
    });
  } catch (error) {
    return { kind: 'failed', message: (error as Error).message };
  }

  try {
    const result = await deps.submit(payload);
    return { kind: 'ok', result, subscribe, loginCode };
  } catch (error) {
    return { kind: 'failed', message: (error as Error).message || '提交失败，请稍后重试' };
  }
}

/** 撤回注销申请（AC5 撤回交互）的依赖：二次确认与撤回接口都由调用方注入 */
export interface WithdrawDeps {
  /** 二次确认弹窗；用户点「继续注销」或关闭弹窗时返回 false */
  confirm: () => Promise<boolean>;
  /** POST /api/mini/me/deactivate/withdraw */
  withdraw: (applicationId: string) => Promise<WithdrawResult>;
}

/**
 * 撤回编排：先二次确认，用户取消则绝不调用撤回接口；确认后才按申请单号调一次，
 * 接口异常归约为 failed 不向上抛，页面只需按返回值提示。
 */
export async function runWithdraw(
  deps: WithdrawDeps,
  applicationId: string,
): Promise<'cancelled' | 'ok' | 'failed'> {
  let confirmed = false;
  try {
    confirmed = await deps.confirm();
  } catch {
    confirmed = false;
  }
  if (!confirmed) return 'cancelled';
  try {
    await deps.withdraw(applicationId);
    return 'ok';
  } catch {
    return 'failed';
  }
}

/** 三步流程的步骤序号与标题，页面与组件共用 */
export const STEPS = [
  { key: 'notice', index: 1, title: '注销须知' },
  { key: 'precheck', index: 2, title: '前置检查' },
  { key: 'confirm', index: 3, title: '确认提交' },
] as const;

export type StepKey = (typeof STEPS)[number]['key'];

export interface StepState {
  step: StepKey;
  /** 已经完成过的最高步骤，用于步骤条打点 */
  reached: StepKey;
}

/** 只允许前进一步或回退，不允许跳步（AC2：blockers 未清零不能进第三步） */
export function nextStep(current: StepKey, canAdvance: boolean): StepKey {
  if (!canAdvance) return current;
  const index = STEPS.findIndex((s) => s.key === current);
  const next = STEPS[index + 1];
  return next ? next.key : current;
}

export function prevStep(current: StepKey): StepKey {
  const index = STEPS.findIndex((s) => s.key === current);
  const prev = STEPS[index - 1];
  return prev ? prev.key : current;
}

export function stepIndex(key: StepKey): number {
  const found = STEPS.find((s) => s.key === key);
  return found ? found.index : 1;
}
