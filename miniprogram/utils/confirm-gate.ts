/**
 * 第三步「确认提交」的短语门禁与请求体组装（AC3 / AC4）。
 *
 * - canSubmitConfirm：输入内容必须恰好是「确认注销」才允许点提交；
 * - buildDeactivatePayload：把新取的 wx.login code、选中原因、订阅授权结果
 *   一起组装成 POST 请求体，页面与单测共用。
 */

import type { DeactivateReason, DeactivateRequest, SubscribeState } from './types';

/** 必须逐字输入的确认短语 */
export const CONFIRM_PHRASE = '确认注销';

export const REASON_OPTIONS: { value: DeactivateReason; label: string; hint?: string }[] = [
  { value: 'no_longer_use', label: '不再使用', hint: '已有其他替代方式' },
  { value: 'duplicate_account', label: '账号重复', hint: '同一手机号或微信存在多个账号' },
  { value: 'privacy_concern', label: '隐私顾虑', hint: '不希望继续保留个人资料' },
  { value: 'other', label: '其他', hint: '请在下方补充说明' },
];

export interface ConfirmGateState {
  /** 确认输入框内容 */
  phrase: string;
  /** 当前选中的注销原因 */
  reason: DeactivateReason | null;
  /** 选择「其他」时的补充说明 */
  reasonText: string;
  /** 正在提交 */
  submitting: boolean;
}

export interface ConfirmGateView {
  canSubmit: boolean;
  /** 短语是否已匹配 */
  phraseMatched: boolean;
  /** 原因是否已选择（含「其他」必填说明） */
  reasonReady: boolean;
  hint: string;
  phraseError: string;
  reasonError: string;
}

/** 只比较去掉首尾空白后的整串，不做包含匹配：多一个字都不能提交 */
export function phraseMatched(input: string): boolean {
  return typeof input === 'string' && input.trim() === CONFIRM_PHRASE;
}

export function reasonReady(state: Pick<ConfirmGateState, 'reason' | 'reasonText'>): boolean {
  if (!state.reason) return false;
  if (state.reason === 'other') return state.reasonText.trim().length > 0;
  return true;
}

export function confirmGateView(state: ConfirmGateState): ConfirmGateView {
  const matched = phraseMatched(state.phrase);
  const ready = reasonReady(state);
  let hint = '';
  if (!matched) {
    hint = '请输入「' + CONFIRM_PHRASE + '」后提交';
  } else if (!ready) {
    hint = state.reason === 'other' ? '请补充注销原因说明' : '请选择注销原因';
  } else if (state.submitting) {
    hint = '正在提交…';
  } else {
    hint = '将先获取新的登录凭证，再提交注销申请';
  }
  return {
    canSubmit: matched && ready && !state.submitting,
    phraseMatched: matched,
    reasonReady: ready,
    hint,
    phraseError: state.phrase.length > 0 && !matched ? '输入内容与「' + CONFIRM_PHRASE + '」不一致' : '',
    reasonError: ready ? '' : '请选择注销原因',
  };
}

export function canSubmitConfirm(state: ConfirmGateState): boolean {
  return confirmGateView(state).canSubmit;
}

export interface PayloadInput {
  reason: DeactivateReason;
  reasonText: string;
  /** 点击提交时 wx.login 现取的 code */
  loginCode: string;
  subscribe: SubscribeState;
  coolingOffDays: number;
  clientRequestId: string;
  /** 提交时间，注入便于单测固定 */
  submittedAt: string;
  version?: string;
}

/** AC4：请求体必须带新 code、选中原因与订阅授权结果 */
export function buildDeactivatePayload(input: PayloadInput): DeactivateRequest {
  const code = (input.loginCode || '').trim();
  if (!code) {
    throw new Error('缺少 wx.login 返回的 code，已中止提交');
  }
  return {
    client_request_id: input.clientRequestId,
    reason: input.reason,
    reason_text: input.reason === 'other' ? input.reasonText.trim() : '',
    confirm_phrase: CONFIRM_PHRASE,
    login_code: code,
    subscribe: input.subscribe,
    cooling_off_days: input.coolingOffDays,
    submitted_at: input.submittedAt,
    client: {
      channel: 'wechat-miniprogram',
      version: input.version || '1.0.0',
    },
  };
}

/** 客户端请求 id：时间戳 + 随机后缀，便于服务端幂等去重 */
export function createClientRequestId(seed?: number): string {
  const base = typeof seed === 'number' ? seed : Date.now();
  const suffix = Math.floor(Math.random() * 1e6).toString(36);
  return 'deact-' + base.toString(36) + '-' + suffix;
}
