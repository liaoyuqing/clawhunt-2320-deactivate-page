/**
 * 状态视图映射（AC5）：把 GET 返回的注销单状态映射成可直接渲染的视图，
 * submitted / processing / rejected 三种状态各有独立文案与配色。
 */

import type { DeactivateRecord, DeactivateStatus } from './types';

export const COOLING_OFF_DAYS = 15;

export interface StatusView {
  status: DeactivateStatus;
  /** 页面主状态：form 走三步流程，status 走状态视图 */
  mode: 'form' | 'status';
  tone: 'waiting' | 'processing' | 'rejected';
  badge: string;
  title: string;
  description: string;
  /** 「将于 X 月 X 日完成」 */
  deadlineText: string;
  /** 剩余天数，服务端已结束或 rejected 时为 0 */
  remainingDays: number;
  /** 申请单号 */
  applicationId: string;
  /** 可撤回：冷静期内且未进入审核拒绝 */
  canWithdraw: boolean;
  /** rejected 时的原因 */
  rejectReason: string;
  /** 复查按钮（rejected 时提供） */
  canReapply: boolean;
}

const BADGE: Record<'submitted' | 'processing' | 'rejected', string> = {
  submitted: '冷静期中',
  processing: '处理中',
  rejected: '未通过',
};

const TITLE: Record<'submitted' | 'processing' | 'rejected', string> = {
  submitted: '注销申请已提交',
  processing: '注销申请处理中',
  rejected: '注销申请未通过',
};

const DESC: Record<'submitted' | 'processing' | 'rejected', string> = {
  submitted: '冷静期内可随时撤回申请，期满后账号与资料将被清除且不可恢复。',
  processing: '冷静期已结束，账号资料正在清除，期间将无法登录。',
  rejected: '本次注销未通过审核，账号仍可正常使用。如有疑问可联系管家团队。',
};

/** 把 ISO 时间格式化成「M 月 D 日」；非法输入返回空串，页面回退到「待确认」 */
export function formatMonthDay(iso: string | undefined): string {
  if (!iso) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return '';
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return '';
  return month + ' 月 ' + day + ' 日';
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** 剩余天数：向上取整，已过期或时间非法返回 0 */
export function remainingDays(expectedAt: string | undefined, now: string): number {
  if (!expectedAt) return 0;
  const end = Date.parse(expectedAt);
  const current = Date.parse(now);
  if (!Number.isFinite(end) || !Number.isFinite(current)) return 0;
  const diff = end - current;
  if (diff <= 0) return 0;
  return Math.ceil(diff / DAY_MS);
}

export interface StatusViewInput {
  record: DeactivateRecord;
  /** 当前时间，注入便于单测 */
  now: string;
}

/** AC5 的主入口：none（或缺失）返回 form 模式，其余三种状态返回对应视图 */
export function toStatusView(input: StatusViewInput): StatusView {
  const { record, now } = input;
  const status = record.status;
  if (status === 'none' || !status) {
    return {
      status: 'none',
      mode: 'form',
      tone: 'waiting',
      badge: '',
      title: '',
      description: '',
      deadlineText: '',
      remainingDays: 0,
      applicationId: '',
      canWithdraw: false,
      rejectReason: '',
      canReapply: false,
    };
  }

  const cooling = record.cooling_off_days ?? COOLING_OFF_DAYS;
  const day = formatMonthDay(record.expected_complete_at);
  const days = remainingDays(record.expected_complete_at, now);
  const deadlineText =
    status === 'rejected' ? '' : '将于 ' + (day || '待确认') + ' 完成' + (cooling > 0 ? '（冷静期 ' + cooling + ' 天）' : '');

  return {
    status,
    mode: 'status',
    tone: status === 'rejected' ? 'rejected' : status === 'processing' ? 'processing' : 'waiting',
    badge: BADGE[status],
    title: TITLE[status],
    description: DESC[status],
    deadlineText,
    remainingDays: days,
    applicationId: record.application_id || '',
    canWithdraw: status === 'submitted' && days > 0,
    rejectReason: status === 'rejected' ? record.reject_reason || '未填写原因' : '',
    canReapply: status === 'rejected',
  };
}

/** 撤回二次确认的文案，页面直接渲染 */
export const WITHDRAW_CONFIRM = {
  title: '撤回注销申请',
  content: '撤回后账号将恢复正常使用，本次冷静期计时作废。确认撤回吗？',
  confirmText: '确认撤回',
  cancelText: '继续注销',
};
