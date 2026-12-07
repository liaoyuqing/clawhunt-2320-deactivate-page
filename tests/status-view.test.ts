import { describe, it, expect } from 'vitest';
import { formatMonthDay, remainingDays, toStatusView, WITHDRAW_CONFIRM } from '../miniprogram/utils/status-view';
import { MOCK_RECORDS, MOCK_WITHDRAWN } from '../miniprogram/mock/deactivate-data';
import { STEPS, nextStep, prevStep, stepIndex } from '../miniprogram/utils/deactivate-flow';

const NOW = '2026-12-07T01:30:00.000Z';

/**
 * AC5 的文本侧断言：三种状态各自映射到不同视图文案，
 * 截图证据见 evidence/ac5-*.png 与 docs/checks/ac-states.log。
 */
describe('状态视图映射（AC5）', () => {
  it('submitted：显示「注销申请已提交，将于 X 月 X 日完成」、剩余天数与撤回按钮', () => {
    const view = toStatusView({ record: MOCK_RECORDS.submitted, now: NOW });
    expect(view.mode).toBe('status');
    expect(view.status).toBe('submitted');
    expect(view.badge).toBe('冷静期中');
    expect(view.title).toBe('注销申请已提交');
    expect(view.deadlineText).toBe('将于 12 月 22 日 完成（冷静期 15 天）');
    expect(view.remainingDays).toBe(15);
    expect(view.canWithdraw).toBe(true);
    expect(view.applicationId).toBe('DA-2026-0917');
  });

  it('processing：显示处理中，不再提供撤回按钮', () => {
    const view = toStatusView({ record: MOCK_RECORDS.processing, now: NOW });
    expect(view.status).toBe('processing');
    expect(view.badge).toBe('处理中');
    expect(view.title).toBe('注销申请处理中');
    expect(view.remainingDays).toBe(0);
    expect(view.canWithdraw).toBe(false);
  });

  it('rejected：显示不通过原因，并提供重新提交入口', () => {
    const view = toStatusView({ record: MOCK_RECORDS.rejected, now: NOW });
    expect(view.status).toBe('rejected');
    expect(view.badge).toBe('未通过');
    expect(view.tone).toBe('rejected');
    expect(view.rejectReason).toContain('企业管理员');
    expect(view.canReapply).toBe(true);
    expect(view.deadlineText).toBe('');
  });

  it('none：回到三步流程模式', () => {
    const view = toStatusView({ record: MOCK_RECORDS.none, now: NOW });
    expect(view.mode).toBe('form');
    expect(view.canWithdraw).toBe(false);
  });

  it('时间格式与剩余天数按北京时间冷期计算，非法值回退', () => {
    expect(formatMonthDay('2026-12-22T09:12:00+08:00')).toBe('12 月 22 日');
    expect(formatMonthDay('2026-13-40T09:12:00+08:00')).toBe('');
    expect(formatMonthDay(undefined)).toBe('');
    expect(remainingDays('2026-12-22T01:12:00.000Z', NOW)).toBe(15);
    expect(remainingDays('2026-12-07T01:12:00.000Z', NOW)).toBe(0);
    expect(remainingDays('bad-date', NOW)).toBe(0);
  });

  it('撤回二次确认文案完整', () => {
    expect(WITHDRAW_CONFIRM.title).toBe('撤回注销申请');
    expect(WITHDRAW_CONFIRM.confirmText).toBe('确认撤回');
    expect(WITHDRAW_CONFIRM.content).toContain('冷静期');
  });

  it('撤回后的 mock 记录回到 none，页面按流程重新开始', () => {
    expect(MOCK_WITHDRAWN.status).toBe('none');
    const view = toStatusView({ record: MOCK_WITHDRAWN, now: NOW });
    expect(view.mode).toBe('form');
  });
});

describe('三步流程步骤门禁', () => {
  it('步骤序号与标题固定为须知 → 检查 → 确认', () => {
    expect(STEPS.map((s) => s.index)).toEqual([1, 2, 3]);
    expect(STEPS.map((s) => s.title)).toEqual(['注销须知', '前置检查', '确认提交']);
    expect(stepIndex('precheck')).toBe(2);
    expect(stepIndex('confirm')).toBe(3);
  });

  it('不允许跳步：canAdvance=false 时停在原步骤', () => {
    expect(nextStep('notice', false)).toBe('notice');
    expect(nextStep('precheck', false)).toBe('precheck');
    expect(prevStep('confirm')).toBe('precheck');
    expect(prevStep('notice')).toBe('notice');
    expect(nextStep('confirm', true)).toBe('confirm');
  });
});
