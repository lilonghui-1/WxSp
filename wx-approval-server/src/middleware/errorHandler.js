const { logger } = require('./logger');
const { error, ErrorCodes } = require('./response');

/**
 * 全局错误处理中间件
 */
function errorHandler(err, req, res, next) {
  // 已知的业务错误
  if (err.code && err.statusCode) {
    logger.warn(`业务错误 [${err.code}]: ${err.message}`, {
      url: req.originalUrl,
      method: req.method,
    });
    return error(res, err.code, err.message, err.statusCode);
  }

  // JWT验证错误
  if (err.name === 'UnauthorizedError') {
    return error(res, ErrorCodes.UNAUTHORIZED.code, ErrorCodes.UNAUTHORIZED.message, 401);
  }

  if (err.name === 'TokenExpiredError') {
    return error(res, ErrorCodes.TOKEN_EXPIRED.code, ErrorCodes.TOKEN_EXPIRED.message, 401);
  }

  // Oracle数据库错误
  if (err.errorNum) {
    logger.error(`Oracle数据库错误 [ORA-${err.errorNum}]: ${err.message}`);
    return error(res, ErrorCodes.SERVER_ERROR.code, '数据库操作失败', 500);
  }

  // 未知错误
  logger.error('未捕获异常:', err);
  return error(res, ErrorCodes.SERVER_ERROR.code, ErrorCodes.SERVER_ERROR.message, 500);
}

/**
 * 404处理中间件
 */
function notFoundHandler(req, res) {
  return error(res, ErrorCodes.NOT_FOUND.code, `接口不存在: ${req.originalUrl}`, 404);
}

module.exports = { errorHandler, notFoundHandler };
