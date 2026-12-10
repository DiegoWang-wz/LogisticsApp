// utils/constants.js — 常量定义

// 高德开放平台 Web 服务 key（用于逆地理编码：经纬度 → 真实地址）
// 申请入口：https://console.amap.com/  → 创建应用 → 添加 Key → 服务平台选「Web服务」
// 填入后需在小程序后台 request 合法域名加入 https://restapi.amap.com
// demo 留空时自动降级为经纬度/手选地址，不阻断主流程；请勿把真实密钥提交到公开仓库
const AMAP_WEB_KEY = 'e7235aec37c297afb6f26eb148153397';

// 本地存储 key
const STORAGE_KEYS = {
  USER: 'logistics_user',
  RECORDS: 'logistics_records',
  DEMO_UID: 'logistics_demo_uid'
};

// 内置快递公司字典（可在 constants 中扩展）
const EXPRESS_COMPANIES = [
  '顺丰速运', '中通快递', '圆通速递', '韵达速递',
  '申通快递', '京东物流', '极兔速递', 'EMS',
  '德邦快递', '其他'
];

// 单号来源展示文案
const SOURCE_LABEL = {
  camera: '拍照录入',
  scan: '扫码录入',
  ocr: 'OCR识别',
  manual: '手动输入'
};

// 物流任务状态
const STATUS_LABEL = {
  transit: '运输中',   // 已取货，待送达
  delivered: '已送达'  // 已送达并拍照留证
};

module.exports = {
  AMAP_WEB_KEY, STORAGE_KEYS, EXPRESS_COMPANIES, SOURCE_LABEL, STATUS_LABEL
};
