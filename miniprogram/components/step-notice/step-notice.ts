/**
 * 第一步「注销须知」正文组件：纯展示，滚动与底部判定由页面的 scroll-view 承载，
 * 这样页面能直接测量滚动区尺寸并调用 utils/notice-gate 的纯函数，
 * 单元测试与运行态走同一段判定代码（AC1）。
 */
Component({
  properties: {
    consequences: { type: Array, value: [] },
    coolingDays: { type: Number, value: 15 },
    footer: { type: String, value: '' },
    detailText: { type: String, value: '' },
    coolingText: { type: String, value: '' },
    cleanText: { type: String, value: '' },
    withdrawText: { type: String, value: '' },
  },
});
