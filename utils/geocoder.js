// utils/geocoder.js — 逆地理编码：经纬度 → 真实地址
//
// 方案：高德开放平台 Web 服务 API（逆地理编码）
//   文档：https://lbs.amap.com/api/webservice/guide/api/georegeo （以官方文档为准）
//   Key：高德控制台申请「Web服务」类型 key，填入 utils/constants.js 的 AMAP_WEB_KEY
//   域名：需在小程序后台「开发设置 → 服务器域名 → request合法域名」添加 https://restapi.amap.com
//        开发者工具调试可临时勾选「不校验合法域名」
//
// 防幻觉说明：高德 GCJ-02 与 wx.getLocation({ type: 'gcj02' }) 坐标系一致，无需转换。
// 合规提示：地址信息属于用户隐私数据，采集与使用须在隐私保护指引中声明并获授权（E-06）。
// 生产建议：key 放服务端/云函数转发，避免前端明文暴露（参照 E-04 密钥安全原则）。

const { AMAP_WEB_KEY } = require('./constants');

const REGEO_URL = 'https://restapi.amap.com/v3/geocode/regeo';
const TIMEOUT = 8000;

// 简单内存缓存：同一坐标短时间内不重复请求，省额度也更快
const cache = new Map();

function hasKey() {
  return !!AMAP_WEB_KEY && AMAP_WEB_KEY.trim().length > 0;
}

/**
 * 逆地理编码
 * @param {Number} latitude  纬度（GCJ-02）
 * @param {Number} longitude 经度（GCJ-02）
 * @returns {Promise<{formattedAddress: String, province: String, city: String, district: String, detail: String}>}
 */
function regeocode(latitude, longitude) {
  return new Promise((resolve, reject) => {
    if (!hasKey()) {
      reject(new Error('未配置高德 Web 服务 key'));
      return;
    }

    const cacheKey = `${latitude.toFixed(5)},${longitude.toFixed(5)}`;
    if (cache.has(cacheKey)) {
      resolve(cache.get(cacheKey));
      return;
    }

    wx.request({
      url: REGEO_URL,
      method: 'GET',
      data: {
        key: AMAP_WEB_KEY.trim(),
        // 高德入参顺序：经度,纬度
        location: `${longitude},${latitude}`,
        // all 会额外返回周边 POI（按距离排序），取最近地标让公司地址更精确
        extensions: 'all',
        output: 'json'
      },
      timeout: TIMEOUT,
      success(res) {
        if (res.statusCode !== 200 || !res.data) {
          reject(new Error('地址解析服务不可用'));
          return;
        }
        const data = res.data;
        // 高德成功状态为字符串 '1'
        if (data.status !== '1' || !data.regeocode) {
          // 常见错误码转中文，便于自查（尤其 10009：key 平台类型选错）
          const ERR_TIP = {
            '10009': 'key 服务平台不匹配，需在控制台申请「Web服务」类型的 key（不是 Web端JS/SDK）',
            '10001': 'key 无效，请检查是否复制完整',
            '10003': '当日调用次数已用完',
            '10006': '绑定域名无效',
            '10007': '数字签名校验失败'
          };
          const tip = ERR_TIP[data.infocode] || data.info || '地址解析失败';
          reject(new Error(`[${data.infocode}] ${tip}`));
          return;
        }

        const comp = data.regeocode.addressComponent || {};
        const pois = data.regeocode.pois || [];
        const nearestPoi = pois.length ? (pois[0].name || '') : '';
        const streetNumber = (data.regeocode.addressComponent && data.regeocode.addressComponent.streetNumber) || {};
        // 门牌号（如「XX路88号」）比街道更精确，优先拼上
        const numberText = [streetNumber.street, streetNumber.number].filter(Boolean).join('');
        const result = {
          formattedAddress: data.regeocode.formatted_address || '',
          province: comp.province || '',
          city: comp.city || '',
          district: comp.district || '',
          detail: comp.township || comp.street || '',
          // 最近地标（园区/楼宇/公司名），用于把公司地址精确到具体地点
          nearestPoi,
          numberText
        };
        cache.set(cacheKey, result);
        resolve(result);
      },
      fail(err) {
        reject(err);
      }
    });
  });
}

module.exports = { hasKey, regeocode };
