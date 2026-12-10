// pages/mine/mine.js
const storage = require('../../utils/storage');
const { confirm } = require('../../utils/util');

Page({
  data: {
    user: null,
    recordCount: 0
  },

  onShow() {
    this.setData({
      user: storage.getUser(),
      recordCount: storage.getRecords().length
    });
  },

  onRebind() {
    wx.navigateTo({ url: '/pages/login/login' });
  },

  async onClear() {
    const ok = await confirm('清空记录', '将删除本机全部物流记录，无法恢复。确认清空吗？');
    if (!ok) return;
    storage.clearRecords();
    this.refresh();
    wx.showToast({ title: '已清空', icon: 'success' });
  },

  onLogout() {
    storage.clearUser();
    getApp().globalData.userInfo = null;
    wx.reLaunch({ url: '/pages/login/login' });
  },

  refresh() {
    this.setData({
      recordCount: storage.getRecords().length
    });
  }
});
