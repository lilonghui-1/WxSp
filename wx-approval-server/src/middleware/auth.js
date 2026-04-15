const jwt = require('jsonwebtoken');
const config = require('../config');
const { ErrorCodes, AppError } = require('../utils/response');
const { logger } = require('../utils/logger');

/**
 * 生成JWT Token
 * @param {object} userInfo - 用户信息
 * @returns {string} JWT Token
 */
function generateToken(userInfo) {
  const payload = {
    openid: userInfo.openid,
    phone: userInfo.phone,
    erpUserId: userInfo.erpUserId,
    role: userInfo.role, // approver / requester / both
    nickname: userInfo.nickname || '',
  };

  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  });
}

/**
 * 验证JWT Token
 * @param {string} token - JWT Token
 * @returns {object} 解码后的用户信息
 */
function verifyToken(token) {
  try {
    return jwt.verify(token, config.jwt.secret);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new AppError(ErrorCodes.TOKEN_EXPIRED, 401);
    }
    throw new AppError(ErrorCodes.UNAUTHORIZED, 401);
  }
}

/**
 * JWT鉴权中间件
 * 从Cookie或Authorization Header中提取Token并验证
 */
function authMiddleware(req, res, next) {
  // 优先从Cookie获取
  let token = req.cookies && req.cookies['wx_token'];

  // 其次从Authorization Header获取
  if (!token && req.headers.authorization) {
    const parts = req.headers.authorization.split(' ');
    if (parts.length === 2 && parts[0] === 'Bearer') {
      token = parts[1];
    }
  }

  if (!token) {
    return res.status(401).json({
      code: ErrorCodes.UNAUTHORIZED.code,
      message: ErrorCodes.UNAUTHORIZED.message,
      data: null,
    });
  }

  try {
    const decoded = verifyToken(token);
    req.user = decoded;
    next();
  } catch (err) {
    if (err.code && err.statusCode) {
      return res.status(err.statusCode).json({
        code: err.code,
        message: err.message,
        data: null,
      });
    }
    return res.status(401).json({
      code: ErrorCodes.UNAUTHORIZED.code,
      message: ErrorCodes.UNAUTHORIZED.message,
      data: null,
    });
  }
}

/**
 * 审批权限中间件
 * 要求用户具有审批权限（role为approver或both）
 */
function approverMiddleware(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      code: ErrorCodes.UNAUTHORIZED.code,
      message: ErrorCodes.UNAUTHORIZED.message,
      data: null,
    });
  }

  if (req.user.role !== 'approver' && req.user.role !== 'both') {
    return res.status(403).json({
      code: ErrorCodes.FORBIDDEN.code,
      message: ErrorCodes.FORBIDDEN.message,
      data: null,
    });
  }

  next();
}

/**
 * 可选鉴权中间件
 * 如果有Token则解析用户信息，没有也不拦截
 */
function optionalAuthMiddleware(req, res, next) {
  let token = req.cookies && req.cookies['wx_token'];
  if (!token && req.headers.authorization) {
    const parts = req.headers.authorization.split(' ');
    if (parts.length === 2 && parts[0] === 'Bearer') {
      token = parts[1];
    }
  }

  if (token) {
    try {
      const decoded = verifyToken(token);
      req.user = decoded;
    } catch (err) {
      // 可选鉴权，验证失败也不拦截
      req.user = null;
    }
  }

  next();
}

module.exports = {
  generateToken,
  verifyToken,
  authMiddleware,
  approverMiddleware,
  optionalAuthMiddleware,
};
