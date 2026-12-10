// pages/code-sign/code-sign.js — 取货登记（流程起点）
// 快递员到分公司取货：绑定「物流单号 ↔ 交货单号」+ 拍取货交接照（带水印）→ 生成"运输中"记录。
const auth = require('../../utils/auth');
const storage = require('../../utils/storage');
const ocr = require('../../utils/ocr');
const locationUtil = require('../../utils/location');
const geocoder = require('../../utils/geocoder');
const watermark = require('../../utils/watermark');
const imageUtil = require('../../utils/image');
const {
  genId, formatTime, isValidWaybill, isValidDeliveryNo
} = require('../../utils/util');
const { SOURCE_LABEL } = require('../../utils/constants');

Page({
  data: {
    /* 物流单号采集 */
    mode: 'scan',
    waybillNo: '',
    source: 'scan',
    sourceText: SOURCE_LABEL.scan,
    ocrImage: '',
    /* 交货单号 */
    deliveryNo: '',
    /* 取货拍照 + 水印 */
    photoPath: '',
    watermarkedPath: '',
    previewPath: '',
    timeText: '',
    addressText: '正在自动定位...',
    addressSource: 'none',
    keyConfigured: geocoder.hasKey(),
    addressLoading: false,
    loc: null,
    regenerating: false,
    submitting: false
  },

  onLoad() {
    if (!auth.isReady()) {
      wx.redirectTo({ url: '/pages/login/login' });
      return;
    }
    // 支持从首页/扫码带单号过来
    const app = getApp();
    if (app.globalData.pendingWaybillNo) {
      this.setData({ waybillNo: app.globalData.pendingWaybillNo });
      app.globalData.pendingWaybillNo = '';
    }
    // 取货点固定在公司内，进入页面即自动定位解析真实地址，无需人工选点
    this.autoLocate();
  },

  /** 点击地址行重新定位 */
  onRetryLocate() {
    this.autoLocate();
  },

  /** 自动定位并解析真实地址（取货点固定，无需手动选点） */
  async autoLocate() {
    this.setData({ addressLoading: true, addressText: '正在自动定位...' });
    try {
      this.setData({ keyConfigured: geocoder.hasKey() });
      const loc = await locationUtil.getLocation();
      const addr = await locationUtil.resolveAddress(loc);
      this.setData({ loc, addressText: addr.text, addressSource: addr.source });
      // 已拍照则同步刷新水印上的地址
      if (this.data.photoPath) await this.generateWatermark();
    } catch (err) {
      console.warn('自动定位失败:', err);
      this.setData({ addressText: '定位失败，点击此处重试', addressSource: 'none' });
    } finally {
      this.setData({ addressLoading: false });
    }
  },

  /* ---------- 物流单号：三模式 ---------- */
  onTab(e) {
    const mode = e.currentTarget.dataset.mode;
    this.setData({ mode, source: mode, sourceText: SOURCE_LABEL[mode] });
  },

  onWaybillInput(e) {
    this.setData({ waybillNo: e.detail.value });
  },

  onWaybillBlur() {
    if (this.data.photoPath) this.generateWatermark();
  },

  onScan() {
    wx.scanCode({
      onlyFromCamera: false,
      scanType: ['barCode', 'qrCode'],
      success: (res) => {
        this.setData({ waybillNo: res.result || '', source: 'scan', sourceText: SOURCE_LABEL.scan });
        wx.showToast({ title: '扫码成功', icon: 'success' });
        if (this.data.photoPath) this.generateWatermark();
      },
      fail: (err) => {
        if (!String(err.errMsg || '').includes('cancel')) {
          wx.showToast({ title: '扫码失败，请用手输', icon: 'none' });
        }
      }
    });
  },

  async onOcr() {
    try {
      const res = await wx.chooseMedia({
        count: 1, mediaType: ['image'], sourceType: ['camera', 'album'], sizeType: ['compressed']
      });
      const path = res.tempFiles[0].tempFilePath;
      this.setData({ ocrImage: path });
      wx.showLoading({ title: '识别中...' });
      try {
        const no = await ocr.recognizeWaybill(path);
        this.setData({ waybillNo: no, source: 'ocr', sourceText: SOURCE_LABEL.ocr });
        wx.showToast({ title: '识别成功', icon: 'success' });
      } catch (err) {
        console.warn('OCR 不可用，降级手输:', err);
        this.setData({ mode: 'manual', source: 'manual', sourceText: SOURCE_LABEL.manual });
        wx.showModal({
          title: 'OCR 暂不可用',
          content: '演示版未部署 OCR 云函数，已切换到手输模式。正式版接入后即可自动识别。',
          showCancel: false
        });
      } finally {
        wx.hideLoading();
      }
    } catch (err) {
      if (!String(err.errMsg || '').includes('cancel')) {
        wx.showToast({ title: '选择图片失败', icon: 'none' });
      }
    }
  },

  /* ---------- 交货单号：扫码 / 手输 ---------- */
  onDeliveryInput(e) {
    this.setData({ deliveryNo: e.detail.value });
  },

  onDeliveryBlur() {
    if (this.data.photoPath) this.generateWatermark();
  },

  onScanDelivery() {
    wx.scanCode({
      onlyFromCamera: false,
      scanType: ['barCode', 'qrCode'],
      success: (res) => {
        this.setData({ deliveryNo: res.result || '' });
        wx.showToast({ title: '交货单已录入', icon: 'success' });
        if (this.data.photoPath) this.generateWatermark();
      },
      fail: (err) => {
        if (!String(err.errMsg || '').includes('cancel')) {
          wx.showToast({ title: '扫码失败，请手输', icon: 'none' });
        }
      }
    });
  },

  /* ---------- 取货拍照 + 定位 + 水印 ---------- */
  async onChooseMedia() {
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

      // 地址在进入页面时已自动定位；若当时失败或还没定位到，这里补一次
      if (!this.data.loc) {
        await this.autoLocate();
      }

      await this.generateWatermark();
    } catch (err) {
      if (!String(err.errMsg || '').includes('cancel')) {
        wx.showToast({ title: '选择照片失败', icon: 'none' });
      }
    }
  },

  buildWatermarkLines() {
    const user = storage.getUser() || {};
    const staff = [
      user.nickname || '取货员',
      user.expressCompany || '',
      user.staffNo ? `工号:${user.staffNo}` : ''
    ].filter(Boolean).join(' ');
    return [
      `取货时间：${this.data.timeText || formatTime(Date.now())}`,
      `取货地点：${this.data.addressText}`,
      `物流单号：${this.data.waybillNo || '—'}`,
      `交货单号：${this.data.deliveryNo || '—'}`,
      `取货人员：${staff}`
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

  /* ---------- 提交取货登记 ---------- */
  validate() {
    if (!isValidWaybill(this.data.waybillNo)) {
      wx.showToast({ title: '请输入有效物流单号', icon: 'none' });
      return false;
    }
    if (!isValidDeliveryNo(this.data.deliveryNo)) {
      wx.showToast({ title: '请填写交货单号', icon: 'none' });
      return false;
    }
    if (!this.data.photoPath) {
      wx.showToast({ title: '请拍摄取货交接照', icon: 'none' });
      return false;
    }
    return true;
  },

  async onSubmit() {
    if (!this.validate()) return;

    // 防止重复提交：物流单号已有运输中记录时提示
    const exist = storage.findByWaybill(this.data.waybillNo);
    if (exist && exist.status === 'transit') {
      wx.showModal({
        title: '该单已在运输中',
        content: `物流单 ${this.data.waybillNo} 已取货但尚未送达。请到「送达拍照」完成该单，或先去记录页核对其状态。`,
        showCancel: false
      });
      return;
    }

    this.setData({ submitting: true });
    wx.showLoading({ title: '保存中...' });
    try {
      const finalPath = this.data.watermarkedPath || await this.generateWatermark();
      const savedPath = await imageUtil.saveImage(finalPath);
      const user = storage.getUser();
      const now = Date.now();

      storage.addRecord({
        id: genId('LOG'),
        status: 'transit',
        waybillNo: this.data.waybillNo.trim(),
        deliveryNo: this.data.deliveryNo.trim(),
        source: this.data.source,
        expressCompany: user.expressCompany,
        staffNo: user.staffNo || '',
        staffName: user.nickname,
        // 取货阶段
        pickup: {
          photoPath: savedPath,
          timeText: this.data.timeText,
          addressText: this.data.addressText,
          addressSource: this.data.addressSource,
          latitude: this.data.loc ? this.data.loc.latitude : null,
          longitude: this.data.loc ? this.data.loc.longitude : null,
          at: now
        },
        // 送达阶段（待补充）
        delivery: null,
        createdAt: now,
        updatedAt: now
      });

      wx.hideLoading();
      wx.showToast({ title: '取货登记成功', icon: 'success' });
      setTimeout(() => {
        wx.switchTab({ url: '/pages/index/index' });
      }, 600);
    } catch (err) {
      console.error('保存取货记录失败:', err);
      wx.hideLoading();
      wx.showToast({ title: '保存失败，请重试', icon: 'none' });
    } finally {
      this.setData({ submitting: false });
    }
  }
});
