// utils/image.js — 图片持久化
// wx.chooseMedia / canvasToTempFilePath 返回的是临时路径，小程序重启后可能失效。
// 用 saveFile 存到 USER_DATA_PATH，得到可长期使用的本地路径。

function saveImage(tempFilePath) {
  return new Promise((resolve, reject) => {
    const fsm = wx.getFileSystemManager();
    const ext = /\.png($|\?)/i.test(tempFilePath) ? 'png' : 'jpg';
    const filePath = `${wx.env.USER_DATA_PATH}/sign_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.${ext}`;

    fsm.saveFile({
      tempFilePath,
      filePath,
      success(res) {
        resolve(res.savedFilePath);
      },
      fail(err) {
        // 部分机型 saveFile 失败时降级用临时路径，保证 demo 主流程可跑
        console.warn('saveFile 失败，降级使用临时路径:', err);
        resolve(tempFilePath);
      }
    });
  });
}

module.exports = { saveImage };
