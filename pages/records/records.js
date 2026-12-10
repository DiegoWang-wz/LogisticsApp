// pages/records/records.js — 物流记录：全部 / 运输中 / 已送达
const storage = require('../../utils/storage');
const { formatTime, formatShort, confirm } = require('../../utils/util');
const { STATUS_LABEL, SOURCE_LABEL } = require('../../utils/constants');

Page({
  data: {
    filters: [
      { key: 'all', label: '全部' },
      { key: 'transit', label: '运输中' },
      { key: 'delivered', label: '已送达' }
    ],
    filter: 'all',
    list: [],
    expandedId: ''
  },

  onShow() {
    this.refresh();
  },

  onPullDownRefresh() {
    this.refresh();
    wx.stopPullDownRefresh();
  },

  refresh() {
    let records = storage.getRecords();
    if (this.data.filter !== 'all') {
      records = records.filter((r) => r.status === this.data.filter);
    }

    this.setData({
      list: records.map((r) => {
        const pickup = r.pickup || {};
        const delivery = r.delivery || {};
        return {
          ...r,
          statusText: STATUS_LABEL[r.status] || '运输中',
          statusDone: r.status === 'delivered',
          sourceText: SOURCE_LABEL[r.source] || '录入',
          pickupTimeText: pickup.at ? formatShort(pickup.at) : formatShort(r.createdAt),
          createdText: formatShort(r.createdAt),
          // 详情展示
          pickupFullTime: pickup.timeText || formatTime(r.createdAt),
          pickupAddress: pickup.addressText || '未记录',
          deliveryFullTime: delivery.timeText || (delivery.at ? formatTime(delivery.at) : '—'),
          deliveryAddress: delivery.addressText || '—',
          coordText: delivery.latitude != null
            ? `${delivery.latitude.toFixed(4)}, ${delivery.longitude.toFixed(4)}`
            : (pickup.latitude != null
              ? `${pickup.latitude.toFixed(4)}, ${pickup.longitude.toFixed(4)}`
              : '—'),
          hasDelivery: r.status === 'delivered' && !!delivery.photoPath
        };
      })
    });
  },

  onFilter(e) {
    this.setData({ filter: e.currentTarget.dataset.key, expandedId: '' }, () => this.refresh());
  },

  onToggle(e) {
    const id = e.currentTarget.dataset.id;
    this.setData({ expandedId: this.data.expandedId === id ? '' : id });
  },

  onPreview(e) {
    const path = e.currentTarget.dataset.path;
    if (!path) return;
    wx.previewImage({ current: path, urls: [path] });
  },

  /** 从记录页继续完成送达 */
  onGoDelivery(e) {
    const id = e.currentTarget.dataset.id;
    getApp().globalData.pendingDeliveryId = id;
    wx.navigateTo({ url: '/pages/photo-sign/photo-sign' });
  },

  async onDelete(e) {
    const id = e.currentTarget.dataset.id;
    const ok = await confirm('删除记录', '删除后无法恢复，确认删除这条物流记录吗？');
    if (!ok) return;
    storage.deleteRecord(id);
    this.setData({ expandedId: '' });
    this.refresh();
    wx.showToast({ title: '已删除', icon: 'success' });
  }
});
