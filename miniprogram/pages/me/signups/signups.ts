Page({
  data: {
    open: [
      { id: 'EV-2026-1108', title: '产业资源对接夜 · 第 12 期', when: '12 月 12 日 19:00', place: '示例会员空间 3F' },
      { id: 'EV-2026-1113', title: '航海日志写作工作坊', when: '12 月 15 日 14:00', place: '线上直播' },
      { id: 'EV-2026-1119', title: '年度会员开放日', when: '12 月 20 日 09:30', place: '示例会员空间 1F' },
    ],
  },

  onCancelAll() {
    wx.showToast({ title: '已提交取消，返回注销页重新检查', icon: 'none' });
    setTimeout(() => wx.navigateBack({ delta: 1, fail: () => {} }), 600);
  },
});
