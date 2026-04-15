const oracledb = require('oracledb');
const { getConnection } = require('./pool');
const { logger } = require('../utils/logger');

// 敏感字段列表（日志中脱敏）
const SENSITIVE_FIELDS = ['phone', 'phone_number', 'password', 'token', 'access_token', 'secret'];

/**
 * 脱敏日志中的敏感参数
 * @private
 */
function sanitizeBinds(binds) {
  if (!binds || typeof binds !== 'object') return binds;
  const sanitized = { ...binds };
  for (const key of Object.keys(sanitized)) {
    if (SENSITIVE_FIELDS.some(f => key.toLowerCase().includes(f))) {
      const val = String(sanitized[key] || '');
      sanitized[key] = val.length > 4
        ? val.substring(0, 2) + '****' + val.substring(val.length - 2)
        : '****';
    }
  }
  return sanitized;
}

/**
 * 通用数据库执行方法
 * @param {string} sql - SQL语句
 * @param {object} binds - 绑定参数
 * @param {object} options - 执行选项
 * @returns {object} 执行结果
 */
async function execute(sql, binds = {}, options = {}) {
  let connection;
  try {
    connection = await getConnection();

    const defaultOptions = {
      outFormat: oracledb.OUT_FORMAT_OBJECT,
      autoCommit: true,
      ...options,
    };

    const result = await connection.execute(sql, binds, defaultOptions);
    return result;
  } catch (err) {
    logger.error('SQL执行错误:', { sql, binds: sanitizeBinds(binds), error: err.message });
    throw err;
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch (e) {
        logger.warn('关闭数据库连接失败:', e.message);
      }
    }
  }
}

/**
 * 执行查询（返回行数据）
 */
async function query(sql, binds = {}) {
  const result = await execute(sql, binds);
  return result.rows || [];
}

/**
 * 执行查询（返回单行）
 */
async function queryOne(sql, binds = {}) {
  const result = await execute(sql, binds);
  return result.rows && result.rows[0] ? result.rows[0] : null;
}

/**
 * 执行增删改（返回影响行数）
 */
async function update(sql, binds = {}) {
  const result = await execute(sql, binds);
  return result.rowsAffected || 0;
}

/**
 * 在事务中执行多个操作
 * @param {function} callback - 回调函数，接收 connection 参数
 * @returns {*} callback 的返回值
 */
async function withTransaction(callback) {
  const connection = await getConnection();
  try {
    await connection.execute('BEGIN'); // 显式开启事务（虽然Oracle默认）
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (err) {
    try {
      await connection.rollback();
    } catch (rollbackErr) {
      logger.error('事务回滚失败:', rollbackErr.message);
    }
    throw err;
  } finally {
    try {
      await connection.close();
    } catch (e) {
      logger.warn('关闭数据库连接失败:', e.message);
    }
  }
}

/**
 * 事务内执行SQL（配合 withTransaction 使用）
 * @param {object} connection - 事务连接
 * @param {string} sql
 * @param {object} binds
 * @param {object} options
 */
async function executeInTransaction(connection, sql, binds = {}, options = {}) {
  const defaultOptions = {
    outFormat: oracledb.OUT_FORMAT_OBJECT,
    autoCommit: false, // 事务中不自动提交
    ...options,
  };
  return connection.execute(sql, binds, defaultOptions);
}

/**
 * 分页查询
 * @param {string} sql - 基础SQL（不含分页）
 * @param {object} binds - 绑定参数
 * @param {number} page - 页码（从1开始）
 * @param {number} size - 每页数量（最大100）
 * @returns {object} { total, list, page, size }
 */
async function queryPage(sql, binds = {}, page = 1, size = 10) {
  // 参数校验
  page = Math.max(1, Number(page) || 1);
  size = Math.min(100, Math.max(1, Number(size) || 10));

  const offset = (page - 1) * size;

  // 查询总数
  const countSql = `SELECT COUNT(*) AS TOTAL FROM (${sql})`;
  const countResult = await queryOne(countSql, binds);
  const total = countResult ? Number(countResult.TOTAL) : 0;

  // 分页查询（兼容 Oracle 11g 的 ROWNUM 写法）
  const pageSql = `
    SELECT * FROM (
      SELECT a.*, ROWNUM AS rn FROM (${sql}) a
      WHERE ROWNUM <= :offsetNum + :limitNum
    )
    WHERE rn > :offsetNum
  `;

  const pageBinds = { ...binds, offsetNum: offset, limitNum: size };
  const list = await query(pageSql, pageBinds);

  return {
    total,
    list,
    page,
    size,
    totalPages: Math.ceil(total / size),
  };
}

module.exports = {
  execute, query, queryOne, update, queryPage,
  withTransaction, executeInTransaction,
};
