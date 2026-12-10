// pages/photo-sign/photo-sign.js — 送达拍照（流程终点）
// 从待送达（运输中）记录中选一条 → 拍送达照（带水印）→ 更新为"已送达"并补送达信息。
const auth = require('../../utils/auth');
const storage = require('../../utils/storage');
const locationUtil = require('../../utils/location');
const watermark = require('../../utils/watermark');
const imageUtil = require('../../utils/image');
const { formatTime, formatShort, confirm } = require('../../utils/util');

Page({
  data: {
    /* 待送达任务 */
    transitList: [],
    selectedId: '',
    record: null,          // 当前选中的运输中记录
    /* 送达拍照 + 水印 */
    photoPath: '',
    watermarkedPath: '',
    previewPath: '',
    timeText: '',
    addressText: '位置未获取',
    addressSource: 'none',
    addressLoading: false,
    loc: null,
    picked: null,
    submitting: false,
    regenerating: false
  },

  onLoad(options) {
    if (!auth.isReady()) {
      wx.redirectTo({ url: '/pages/login/login' });
      return;
    }
    // 支持列表页带记录 id / 单号过来
    const pendingId = options.id || getApp().globalData.pendingDeliveryId || '';
    const pendingNo = options.no || '';
    getApp().globalData.pendingDeliveryId = '';

    this.refreshTransitList(pendingId, pendingNo);
  },

  onShow() {
    // 每次进入都刷新待送达列表（可能刚登记了新取货）
    if (!this.data.record) {
      this.refreshTransitList();
    }
  },

  /** 刷新运输中记录，并尝试预选 */
  refreshTransitList(preferId, preferNo) {
    const list = storage.getRecords()
      .filter((r) => r.status === 'transit')
      .map((r) => ({
        ...r,
        pickupTimeText: r.pickup && r.pickup.timeText ? formatShort(r.pickup.at || r.createdAt) : formatShort(r.createdAt)
      }));

    let selected = null;
    if (preferId) selected = list.find((r) => r.id === preferId);
    if (!selected && preferNo) {
      const key = String(preferNo).toUpperCase();
      selected = list.find((r) => String(r.waybillNo).toUpperCase() === key);
    }
    if (!selected && this.data.selectedId) {
      selected = list.find((r) => r.id === this.data.selectedId);
    }

    this.setData({
      transitList: list,
      selectedId: selected ? selected.id : '',
      record: selected || null
    });
  },

  /** 点选待送达记录 */
  onSelect(e) {
    const id = e.currentTarget.dataset.id;
    const record = this.data.transitList.find((r) => r.id === id);
    if (!record) return;
    this.setData({ selectedId: id, record });
    if (this.data.photoPath) this.generateWatermark();
  },

  /** 扫码定位待送达记录 */
  onScanWaybill() {
    wx.scanCode({
      onlyFromCamera: false,
      scanType: ['barCode', 'qrCode'],
      success: (res) => {
        const no = String(res.result || '').trim().toUpperCase();
        const found = this.data.transitList.find((r) => String(r.waybillNo).toUpperCase() === no);
        if (!found) {
          wx.showModal({
            title: '未找到待送达记录',
            content: `物流单 ${res.result} 不在待送达列表中。请确认是否已完成取货登记，或手动在下方选择。`,
            showCancel: false
          });
          return;
        }
        this.setData({ selectedId: found.id, record: found });
        wx.showToast({ title: '已定位到该单', icon: 'success' });
        if (this.data.photoPath) this.generateWatermark();
      },
      fail: (err) => {
        if (!String(err.errMsg || '').includes('cancel')) {
          wx.showToast({ title: '扫码失败，请手动选择', icon: 'none' });
        }
      }
    });
  },

  /** 查看取货时的照片凭证 */
  onPreviewPickup() {
    const path = this.data.record && this.data.record.pickup && this.data.record.pickup.photoPath;
    if (!path) return;
    wx.previewImage({ current: path, urls: [path] });
  },

  /* ---------- 送达拍照 + 定位 + 水印 ---------- */
  async onChooseMedia() {
    if (!this.data.record) {
      wx.showToast({ title: '请先选择待送达的物流单', icon: 'none' });
      return;
    }
    try {
      const res = await wx.chooseMedia({
        count: 1, mediaType: ['image'], sourceType: ['camera', 'album'], sizeType: ['compressed']
      });
      const path = res.tempFiles[0].tempFilePath;
      this.setData({
        photoPath: path,
        watermarkedPath: '',
        previewPath: path,
        timeText: formatTime(Date.now())
      });

      this.setData({ addressLoading: true });
      try {
        const loc = await locationUtil.getLocation();
        const addr = await locationUtil.resolveAddress(loc, this.data.picked);
        this.setData({ loc, addressText: addr.text, addressSource: addr.source });
      } catch (err) {
        console.warn('定位失败:', err);
        this.setData({ addressText: '定位失败，请手动选择位置', addressSource: 'none' });
        wx.showToast({ title: '定位失败，可手动选择位置', icon: 'none' });
      } finally {
        this.setData({ addressLoading: false });
      }

      await this.generateWatermark();
    } catch (err) {
      if (!String(err.errMsg || '').includes('cancel')) {
        wx.showToast({ title: '选择照片失败', icon: 'none' });
      }
    }
  },

  async onChooseLocation() {
    try {
      const picked = await locationUtil.chooseLocation();
      const loc = { latitude: picked.latitude, longitude: picked.longitude };
      const addr = await locationUtil.resolveAddress(loc, picked);
      this.setData({ picked, loc, addressText: addr.text, addressSource: addr.source });
      if (this.data.photoPath) await this.generateWatermark();
    } catch (err) {
      if (!String(err.errMsg || '').includes('cancel')) {
        wx.showToast({ title: '选择位置失败', icon: 'none' });
      }
    }
  },

  buildWatermarkLines() {
    const user = storage.getUser() || {};
    const r = this.data.record || {};
    const staff = [
      user.nickname || '送达员',
      user.expressCompany || '',
      user.staffNo ? `工号:${user.staffNo}` : ''
    ].filter(Boolean).join(' ');
    return [
      `送达时间：${this.data.timeText || formatTime(Date.now())}`,
      `送达地点：${this.data.addressText}`,
      `物流单号：${r.waybillNo || '—'}`,
      `交货单号：${r.deliveryNo || '—'}`,
      `送达人员：${staff}`
    ];
  },

  async generateWatermark() {
    if (!this.data.photoPath) return '';
    this.setData({ regenerating: true });
    try {
      const out = await watermark.drawWatermark({
        src: this.data.photoPath,
        pageCtx: this,
        canvasId: 'wmCanvas',
        lines: this.buildWatermarkLines()
      });
      this.setData({ watermarkedPath: out, previewPath: out });
      return out;
    } catch (err) {
      console.error('水印生成失败:', err);
      this.setData({ previewPath: this.data.photoPath, watermarkedPath: '' });
      wx.showToast({ title: '水印生成失败，请重试', icon: 'none' });
      return this.data.photoPath;
    } finally {
      this.setData({ regenerating: false });
    }
  },

  onPreviewPhoto() {
    if (!this.data.previewPath) return;
    wx.previewImage({ current: this.data.previewPath, urls: [this.data.previewPath] });
  },

  /* ---------- 提交送达 ---------- */
  async onSubmit() {
    if (!this.data.record) {
      wx.showToast({ title: '请先选择待送达的物流单', icon: 'none' });
      return;
    }
    if (!this.data.photoPath) {
      wx.showToast({ title: '请拍摄送达照片', icon: 'none' });
      return;
    }
    const now = Date.now();
    this.setData({ submitting: true });
    wx.showLoading({ title: '保存中...' });
    try {
      const finalPath = this.data.watermarkedPath || await this.generateWatermark();
      const savedPath = await imageUtil.saveImage(finalPath);
      const user = storage.getUser();

      storage.updateRecord(this.data.selectedId, {
        status: 'delivered',
        delivery: {
          photoPath: savedPath,
          timeText: this.data.timeText,
          addressText: this.data.addressText,
          addressSource: this.data.addressSource,
          latitude: this.data.loc ? this.data.loc.latitude : null,
          longitude: this.data.loc ? this.data.loc.longitude : null,
          staffName: user.nickname,
          staffNo: user.staffNo || '',
          at: now
        }
      });

      wx.hideLoading();
      wx.showToast({ title: '送达完成', icon: 'success' });
      setTimeout(() => {
        wx.switchTab({ url: '/pages/index/index' });
      }, 600);
    } catch (err) {
      console.error('保存送达记录失败:', err);
      wx.hideLoading();
      wx.showToast({ title: '保存失败，请重试', icon: 'none' });
    } finally {
      this.setData({ submitting: false });
    }
  },

  onUnload() {
    // 无定时器/事件监听，留空占位提醒：后续如加定位持续监听须在此清理
  }
});
