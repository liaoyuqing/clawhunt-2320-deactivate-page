import { describe, it, expect } from 'vitest';
import {
  BOTTOM_TOLERANCE_PX,
  NOTICE_UNREAD_HINT,
  NOTICE_READY_HINT,
  canProceedNotice,
  noticeGateView,
  reachedBottom,
} from '../miniprogram/utils/notice-gate';

/**
 * AC1：未滚动到须知底部时「下一步」不可点。
 * 页面传给 step-notice 的 disabled 就是 noticeGateView().disabled，
 * 门禁函数就是 canProceedNotice，因此这里覆盖即为 AC1 的单元测试。
 */
describe('AC1 注销须知滚动门禁', () => {
  it('AC1-a 未滚动（scrollTop=0）时下一步不可点', () => {
    const metrics = { scrollTop: 0, scrollHeight: 1600, viewportHeight: 500 };
    expect(reachedBottom(metrics)).toBe(false);
    expect(canProceedNotice({ reachedBottom: reachedBottom(metrics) })).toBe(false);
    const view = noticeGateView({ reachedBottom: false });
    expect(view.disabled).toBe(true);
    expect(view.hint).toBe(NOTICE_UNREAD_HINT);
    expect(view.showScrollHint).toBe(true);
  });

  it('AC1-b 滚动到一半仍在 8px 容差之外时不可点', () => {
    const metrics = { scrollTop: 600, scrollHeight: 1600, viewportHeight: 500 };
    expect(reachedBottom(metrics)).toBe(false);
    expect(canProceedNotice({ reachedBottom: false })).toBe(false);
  });

  it('AC1-c 滚到底部（含容差）后下一步可点，提示切换为已读', () => {
    const metrics = { scrollTop: 1100, scrollHeight: 1600, viewportHeight: 500 };
    expect(reachedBottom(metrics)).toBe(true);
    expect(canProceedNotice({ reachedBottom: true })).toBe(true);
    const view = noticeGateView({ reachedBottom: true });
    expect(view.disabled).toBe(false);
    expect(view.hint).toBe(NOTICE_READY_HINT);
    expect(view.showScrollHint).toBe(false);
  });

  it('AC1-d 差 1px 到容差边界时按容差放行，差得更多则拒绝', () => {
    const exact = { scrollTop: 1600 - 500 - BOTTOM_TOLERANCE_PX, scrollHeight: 1600, viewportHeight: 500 };
    expect(reachedBottom(exact)).toBe(true);
    const short = { scrollTop: 1600 - 500 - BOTTOM_TOLERANCE_PX - 1, scrollHeight: 1600, viewportHeight: 500 };
    expect(reachedBottom(short)).toBe(false);
  });

  it('AC1-e 内容短于一屏视为可读（scrollHeight 为 0 的未测量态不放行）', () => {
    expect(reachedBottom({ scrollTop: 0, scrollHeight: 400, viewportHeight: 500 })).toBe(true);
    expect(reachedBottom({ scrollTop: 0, scrollHeight: 0, viewportHeight: 500 })).toBe(false);
  });

  it('AC1-f 非法滚动尺寸一律不放行（保守失败）', () => {
    expect(reachedBottom({ scrollTop: NaN, scrollHeight: 1600, viewportHeight: 500 })).toBe(false);
    expect(reachedBottom({ scrollTop: 1200, scrollHeight: Infinity, viewportHeight: 500 })).toBe(false);
  });
});
