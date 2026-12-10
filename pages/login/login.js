// pages/login/login.js
const auth = require('../../utils/auth');
const storage = require('../../utils/storage');
const { EXPRESS_COMPANIES } = require('../../utils/constants');

Page({
  data: {
    companies: EXPRESS_COMPANIES,
    companyIndex: -1,
    company: '',
    staffNo: '',
    avatarUrl: '',
    nickname: '',
    code: '',
    userId: '',
    logined: false,
    binding: false
  },

  onLoad() {
    // 回填已有资料（重新绑定场景）
    const user = storage.getUser();
    if (user) {
      const idx = EXPRESS_COMPANIES.indexOf(user.expressCompany);
      this.setData({
        userId: user.userId || '',
        avatarUrl: user.avatarUrl || '',
        nickname: user.nickname || '',
        staffNo: user.staffNo || '',
        company: user.expressCompany || '',
        companyIndex: idx,
        logined: !!(user.userId && user.code)
      });
    }
  },

  /* ---------- 微信账号 ---------- */
  async onWxLogin() {
    wx.showLoading({ title: '登录中...' });
    try {
      const { code, userId } = await auth.wxLogin();
      this.setData({ code, userId, logined: true });
      wx.showToast({ title: '微信验证成功', icon: 'success' });
    } catch (err) {
      console.error('wx.login 失败:', err);
      wx.showToast({ title: '登录失败，请重试', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },

  onChooseAvatar(e) {
    this.setData({ avatarUrl: e.detail.avatarUrl });
  },

  onNicknameChange(e) {
    this.setData({ nickname: e.detail.value });
  },

  /* ---------- 身份绑定 ---------- */
  onCompanyChange(e) {
    const index = Number(e.detail.value);
    this.setData({ companyIndex: index, company: this.data.companies[index] });
  },

  onStaffNoInput(e) {
    this.setData({ staffNo: e.detail.value });
  },

  async onBind() {
    if (!this.data.logined) {
      wx.showToast({ title: '请先微信登录', icon: 'none' });
      return;
    }
    if (!this.data.company) {
      wx.showToast({ title: '请选择快递公司', icon: 'none' });
      return;
    }

    this.setData({ binding: true });
    const user = {
      userId: this.data.userId,
      code: this.data.code,
      avatarUrl: this.data.avatarUrl,
      nickname: this.data.nickname || '快递员',
      expressCompany: this.data.company,
      staffNo: this.data.staffNo.trim(),
      updatedAt: Date.now()
    };

    try {
      storage.setUser(user);
      const app = getApp();
      app.setUserInfo(user);
      wx.showToast({ title: '绑定成功', icon: 'success' });
      setTimeout(() => {
        wx.switchTab({ url: '/pages/index/index' });
      }, 600);
    } catch (err) {
      console.error('绑定失败:', err);
      wx.showToast({ title: '保存失败，请重试', icon: 'none' });
    } finally {
      this.setData({ binding: false });
    }
  }
});
