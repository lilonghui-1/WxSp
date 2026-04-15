const path = require('path');

// ========== 必填配置校验 ==========
const REQUIRED_ENV_VARS = [
  'WECHAT_APP_ID',
  'WECHAT_APP_SECRET',
  'JWT_SECRET',
  'DB_USER',
  'DB_PASSWORD',
  'DB_CONNECT_STRING',
  'SERVER_URL',
];

const missingVars = REQUIRED_ENV_VARS.filter(key => !process.env[key]);
if (missingVars.length > 0) {
  console.error(`❌ 缺少必要的环境变量: ${missingVars.join(', ')}`);
  console.error('请复制 .env.example 为 .env 并填写配置');
  if (process.env.NODE_ENV === 'production') {
    process.exit(1);
  } else {
    console.warn('⚠️  开发模式继续运行，但部分功能不可用');
  }
}

// ========== 表名白名单校验（防止SQL注入） ==========
function validateTableName(name) {
  if (!name || !/^[a-zA-Z_][a-zA-Z0-9_]{0,30}$/.test(name)) {
    throw new Error(`无效的表名: ${name}`);
  }
  return name;
}

module.exports = {
  // 微信公众号配置
  wechat: {
    appId: process.env.WECHAT_APP_ID,
    appSecret: process.env.WECHAT_APP_SECRET,
    token: process.env.WECHAT_TOKEN,
    encodingAesKey: process.env.WECHAT_ENCODING_AES_KEY,
    oauthCallbackUrl: `${process.env.SERVER_URL}/api/v1/wechat/callback`,
    subscribeCallbackUrl: `${process.env.SERVER_URL}/api/v1/wechat/subscribe-callback`,
    // Token提前过期时间（秒），避免边界问题
    tokenExpireBuffer: 300,
  },

  // 服务器配置
  server: {
    port: parseInt(process.env.PORT, 10) || 3000,
    env: ['development', 'production', 'test'].includes(process.env.NODE_ENV)
      ? process.env.NODE_ENV
      : 'development',
    serverUrl: process.env.SERVER_URL,
    logLevel: process.env.LOG_LEVEL || undefined,
  },

  // Oracle数据库配置
  database: {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    connectString: process.env.DB_CONNECT_STRING,
    oracleClientLibDir: process.env.ORACLE_CLIENT_LIB_DIR,
    pool: {
      poolMin: 2,
      poolMax: 10,
      poolIncrement: 1,
      poolTimeout: 60,
      poolPingInterval: 60,
      queueTimeout: 10000,
      stmtCacheSize: 50,
    },
  },

  // Redis配置
  redis: {
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: parseInt(process.env.REDIS_PORT, 10) || 6379,
    password: process.env.REDIS_PASSWORD ?? undefined,
    db: parseInt(process.env.REDIS_DB, 10) || 0,
  },

  // JWT配置
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '2h',
    issuer: 'wx-approval-server',
    audience: 'wx-approval-h5',
  },

  // 短信服务配置
  sms: {
    provider: process.env.SMS_PROVIDER || 'aliyun',
    accessKeyId: process.env.SMS_ACCESS_KEY_ID,
    accessKeySecret: process.env.SMS_ACCESS_KEY_SECRET,
    signName: process.env.SMS_SIGN_NAME,
    templateCode: process.env.SMS_TEMPLATE_CODE,
    codeExpire: 300,
    rateLimit: 60,
    dailyLimit: 5,
  },

  // ERP系统配置（表名经过白名单校验）
  erp: {
    userTable: validateTableName(process.env.ERP_USER_TABLE || 'erp_employees'),
    deptTable: validateTableName(process.env.ERP_DEPT_TABLE || 'erp_departments'),
  },
};
