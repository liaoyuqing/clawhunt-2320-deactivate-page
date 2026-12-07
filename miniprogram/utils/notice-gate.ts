/**
 * 第一步「注销须知」的滚动门禁（AC1）。
 *
 * 判定只依赖三个滚动尺寸，不读 wx 全局对象，页面与单元测试调用同一函数：
 * 未滚动到须知正文底部时 canProceedNotice 恒为 false，按钮 disabled。
 */

export interface ScrollMetrics {
  /** 当前滚动位置 */
  scrollTop: number;
  /** 内容总高度（含不可见部分） */
  scrollHeight: number;
  /** 可视区高度 */
  viewportHeight: number;
}

/** 底部判定容差：rpx 与 px 换算、滚动回弹都会带来 1-3px 误差，超过 8px 才算没到底 */
export const BOTTOM_TOLERANCE_PX = 8;

/** 内容是否已滚到（含容差的）底部 */
export function reachedBottom(metrics: ScrollMetrics): boolean {
  const { scrollTop, scrollHeight, viewportHeight } = metrics;
  if (!Number.isFinite(scrollTop) || !Number.isFinite(scrollHeight) || !Number.isFinite(viewportHeight)) {
    return false;
  }
  if (!(scrollHeight > 0)) {
    // 尚未量出内容高度，不能假定已读完
    return false;
  }
  if (scrollHeight <= viewportHeight) {
    // 文案比屏幕短时一屏就能读完，视为已读到底
    return true;
  }
  return scrollTop + viewportHeight >= scrollHeight - BOTTOM_TOLERANCE_PX;
}

export interface NoticeGateState {
  /** 滚动事件是否已把正文滚到底 */
  reachedBottom: boolean;
}

export interface GateView {
  disabled: boolean;
  hint: string;
  /** 底部渐隐遮罩是否显示：未读到底时提示「还有内容」 */
  showScrollHint: boolean;
}

export const NOTICE_UNREAD_HINT = '请先滚动阅读完整的注销须知';
export const NOTICE_READY_HINT = '已阅读完整须知，可继续';

/** 由滚动状态推导「下一步」按钮的可点性（页面 data 与单测同源） */
export function noticeGateView(state: NoticeGateState): GateView {
  if (state.reachedBottom) {
    return { disabled: false, hint: NOTICE_READY_HINT, showScrollHint: false };
  }
  return { disabled: true, hint: NOTICE_UNREAD_HINT, showScrollHint: true };
}

/** AC1 的唯一判定入口：未滚到底一律不允许进入第二步 */
export function canProceedNotice(state: NoticeGateState): boolean {
  return state.reachedBottom === true && !noticeGateView(state).disabled;
}
