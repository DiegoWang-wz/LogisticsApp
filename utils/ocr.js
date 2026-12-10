// utils/ocr.js — 快递单号 OCR 识别（云函数预留接口）
//
// 注意：防幻觉说明——微信小程序原生没有通用 OCR API。
// 常见做法是把图片发到服务端/云函数，调用腾讯云 OCR（通用印刷体/快递单识别）。
// 密钥必须放在云函数环境变量，禁止写在前端代码里（参照 E-04）。
// demo 阶段云函数未部署，本方法会 reject，页面自动降级为手输。

/**
 * 识别图片中的快递单号
 * @param {String} imagePath 本地图片路径
 * @returns {Promise<String>} 识别到的单号
 */
function recognizeWaybill(imagePath) {
  return new Promise((resolve, reject) => {
    if (!wx.cloud) {
      reject(new Error('未启用云开发，OCR 不可用'));
      return;
    }
    wx.cloud.callFunction({
      name: 'ocrRecognize',
      data: { imagePath },
      success(res) {
        const no = res.result && res.result.waybillNo;
        if (no) {
          resolve(no);
        } else {
          reject(new Error('OCR 未识别到单号'));
        }
      },
      fail: reject
    });
  });
}

/*
  生产环境云函数示例（cloudfunctions/ocrRecognize/index.js）—— 需先开通云开发环境：

  const cloud = require('wx-server-sdk');
  cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
  const tencentcloud = require('tencentcloud-sdk-nodejs');
  const OcrClient = tencentcloud.ocr.v20181119.Client;

  exports.main = async (event) => {
    const { imagePath } = event;
    // 1. 用 imagePath 从云存储下载图片并转 base64
    // 2. 调用腾讯云 OCR：new OcrClient({ credential: { secretId, secretKey }, region }).GeneralBasicOCR(...)
    // 3. 从识别文本中正则提取快递单号返回 { waybillNo }
    // 密钥来源：process.env.TENCENT_SECRET_ID / TENCENT_SECRET_KEY（云函数环境变量）
  };

  具体参数、SDK 版本与识别接口以腾讯云官方文档 + 微信云开发文档核实为准。
*/

module.exports = { recognizeWaybill };
