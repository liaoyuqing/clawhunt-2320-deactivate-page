import type { BlockerViewModel, PrecheckGateView } from '../../utils/precheck';

Component({
  properties: {
    loading: { type: Boolean, value: true },
    error: { type: String, value: '' },
    blockerViews: { type: Array, value: [] as BlockerViewModel[] },
    warningViews: { type: Array, value: [] },
    checkedAt: { type: String, value: '' },
    gate: { type: Object, value: {} as PrecheckGateView },
    canNext: { type: Boolean, value: false },
    gateReason: { type: String, value: '' },
  },

  methods: {
    /** 「去处理」统一上抛，由页面按 blockerAction() 的结果跳转 */
    onHandle(event: WechatMiniprogram.CustomEvent) {
      const code = String((event.currentTarget.dataset as { code?: string }).code || '');
      this.triggerEvent('handle', { code });
    },

    onRetryTap() {
      this.triggerEvent('retry');
    },

    onRetry() {
      this.triggerEvent('retry');
    },
  },
});