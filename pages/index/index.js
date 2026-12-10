// pages/index/index.js — 工作台：取货/送达两入口 + 待送达任务 + 最近物流记录
const auth = require('../../utils/auth');
const storage = require('../../utils/storage');
const { formatShort } = require('../../utils/util');
const { SOURCE_LABEL, STATUS_LABEL } = require('../../utils/constants');

Page({
  data: {
    user: null,
    transitCount: 0,
    recent: []
  },

  onShow() {
    if (!auth.isReady()) {
      wx.redirectTo({ url: '/pages/login/login' });
      return;
    }
    this.refresh();
  },

  refresh() {
    const user = storage.getUser();
    const records = storage.getRecords();
    this.setData({
      user,
      transitCount: records.filter((r) => r.status === 'transit').length,
      recent: records.slice(0, 5).map((r) => ({
        ...r,
        statusText: STATUS_LABEL[r.status] || '运输中',
        sourceText: SOURCE_LABEL[r.source] || '录入',
        pickupTimeText: r.pickup && r.pickup.at ? formatShort(r.pickup.at) : formatShort(r.createdAt),
        timeText: r.status === 'delivered' && r.delivery && r.delivery.at
          ? formatShort(r.delivery.at)
          : formatShort(r.createdAt)
      }))
    });
  },

  /** 取货登记 */
  onPickup() {
    wx.navigateTo({ url: '/pages/code-sign/code-sign' });
  },

  /** 送达拍照 */
  onDelivery() {
    wx.navigateTo({ url: '/pages/photo-sign/photo-sign' });
  },

  /** 待送达：直接带着列表进入送达页 */
  onTransit() {
    wx.navigateTo({ url: '/pages/photo-sign/photo-sign' });
  },

  onRecords() {
    wx.switchTab({ url: '/pages/records/records' });
  },

  onGoMine() {
    wx.switchTab({ url: '/pages/mine/mine' });
  }
});
