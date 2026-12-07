import { MOCK_MEMBER } from '../../../mock/deactivate-data';

Page({
  data: {
    maskedPhone: '138****6821',
    member: MOCK_MEMBER,
  },

  onLoad() {},

  goDeactivate() {
    wx.navigateTo({ url: '/pages/me/deactivate/deactivate' });
  },
});
