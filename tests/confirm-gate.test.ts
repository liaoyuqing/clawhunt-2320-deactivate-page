import { describe, it, expect } from 'vitest';
import {
  CONFIRM_PHRASE,
  canSubmitConfirm,
  confirmGateView,
  phraseMatched,
  reasonReady,
} from '../miniprogram/utils/confirm-gate';

/**
 * AC3：输入内容不是「确认注销」时提交按钮不可点。
 * 页面把 confirmGateView().canSubmit 直接绑到 step-confirm 的按钮 disabled。
 */
describe('AC3 确认短语门禁', () => {
  it('AC3-a 空输入时提交按钮不可点', () => {
    const gate = confirmGateView({ phrase: '', reason: 'no_longer_use', reasonText: '', submitting: false });
    expect(gate.phraseMatched).toBe(false);
    expect(gate.canSubmit).toBe(false);
    expect(canSubmitConfirm({ phrase: '', reason: 'no_longer_use', reasonText: '', submitting: false })).toBe(false);
  });

  it('AC3-b 输入近似但不相同的文案时提交按钮仍不可点', () => {
    for (const phrase of ['确认', '确认注销帐号', '注销确认', '确认 注销', '确认注销。', 'querenzhuxiao']) {
      expect(phraseMatched(phrase)).toBe(false);
      expect(
        canSubmitConfirm({ phrase, reason: 'duplicate_account', reasonText: '', submitting: false })
      ).toBe(false);
    }
  });

  it('AC3-c 输入「确认注销」且已选原因时提交按钮才可点', () => {
    const gate = confirmGateView({
      phrase: CONFIRM_PHRASE,
      reason: 'privacy_concern',
      reasonText: '',
      submitting: false,
    });
    expect(CONFIRM_PHRASE).toBe('确认注销');
    expect(gate.phraseMatched).toBe(true);
    expect(gate.reasonReady).toBe(true);
    expect(gate.canSubmit).toBe(true);
  });

  it('AC3-d 未选原因时即便短语正确也不可点；选「其他」需补充说明', () => {
    const noReason = confirmGateView({ phrase: CONFIRM_PHRASE, reason: null, reasonText: '', submitting: false });
    expect(noReason.canSubmit).toBe(false);
    expect(noReason.reasonError).toBe('请选择注销原因');

    const otherEmpty = confirmGateView({
      phrase: CONFIRM_PHRASE,
      reason: 'other',
      reasonText: '   ',
      submitting: false,
    });
    expect(otherEmpty.canSubmit).toBe(false);
    expect(otherEmpty.hint).toBe('请补充注销原因说明');

    const otherFilled = confirmGateView({
      phrase: CONFIRM_PHRASE,
      reason: 'other',
      reasonText: '要去海外长期出差',
      submitting: false,
    });
    expect(otherFilled.canSubmit).toBe(true);
  });

  it('AC3-e 提交在途时按钮保持不可点，防重复提交', () => {
    const gate = confirmGateView({
      phrase: CONFIRM_PHRASE,
      reason: 'no_longer_use',
      reasonText: '',
      submitting: true,
    });
    expect(gate.canSubmit).toBe(false);
    expect(gate.hint).toBe('正在提交…');
  });

  it('AC3-f 首尾空白不改变判定，reasonReady 覆盖四种原因', () => {
    expect(phraseMatched('  确认注销  ')).toBe(true);
    expect(reasonReady({ reason: 'no_longer_use', reasonText: '' })).toBe(true);
    expect(reasonReady({ reason: 'duplicate_account', reasonText: '' })).toBe(true);
    expect(reasonReady({ reason: 'privacy_concern', reasonText: '' })).toBe(true);
    expect(reasonReady({ reason: 'other', reasonText: '' })).toBe(false);
  });
});
