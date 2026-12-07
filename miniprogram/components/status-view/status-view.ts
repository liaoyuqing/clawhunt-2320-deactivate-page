import type { StatusView } from '../../utils/status-view';

Component({
  properties: {
    view: { type: Object, value: {} as StatusView },
  },

  methods: {
    onWithdraw() {
      this.triggerEvent('withdraw');
    },

    onReapply() {
      this.triggerEvent('reapply');
    },

    onService() {
      this.triggerEvent('service');
    },
  },
});
