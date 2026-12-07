/**
 * 第二步「前置检查」的阻断判定与「去处理」跳转路径（AC2）。
 *
 * 三类 blocker 各自的落地页集中在这里，页面只消费 blockerAction 的结果，
 * 单元测试直接断言这里的路由常量与返回值。
 */

import type { BlockerAction, PrecheckBlocker, PrecheckResult } from './types';

/** 未结束报名 → 我的报名列表 */
export const SIGNUPS_ROUTE = '/pages/me/signups/signups';
/** 未关闭咨询 → 人工咨询列表 */
export const CONSULTS_ROUTE = '/pages/me/consults/consults';
/** 企业管理员移交 → 人工客服（管家团队）入口 */
export const SERVICE_ROUTE = '/pages/me/service/service';

export const STEWARD_NOTICE = '请联系管家团队在工作台移交管理员';

/** 规范化页面路径：保证以 / 开头，便于 wx.navigateTo 直接使用 */
export function normalizeRoute(path: string): string {
  if (!path) return '';
  return path.startsWith('/') ? path : '/' + path;
}

/** 页面路径去掉前导斜杠，用于与 app.json 的 pages 列表比对 */
export function toPagePath(route: string): string {
  return normalizeRoute(route).replace(/^\//, '');
}

export interface BlockerViewModel extends PrecheckBlocker {
  route: string;
  /** 企业管理员项在按钮上方额外显示移交说明 */
  notice: string;
}

class UnknownBlockerError extends Error {
  constructor(code: string) {
    super('未知的 blockers 类型：' + code);
    this.name = 'UnknownBlockerError';
  }
}

/** 单个 blocker 的落地方式；未知类型直接抛错，避免静默跳到错误页面 */
export function blockerAction(blocker: PrecheckBlocker): BlockerAction {
  switch (blocker.code) {
    case 'open_signups':
      return { type: 'navigate', url: normalizeRoute(SIGNUPS_ROUTE), label: blocker.action_text || '去处理' };
    case 'open_consults':
      return { type: 'navigate', url: normalizeRoute(CONSULTS_ROUTE), label: blocker.action_text || '去处理' };
    case 'org_admin':
      return { type: 'contact', channel: 'steward', url: normalizeRoute(SERVICE_ROUTE), label: blocker.action_text || '转人工' };
    default:
      throw new UnknownBlockerError(String((blocker as { code?: string }).code));
  }
}

/** 把接口结果映射成页面视图模型：文案里带上待处理数量 */
export function toBlockerViews(precheck: PrecheckResult): BlockerViewModel[] {
  return precheck.blockers.map((blocker) => {
    const action = blockerAction(blocker);
    const countPrefix = typeof blocker.count === 'number' && blocker.count > 0 ? blocker.count + ' 项待处理 · ' : '';
    return {
      ...blocker,
      title: countPrefix + blocker.title,
      action_text: action.label,
      route: action.url,
      notice: blocker.code === 'org_admin' ? STEWARD_NOTICE : '',
    };
  });
}

export interface PrecheckGateState {
  loading: boolean;
  /** 接口结果，未拿到时为 null */
  precheck: PrecheckResult | null;
  /** 最近一次 check 失败的错误文案 */
  error: string;
}

export interface PrecheckGateView {
  canNext: boolean;
  reason: string;
  blockerCount: number;
  warningCount: number;
}

/** AC2 的唯一判定入口：只有检查成功且 blockers 为空才允许进入第三步 */
export function precheckGateView(state: PrecheckGateState): PrecheckGateView {
  const blockerCount = state.precheck ? state.precheck.blockers.length : 0;
  const warningCount = state.precheck ? state.precheck.warnings.length : 0;
  if (state.loading) {
    return { canNext: false, reason: '正在检查注销条件…', blockerCount, warningCount };
  }
  if (state.error) {
    return { canNext: false, reason: '检查未完成：' + state.error, blockerCount, warningCount };
  }
  if (!state.precheck) {
    return { canNext: false, reason: '请先完成前置检查', blockerCount, warningCount };
  }
  if (blockerCount > 0) {
    return { canNext: false, reason: '还有 ' + blockerCount + ' 项需要处理', blockerCount, warningCount };
  }
  return { canNext: true, reason: warningCount > 0 ? '条件已满足，仍有 ' + warningCount + ' 条提醒' : '条件已满足', blockerCount, warningCount };
}

export function canEnterConfirm(state: PrecheckGateState): boolean {
  return precheckGateView(state).canNext;
}
