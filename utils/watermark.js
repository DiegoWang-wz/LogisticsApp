// utils/watermark.js — Canvas 2D 图片水印（时间 / 定位 / 单号 / 签收人）
// 关键：用 canvas.createImage() 加载本地图片，wx.canvasToTempFilePath 导出。
//       canvas 节点必须用 type="2d"，且始终渲染（用屏幕外定位隐藏，勿用 wx:if）。

/**
 * 给图片加文字水印
 * @param {Object} opts
 * @param {String} opts.src       原始图片本地路径
 * @param {Object} opts.pageCtx   页面 this（用于 createSelectorQuery）
 * @param {String} opts.canvasId  canvas 的 id（不带 #）
 * @param {Array<String>} opts.lines 水印文字行
 * @returns {Promise<String>} 水印图临时路径
 */
function drawWatermark({ src, pageCtx, canvasId, lines }) {
  return new Promise(async (resolve, reject) => {
    try {
      // 1. 读取原图尺寸
      const info = await new Promise((res, rej) => {
        wx.getImageInfo({ src, success: res, fail: rej });
      });

      // 2. 限制画布最大宽度，避免超大图导致导出失败
      const MAX_W = 1280;
      const scale = Math.min(1, MAX_W / info.width);
      const w = Math.round(info.width * scale);
      const h = Math.round(info.height * scale);

      const pad = 20;
      const lineHeight = 34;
      const fontSize = 24;
      const footerH = pad * 2 + lines.length * lineHeight;

      // 3. 获取 canvas 2d 节点
      const nodeRes = await new Promise((res) => {
        pageCtx.createSelectorQuery()
          .select('#' + canvasId)
          .fields({ node: true, size: true })
          .exec((r) => res(r[0]));
      });
      if (!nodeRes || !nodeRes.node) {
        throw new Error('canvas 节点未就绪，请确认 canvas type="2d" 且未被 wx:if 隐藏');
      }

      const canvas = nodeRes.node;
      canvas.width = w;
      canvas.height = h + footerH;
      const ctx = canvas.getContext('2d');

      // 4. 画底图
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const img = canvas.createImage();
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = rej;
        img.src = src;
      });
      ctx.drawImage(img, 0, 0, w, h);

      // 5. 画水印条（半透明黑底 + 白字，保证各种照片上都可读）
      ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
      ctx.fillRect(0, h, w, footerH);

      ctx.fillStyle = '#ffffff';
      ctx.font = fontSize + 'px sans-serif';
      ctx.textBaseline = 'top';
      lines.forEach((line, i) => {
        ctx.fillText(line, pad, h + pad + i * lineHeight);
      });

      // 6. 导出
      const temp = await new Promise((res, rej) => {
        wx.canvasToTempFilePath({ canvas, success: res, fail: rej });
      });
      resolve(temp.tempFilePath);
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = { drawWatermark };
