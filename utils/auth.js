// utils/auth.js — 登录态管理

const storage = require('./storage');
const { STORAGE_KEYS } = require('./constants');
const { genId } = require('./util');

/**
 * 微信登录：wx.login 获取 code
 *
 * 注意：生产改造提示（E-03）：
 *   code 必须发送到服务端/云函数调用 code2Session 换取 openid + session_key；
 *   session_key 只能存服务端，前端只保存自定义登录态 token。
 *   demo 阶段不接服务端，用一个本地稳定 ID 模拟"同一个微信账号"，
 *   这样多次进入demo不会丢失身份；真实 openid 接入时替换 userId 来源即可。
 */
function wxLogin() {
  return new Promise((resolve, reject) => {
    wx.login({
      success(res) {
        if (!res.code) {
          reject(new Error('wx.login 未返回 code'));
          return;
        }
        let userId = wx.getStorageSync(STORAGE_KEYS.DEMO_UID);
        if (!userId) {
          userId = genId('U');
          wx.setStorageSync(STORAGE_KEYS.DEMO_UID, userId);
        }
        resolve({ code: res.code, userId });
      },
      fail: reject
    });
  });
}

/** 是否已完成登录并绑定必要信息 */
function isReady() {
  const user = storage.getUser();
  return !!(user && user.userId && user.expressCompany);
}

module.exports = { wxLogin, isReady };
