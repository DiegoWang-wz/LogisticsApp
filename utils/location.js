// utils/location.js — 定位 + 真实地址解析
// 合规：wx.getLocation 需在 app.json 声明 requiredPrivateInfos + permission，
//       并在隐私协议授权后调用（E-06）。

const geocoder = require('./geocoder');

/** 获取当前经纬度（gcj02 坐标系，与高德一致） */
function getLocation() {
  return new Promise((resolve, reject) => {
    wx.getLocation({
      type: 'gcj02',
      success(res) {
        resolve({ latitude: res.latitude, longitude: res.longitude });
      },
      fail: reject
    });
  });
}

/** 用户在地图上手动选点，可直接拿到可读地址（无需 key，作为兜底方案） */
function chooseLocation() {
  return new Promise((resolve, reject) => {
    wx.chooseLocation({
      success(res) {
        resolve({
          address: res.address,
          name: res.name,
          latitude: res.latitude,
          longitude: res.longitude
        });
      },
      fail: reject
    });
  });
}

function coordText(loc) {
  return `经纬度 ${loc.latitude.toFixed(6)}, ${loc.longitude.toFixed(6)}`;
}

/**
 * 解析水印用的地址信息（异步）
 * 优先级：地图手选地址 > 高德逆地理编码真实地址 > 经纬度兜底
 * @returns {Promise<{text: String, source: String, address: String}>}
 *          text   水印展示文案
 *          source 来源：picked | amap | coord | none
 *          address 结构化真实地址（用于记录留存）
 */
async function resolveAddress(loc, picked) {
  // 1. 用户在地图上手动选的地址最准确，优先用
  if (picked && picked.address) {
    const text = `${picked.address}${picked.name ? ' ' + picked.name : ''}`;
    return { text, source: 'picked', address: text };
  }

  // 2. 调高德把经纬度转成真实地址（自动定位，无需人工）
  if (loc) {
    try {
      const geo = await geocoder.regeocode(loc.latitude, loc.longitude);
      if (geo.formattedAddress) {
        // 拼接最近地标（园区/楼宇），让公司内取货地址精确到具体地点
        const poi = geo.nearestPoi || geo.numberText || '';
        const text = poi && geo.formattedAddress.indexOf(poi) < 0
          ? `${geo.formattedAddress} ${poi}`
          : geo.formattedAddress;
        return { text, source: 'amap', address: text };
      }
    } catch (err) {
      console.warn('[geocoder] 逆地理编码失败，降级为经纬度:', err.message || err);
    }
    // 3. 兜底：无 key / 无网络 / 解析失败
    return { text: coordText(loc), source: 'coord', address: coordText(loc) };
  }

  return { text: '位置未获取', source: 'none', address: '' };
}

/** 兼容旧调用：只拿水印文案 */
async function buildAddressText(loc, picked) {
  const res = await resolveAddress(loc, picked);
  return res.text;
}

module.exports = { getLocation, chooseLocation, resolveAddress, buildAddressText, coordText };
