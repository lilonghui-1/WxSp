const crypto = require('crypto');
const tokenService = require('./token');
const config = require('../../config');
const { logger } = require('../../utils/logger');

/**
 * 微信JS-SDK签名服务
 */
class JsSdkService {
  /**
   * 生成JS-SDK配置参数
   * @param {string} url - 当前页面URL（不包含#及其后面部分）
   * @returns {object} JS-SDK配置参数
   */
  async getConfigParams(url) {
    try {
      const ticket = await tokenService.getJsApiTicket();
      const nonceStr = this._generateNonceStr();
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const signature = this._generateSignature(ticket, nonceStr, timestamp, url);

      return {
        appId: config.wechat.appId,
        timestamp,
        nonceStr,
        signature,
        jsApiList: [
          'chooseImage',
          'previewImage',
          'getLocation',
          'scanQRCode',
        ],
      };
    } catch (err) {
      logger.error('生成JS-SDK配置失败:', err.message);
      throw err;
    }
  }

  /**
   * 生成SHA1签名
   * @private
   */
  _generateSignature(ticket, nonceStr, timestamp, url) {
    const str = `jsapi_ticket=${ticket}&noncestr=${nonceStr}&timestamp=${timestamp}&url=${url}`;
    return crypto.createHash('sha1').update(str).digest('hex');
  }

  /**
   * 生成随机字符串
   * @private
   */
  _generateNonceStr(length = 16) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }
}

module.exports = new JsSdkService();
