// utils/storage.js — 本地"数据库"：用户表 + 物流记录表
// 一条记录 = 一次「取货 → 送达」完整任务，取货时创建（运输中），送达时补充照片并标记完成。
// demo 阶段用 wx.setStorageSync；后续换云数据库时只需替换本文件实现，页面层不变。

const { STORAGE_KEYS } = require('./constants');

/* ---------- 用户 ---------- */
function getUser() {
  try {
    return wx.getStorageSync(STORAGE_KEYS.USER) || null;
  } catch (e) {
    return null;
  }
}

function setUser(user) {
  wx.setStorageSync(STORAGE_KEYS.USER, user);
}

function clearUser() {
  wx.removeStorageSync(STORAGE_KEYS.USER);
}

/* ---------- 物流记录 ---------- */
function getRecords() {
  try {
    return wx.getStorageSync(STORAGE_KEYS.RECORDS) || [];
  } catch (e) {
    return [];
  }
}

/** 新增记录（最新的排最前） */
function addRecord(record) {
  const list = getRecords();
  list.unshift(record);
  wx.setStorageSync(STORAGE_KEYS.RECORDS, list);
  return record;
}

function getRecord(id) {
  return getRecords().find((item) => item.id === id) || null;
}

/** 更新一条记录（按 id 合并字段） */
function updateRecord(id, patch) {
  const list = getRecords();
  const idx = list.findIndex((item) => item.id === id);
  if (idx === -1) return null;
  list[idx] = { ...list[idx], ...patch, updatedAt: Date.now() };
  wx.setStorageSync(STORAGE_KEYS.RECORDS, list);
  return list[idx];
}

/** 按物流单号精确查找（用于送达时扫码定位） */
function findByWaybill(waybillNo) {
  const key = String(waybillNo || '').trim().toUpperCase();
  return getRecords().find((item) => String(item.waybillNo || '').toUpperCase() === key) || null;
}

/** 统计运输中（待送达）数量 */
function countInTransit() {
  return getRecords().filter((item) => item.status === 'transit').length;
}

function deleteRecord(id) {
  const list = getRecords().filter((item) => item.id !== id);
  wx.setStorageSync(STORAGE_KEYS.RECORDS, list);
}

function clearRecords() {
  wx.removeStorageSync(STORAGE_KEYS.RECORDS);
}

module.exports = {
  getUser, setUser, clearUser,
  getRecords, addRecord, getRecord, updateRecord, findByWaybill,
  countInTransit, deleteRecord, clearRecords
};
