const rateLimit = require('express-rate-limit');

/**
 * 短信验证码接口限流
 * 同一IP每分钟最多5次请求
 */
const smsLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  message: {
    code: 4003,
    message: '操作过于频繁，请稍后重试',
    data: null,
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * 通用API限流
 * 同一IP每分钟最多100次请求
 */
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  message: {
    code: 1003,
    message: '请求过于频繁，请稍后重试',
    data: null,
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * 审批操作限流
 * 同一IP每分钟最多20次请求
 */
const approvalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: {
    code: 1003,
    message: '操作过于频繁，请稍后重试',
    data: null,
  },
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = { smsLimiter, apiLimiter, approvalLimiter };
