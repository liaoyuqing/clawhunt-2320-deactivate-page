Page({
  data: {
    open: [
      {
        id: 'CS-2026-0921',
        topic: '企业会员权益与席位调整',
        last: '管家：已收到你的席位调整需求',
        at: '12 月 6 日 17:42',
      },
    ],
  },

  onCloseAll() {
    wx.showToast({ title: '咨询已结束，返回注销页重新检查', icon: 'none' });
    setTimeout(() => wx.navigateBack({ delta: 1, fail: () => {} }), 600);
  },
});
