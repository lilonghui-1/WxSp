const oracledb = require('oracledb');
const config = require('../config');
const { logger } = require('../utils/logger');

let pool = null;
let initPromise = null;

/**
 * 初始化Oracle连接（Thick模式）
 * 必须在任何数据库操作之前调用
 */
function initOracleClient() {
  if (config.database.oracleClientLibDir) {
    try {
      oracledb.initOracleClient({
        libDir: config.database.oracleClientLibDir,
      });
      logger.info('Oracle Thick 模式初始化成功');
    } catch (err) {
      logger.error('Oracle Thick 模式初始化失败:', err.message);
      throw err;
    }
  } else {
    logger.warn('未配置 ORACLE_CLIENT_LIB_DIR，将尝试使用 Thin 模式（不支持 Oracle 11g）');
  }
}

/**
 * 创建连接池
 */
async function createPool() {
  try {
    initOracleClient();

    pool = await oracledb.createPool({
      user: config.database.user,
      password: config.database.password,
      connectString: config.database.connectString,
      poolAlias: 'erpPool',
      ...config.database.pool,
    });

    // 监听连接池错误事件
    pool.on('error', (err) => {
      logger.error('Oracle 连接池错误:', err.message);
    });

    logger.info('Oracle 连接池创建成功');
    return pool;
  } catch (err) {
    logger.error('Oracle 连接池创建失败:', err.message);
    throw err;
  }
}

/**
 * 获取连接（线程安全，防止竞态条件）
 */
async function getConnection() {
  if (!pool) {
    if (!initPromise) {
      initPromise = createPool().finally(() => { initPromise = null; });
    }
    await initPromise;
  }
  return pool.getConnection();
}

/**
 * 关闭连接池
 */
async function closePool() {
  if (pool) {
    try {
      await pool.close(10); // 等待10秒让进行中的查询完成
      logger.info('Oracle 连接池已关闭');
    } catch (err) {
      logger.error('关闭连接池失败:', err.message);
    }
    pool = null;
  }
}

module.exports = { createPool, getConnection, closePool, initOracleClient };
