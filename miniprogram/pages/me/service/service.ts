Page({
  data: {
    agent: '管家团队 · 示例会员空间',
  },

  onTransfer() {
    wx.showToast({ title: '正在为你接入管家，如需移交管理员请直接说明', icon: 'none' });
  },

  onLeaveMessage() {
    wx.showToast({ title: '已打开留言入口', icon: 'none' });
  },
});
