const config = require('../config');
const { logger } = require('../utils/logger');
const { ErrorCodes, AppError } = require('../utils/response');

/**
 * 短信验证码服务
 * 使用Redis存储验证码（如Redis不可用，可降级到数据库缓存表）
 */
class SmsService {
  constructor() {
    this._redis = null;
  }

  /**
   * 获取Redis连接（延迟初始化）
   */
  async _getRedis() {
    if (!this._redis) {
      try {
        const Redis = require('ioredis');
        this._redis = new Redis({
          host: config.redis.host,
          port: config.redis.port,
          password: config.redis.password || undefined,
          db: config.redis.db,
          retryStrategy: (times) => Math.min(times * 200, 5000),
          maxRetriesPerRequest: 3,
        });
        this._redis.on('error', (err) => {
          logger.error('Redis连接错误:', err.message);
        });
      } catch (err) {
        logger.warn('Redis初始化失败，将使用数据库缓存:', err.message);
        this._redis = null;
      }
    }
    return this._redis;
  }

  /**
   * 发送短信验证码
   * @param {string} phone - 手机号
   */
  async sendVerifyCode(phone) {
    const redis = await this._getRedis();

    // 防刷：同一手机号60秒内只能发一次
    const rateLimitKey = `sms:rate:${phone}`;
    if (redis) {
      const exists = await redis.exists(rateLimitKey);
      if (exists) {
        throw new AppError(ErrorCodes.SMS_RATE_LIMIT);
      }
    }

    // 防刷：同一手机号每天最多5次
    const dailyKey = `sms:daily:${phone}`;
    if (redis) {
      const dailyCount = await redis.incr(dailyKey);
      if (dailyCount === 1) {
        await redis.expire(dailyKey, 86400);
      }
      if (dailyCount > config.sms.dailyLimit) {
        throw new AppError(ErrorCodes.SMS_DAILY_LIMIT);
      }
    }

    // 生成6位验证码
    const code = String(Math.floor(100000 + Math.random() * 900000));

    // 存储验证码
    if (redis) {
      await redis.set(`sms:code:${phone}`, code, 'EX', config.sms.codeExpire);
      await redis.set(rateLimitKey, '1', 'EX', config.sms.rateLimit);
    } else {
      // Redis不可用时的降级方案：存储到数据库
      await this._saveCodeToDb(phone, code);
    }

    // 调用短信服务商API发送
    await this._sendSms(phone, code);

    logger.info(`验证码已发送: ${phone.substring(0, 3)}****${phone.substring(7)}`);
  }

  /**
   * 校验验证码
   * @param {string} phone - 手机号
   * @param {string} code - 验证码
   * @returns {boolean}
   */
  async verifyCode(phone, code) {
    const redis = await this._getRedis();
    let storedCode = null;

    if (redis) {
      storedCode = await redis.get(`sms:code:${phone}`);
    } else {
      storedCode = await this._getCodeFromDb(phone);
    }

    if (!storedCode) {
      throw new AppError(ErrorCodes.SMS_CODE_EXPIRED);
    }

    if (storedCode !== code) {
      throw new AppError(ErrorCodes.SMS_CODE_INVALID);
    }

    // 验证成功后立即删除
    if (redis) {
      await redis.del(`sms:code:${phone}`);
    } else {
      await this._deleteCodeFromDb(phone);
    }

    return true;
  }

  /**
   * 调用短信服务商API
   * @private
   */
  async _sendSms(phone, code) {
    // TODO: 根据实际短信服务商实现
    // 示例：阿里云短信
    // const Core = require('@alicloud/pop-core');
    // const client = new Core({...});
    // await client.request('SendSms', {...});

    // 开发环境直接打印验证码
    if (config.server.env === 'development') {
      logger.info(`【开发模式】验证码: ${code}, 手机号: ${phone}`);
      return;
    }

    logger.info(`短信已发送至 ${phone.substring(0, 3)}****${phone.substring(7)}`);
  }

  /**
   * 降级：存储验证码到数据库
   * @private
   */
  async _saveCodeToDb(phone, code) {
    const { update } = require('../db/dao');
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
    await update(sql, {
      key: `sms:code:${phone}`,
      value: code,
      expire_seconds: config.sms.codeExpire,
    });
  }

  /**
   * 降级：从数据库获取验证码
   * @private
   */
  async _getCodeFromDb(phone) {
    const { query } = require('../db/dao');
    const rows = await query(
      `SELECT cache_value FROM wx_token_cache WHERE cache_key = :key AND expire_time > SYSDATE`,
      { key: `sms:code:${phone}` }
    );
    return rows && rows.length > 0 ? rows[0].CACHE_VALUE : null;
  }

  /**
   * 降级：从数据库删除验证码
   * @private
   */
  async _deleteCodeFromDb(phone) {
    const { update } = require('../db/dao');
    await update(
      `DELETE FROM wx_token_cache WHERE cache_key = :key`,
      { key: `sms:code:${phone}` }
    );
  }
}

module.exports = new SmsService();
