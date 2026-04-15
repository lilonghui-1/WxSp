const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const { v4: uuidv4 } = require('uuid');
const config = require('./config');
const { logger } = require('./utils/logger');
const { httpLogger } = require('./utils/logger');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const { apiLimiter } = require('./middleware/rateLimit');
const { createPool, closePool } = require('./db/pool');

// 导入路由
const authRoutes = require('./routes/auth');
const approvalRoutes = require('./routes/approval');
const wechatRoutes = require('./routes/wechat');

const app = express();

// ========== 信任代理（Nginx部署必须） ==========
app.set('trust proxy', 1);

// ========== 安全中间件 ==========
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "https://*.weixin.qq.com"],
    },
  },
  crossOriginEmbedderPolicy: false,
}));

app.use(cors({
  origin: config.server.serverUrl,
  credentials: true,
}));

// ========== 解析中间件 ==========
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ========== 请求ID中间件 ==========
app.use((req, res, next) => {
  req.id = uuidv4();
  res.setHeader('X-Request-Id', req.id);
  next();
});

// ========== 日志 ==========
app.use(httpLogger);

// ========== 全局限流 ==========
app.use('/api/', apiLimiter);

// ========== API路由 ==========
app.use('/api/v1/wechat', wechatRoutes);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/approval', approvalRoutes);

// ========== 健康检查 ==========
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ========== 404处理 ==========
app.use(notFoundHandler);

// ========== 全局错误处理 ==========
app.use(errorHandler);

// ========== 全局未捕获异常处理 ==========
process.on('unhandledRejection', (reason, promise) => {
  logger.error('未处理的Promise拒绝:', { reason: reason?.message || reason });
});

process.on('uncaughtException', (err) => {
  logger.error('未捕获的异常:', { error: err.message, stack: err.stack });
  // 给当前请求一个机会完成响应后退出
  setTimeout(() => {
    process.exit(1);
  }, 1000);
});

// ========== 优雅关闭 ==========
async function gracefulShutdown(signal) {
  logger.info(`收到 ${signal} 信号，开始优雅关闭...`);

  const server = app.get('server');
  if (server) {
    server.close(() => {
      logger.info('HTTP服务器已停止接收新请求');
    });
  }

  try {
    await closePool();
    logger.info('数据库连接池已关闭');
  } catch (err) {
    logger.error('关闭连接池时出错:', err.message);
  }

  logger.info('优雅关闭完成');
  process.exit(0);
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// ========== 启动服务 ==========
async function start() {
  try {
    // 启动时预创建连接池，暴露配置错误
    await createPool();
    logger.info('数据库连接池初始化成功');

    const PORT = config.server.port;
    const server = app.listen(PORT, () => {
      logger.info(`审批服务启动成功，端口: ${PORT}，环境: ${config.server.env}`);
    });

    app.set('server', server);
  } catch (err) {
    logger.error('服务启动失败:', err.message);
    process.exit(1);
  }
}

start();

module.exports = app;
