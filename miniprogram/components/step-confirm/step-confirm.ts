import type { DeactivateReason, ReasonOption } from '../../utils/types';
import { CONFIRM_PHRASE } from '../../utils/confirm-gate';

Component({
  properties: {
    reasons: { type: Array, value: [] as ReasonOption[] },
    reason: { type: String, value: '' },
    reasonText: { type: String, value: '' },
    phrase: { type: String, value: '' },
    phraseError: { type: String, value: '' },
    hint: { type: String, value: '' },
    canSubmit: { type: Boolean, value: false },
    submitting: { type: Boolean, value: false },
    subscribeLabel: { type: String, value: '未请求' },
  },

  data: {
    confirmPhrase: CONFIRM_PHRASE,
  },

  methods: {
    onReasonTap(event: WechatMiniprogram.CustomEvent) {
      const value = String((event.currentTarget.dataset as { value?: string }).value || '');
      this.triggerEvent('reasonchange', { value: value as DeactivateReason });
    },

    onReasonTextChange(event: WechatMiniprogram.CustomEvent<{ value: string }>) {
      this.triggerEvent('reasontextchange', { value: event.detail.value || '' });
    },

    onPhraseChange(event: WechatMiniprogram.CustomEvent<{ value: string }>) {
      this.triggerEvent('phrasechange', { value: event.detail.value || '' });
    },

    onSubmit() {
      if (!this.data.canSubmit) {
        wx.showToast({ title: this.data.hint || '请先完成确认', icon: 'none' });
        return;
      }
      this.triggerEvent('submit');
    },

    onBack() {
      this.triggerEvent('back');
    },
  },
});
