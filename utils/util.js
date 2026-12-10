// utils/util.js — 通用工具函数

function pad(n) {
  return n < 10 ? '0' + n : '' + n;
}

/** 时间戳 → 'YYYY-MM-DD HH:mm:ss' */
function formatTime(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** 时间戳 → 'MM-DD HH:mm' */
function formatShort(ts) {
  const d = new Date(ts);
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 生成唯一 ID */
function genId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

/** 快递单号基础校验：6~40 位字母/数字/空格/连字符 */
function isValidWaybill(no) {
  return /^[A-Za-z0-9\s-]{6,40}$/.test(String(no || '').trim());
}

/** 交货单号基础校验：2~40 位字母/数字/中文/空格/连字符/斜杠 */
function isValidDeliveryNo(no) {
  return /^[A-Za-z0-9\u4e00-\u9fa5\s\-/]{2,40}$/.test(String(no || '').trim());
}

/** Promise 版 showModal */
function confirm(title, content) {
  return new Promise((resolve) => {
    wx.showModal({
      title,
      content,
      success: (res) => resolve(res.confirm),
      fail: () => resolve(false)
    });
  });
}

module.exports = { formatTime, formatShort, genId, isValidWaybill, isValidDeliveryNo, confirm };
