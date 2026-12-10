// app.js
const storage = require('./utils/storage');

App({
  globalData: {
    userInfo: null
  },

  onLaunch() {
    // 恢复本地登录态
    this.globalData.userInfo = storage.getUser();

    // 隐私协议：基础库 2.32.3+ 支持（版本需以官方文档核实），低版本跳过
    if (wx.canIUse('getPrivacySetting') && wx.getPrivacySetting) {
      wx.getPrivacySetting({
        success: (res) => {
          if (res.needAuthorization && wx.requirePrivacyAuthorize) {
            wx.requirePrivacyAuthorize({
              fail: () => {
                // 用户拒绝隐私授权时，涉及定位/相册的接口会被系统拦截，业务侧做降级
                console.warn('用户未完成隐私授权');
              }
            });
          }
        },
        fail: () => {}
      });
    }
  },

  // 供页面统一刷新登录态
  setUserInfo(user) {
    this.globalData.userInfo = user;
    storage.setUser(user);
  }
});
