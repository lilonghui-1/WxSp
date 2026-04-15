const axios = require('axios');
const config = require('../../config');
const { logger } = require('../../utils/logger');
const { ErrorCodes, AppError } = require('../../utils/response');

const WECHAT_API = 'https://api.weixin.qq.com';

/**
 * 微信OAuth授权服务
 */
class OAuthService {
  /**
   * 构造微信授权URL
   * @param {string} scope - snsapi_base(静默) 或 snsapi_userinfo(显式)
   * @param {string} state - 自定义状态参数
   * @returns {string} 授权URL
   */
  getAuthUrl(scope = 'snsapi_base', state = 'approval') {
    const url = `https://open.weixin.qq.com/connect/oauth2/authorize`
      + `?appid=${config.wechat.appId}`
      + `&redirect_uri=${encodeURIComponent(config.wechat.oauthCallbackUrl)}`
      + `&response_type=code`
      + `&scope=${scope}`
      + `&state=${state}`
      + `#wechat_redirect`;
    return url;
  }

  /**
   * 用code换取access_token和openid
   * @param {string} code - 授权码
   * @returns {object} { access_token, expires_in, refresh_token, openid, scope, unionid? }
   */
  async getAccessTokenByCode(code) {
    try {
      const url = `${WECHAT_API}/sns/oauth2/access_token`
        + `?appid=${config.wechat.appId}`
        + `&secret=${config.wechat.appSecret}`
        + `&code=${code}`
        + `&grant_type=authorization_code`;

      const { data } = await axios.get(url);

      if (data.errcode) {
        logger.error('获取OAuth access_token失败:', data);
        throw new AppError(ErrorCodes.WECHAT_OAUTH_CODE_INVALID);
      }

      return {
        accessToken: data.access_token,
        expiresIn: data.expires_in,
        refreshToken: data.refresh_token,
        openid: data.openid,
        scope: data.scope,
        unionid: data.unionid || null,
      };
    } catch (err) {
      if (err instanceof AppError) throw err;
      logger.error('微信OAuth接口调用失败:', err.message);
      throw new AppError(ErrorCodes.WECHAT_AUTH_FAILED);
    }
  }

  /**
   * 获取用户信息（需要snsapi_userinfo授权）
   * @param {string} accessToken - OAuth access_token
   * @param {string} openid - 用户openid
   * @returns {object} 用户信息
   */
  async getUserInfo(accessToken, openid) {
    try {
      const url = `${WECHAT_API}/sns/userinfo`
        + `?access_token=${accessToken}`
        + `&openid=${openid}`
        + `&lang=zh_CN`;

      const { data } = await axios.get(url);

      if (data.errcode) {
        logger.error('获取用户信息失败:', data);
        throw new AppError(ErrorCodes.WECHAT_AUTH_FAILED);
      }

      return {
        openid: data.openid,
        nickname: data.nickname,
        sex: data.sex,
        province: data.province,
        city: data.city,
        country: data.country,
        headimgurl: data.headimgurl,
        privilege: data.privilege,
        unionid: data.unionid || null,
      };
    } catch (err) {
      if (err instanceof AppError) throw err;
      logger.error('获取微信用户信息失败:', err.message);
      throw new AppError(ErrorCodes.WECHAT_AUTH_FAILED);
    }
  }
}

module.exports = new OAuthService();
