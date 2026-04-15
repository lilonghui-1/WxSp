const { logger } = require('./logger');

/**
 * 统一响应格式
 */
function success(res, data = null, message = 'success') {
  return res.json({
    code: 0,
    message,
    data,
  });
}

function error(res, code = -1, message = '操作失败', statusCode = 400) {
  return res.status(statusCode).json({
    code,
    message,
    data: null,
  });
}

/**
 * 业务错误码定义
 */
const ErrorCodes = {
  // 通用错误 1xxx
  UNKNOWN: { code: 1000, message: '未知错误' },
  NOT_FOUND: { code: 1001, message: '资源不存在' },
  PARAM_INVALID: { code: 1002, message: '参数无效' },
  SERVER_ERROR: { code: 1003, message: '服务器内部错误' },

  // 认证错误 2xxx
  UNAUTHORIZED: { code: 2000, message: '未登录' },
  TOKEN_EXPIRED: { code: 2001, message: '登录已过期' },
  FORBIDDEN: { code: 2002, message: '无权限' },

  // 微信相关 3xxx
  WECHAT_AUTH_FAILED: { code: 3000, message: '微信授权失败' },
  WECHAT_OAUTH_CODE_INVALID: { code: 3001, message: '授权码无效或已过期' },
  WECHAT_TOKEN_FAILED: { code: 3002, message: '获取微信Token失败' },

  // 短信相关 4xxx
  SMS_SEND_FAILED: { code: 4000, message: '短信发送失败' },
  SMS_CODE_EXPIRED: { code: 4001, message: '验证码已过期' },
  SMS_CODE_INVALID: { code: 4002, message: '验证码错误' },
  SMS_RATE_LIMIT: { code: 4003, message: '发送过于频繁，请稍后重试' },
  SMS_DAILY_LIMIT: { code: 4004, message: '今日发送次数已达上限' },

  // 用户绑定 5xxx
  PHONE_NOT_REGISTERED: { code: 5000, message: '该手机号未在ERP系统中注册' },
  PHONE_ALREADY_BOUND: { code: 5001, message: '该手机号已绑定其他微信账号' },

  // 审批相关 6xxx
  APPROVAL_NOT_FOUND: { code: 6000, message: '审批单不存在' },
  APPROVAL_ALREADY_PROCESSED: { code: 6001, message: '该审批单已处理' },
  APPROVAL_NO_PERMISSION: { code: 6002, message: '无审批权限' },
};

class AppError extends Error {
  constructor(errorDef, statusCode = 400) {
    super(errorDef.message);
    this.code = errorDef.code;
    this.statusCode = statusCode;
  }
}

module.exports = { success, error, ErrorCodes, AppError };
