const axios = require('axios');
const config = require('../../config');
const { logger } = require('../../utils/logger');
const { ErrorCodes, AppError } = require('../../utils/response');
const { query, update } = require('../../db/dao');

const WECHAT_API = 'https://api.weixin.qq.com';

// Token缓存键名
const CACHE_KEY_ACCESS_TOKEN = 'wx:access_token';
const CACHE_KEY_JSAPI_TICKET = 'wx:jsapi_ticket';

/**
 * 微信全局Token管理服务
 * 负责获取和缓存 access_token 和 jsapi_ticket
 */
class TokenService {
  /**
   * 获取全局access_token
   * 优先从缓存获取，过期则重新请求
   * @returns {string} access_token
   */
  async getAccessToken() {
    // 先尝试从数据库缓存获取
    const cached = await this._getFromCache(CACHE_KEY_ACCESS_TOKEN);
    if (cached) {
      return cached;
    }

    // 请求微信接口获取新的access_token
    try {
      const url = `${WECHAT_API}/cgi-bin/token`
        + `?grant_type=client_credential`
        + `&appid=${config.wechat.appId}`
        + `&secret=${config.wechat.appSecret}`;

      const { data } = await axios.get(url);

      if (data.errcode) {
        logger.error('获取access_token失败:', data);
        throw new AppError(ErrorCodes.WECHAT_TOKEN_FAILED);
      }

      const accessToken = data.access_token;
      const expiresIn = data.expires_in; // 通常7200秒

      // 缓存到数据库（提前5分钟过期）
      await this._saveToCache(CACHE_KEY_ACCESS_TOKEN, accessToken, expiresIn - 300);

      logger.info('access_token获取成功并已缓存');
      return accessToken;
    } catch (err) {
      if (err instanceof AppError) throw err;
      logger.error('获取access_token异常:', err.message);
      throw new AppError(ErrorCodes.WECHAT_TOKEN_FAILED);
    }
  }

  /**
   * 获取jsapi_ticket
   * 优先从缓存获取，过期则重新请求
   * @returns {string} jsapi_ticket
   */
  async getJsApiTicket() {
    // 先尝试从数据库缓存获取
    const cached = await this._getFromCache(CACHE_KEY_JSAPI_TICKET);
    if (cached) {
      return cached;
    }

    // 先获取access_token
    const accessToken = await this.getAccessToken();

    try {
      const url = `${WECHAT_API}/cgi-bin/ticket/getticket`
        + `?access_token=${accessToken}`
        + `&type=jsapi`;

      const { data } = await axios.get(url);

      if (data.errcode !== 0) {
        logger.error('获取jsapi_ticket失败:', data);
        throw new AppError(ErrorCodes.WECHAT_TOKEN_FAILED);
      }

      const ticket = data.ticket;
      const expiresIn = data.expires_in; // 通常7200秒

      // 缓存到数据库（提前5分钟过期）
      await this._saveToCache(CACHE_KEY_JSAPI_TICKET, ticket, expiresIn - 300);

      logger.info('jsapi_ticket获取成功并已缓存');
      return ticket;
    } catch (err) {
      if (err instanceof AppError) throw err;
      logger.error('获取jsapi_ticket异常:', err.message);
      throw new AppError(ErrorCodes.WECHAT_TOKEN_FAILED);
    }
  }

  /**
   * 从数据库缓存获取值
   * @private
   */
  async _getFromCache(key) {
    try {
      const row = await query(
        `SELECT cache_value, expire_time FROM wx_token_cache WHERE cache_key = :key AND expire_time > SYSDATE`,
        { key }
      );
      if (row && row.length > 0) {
        return row[0].CACHE_VALUE;
      }
      return null;
    } catch (err) {
      logger.warn('读取缓存失败:', err.message);
      return null;
    }
  }

  /**
   * 保存值到数据库缓存
   * @private
   */
  async _saveToCache(key, value, expireSeconds) {
    try {
      // 使用 MERGE 实现 upsert
      const sql = `
        MERGE INTO wx_token_cache t
        USING (SELECT :key AS cache_key FROM DUAL) s
        ON (t.cache_key = s.cache_key)
        WHEN MATCHED THEN
          UPDATE SET cache_value = :value, expire_time = SYSDATE + :expire_seconds / 86400
        WHEN NOT MATCHED THEN
          INSERT (cache_key, cache_value, expire_time)
          VALUES (:key, :value, SYSDATE + :expire_seconds / 86400)
      `;
      await update(sql, { key, value, expire_seconds: expireSeconds });
    } catch (err) {
      logger.warn('写入缓存失败:', err.message);
    }
  }
}

module.exports = new TokenService();
