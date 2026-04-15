# 微信公众号H5审批应用

## 项目说明

将ERP系统中的采购审批流程外置到微信公众号H5应用，实现移动办公审批。

## 项目结构

```
├── wx-approval-server/          # Node.js后端服务
│   ├── src/
│   │   ├── app.js              # 应用入口
│   │   ├── config/             # 配置文件
│   │   ├── routes/             # 路由（auth/approval/wechat）
│   │   ├── services/           # 业务服务
│   │   │   ├── wechat/         # 微信服务（OAuth/Token/JS-SDK）
│   │   │   ├── approval/       # 审批引擎和处理器
│   │   │   ├── sms.js          # 短信验证码服务
│   │   │   ├── notification.js # 通知推送服务
│   │   │   └── userBinding.js  # 用户绑定服务
│   │   ├── db/                 # 数据库层
│   │   │   ├── pool.js         # Oracle连接池
│   │   │   ├── dao.js          # 通用DAO
│   │   │   └── init.sql        # 数据库初始化脚本
│   │   ├── middleware/          # 中间件
│   │   └── utils/              # 工具函数
│   ├── deploy/                 # 部署配置
│   │   ├── nginx.conf          # Nginx配置
│   │   └── deploy.sh           # 部署脚本
│   ├── ecosystem.config.js     # PM2配置
│   └── package.json
│
├── wx-approval-h5/             # Vue 3前端
│   ├── src/
│   │   ├── api/                # API接口
│   │   ├── components/         # 组件
│   │   ├── composables/        # 组合式函数
│   │   ├── router/             # 路由
│   │   ├── stores/             # 状态管理
│   │   ├── views/              # 页面
│   │   └── styles/             # 全局样式
│   └── package.json
│
└── .trae/documents/             # 实施计划文档
```

## 快速开始

### 环境要求

- Node.js >= 16
- Oracle 11g 数据库
- Oracle Instant Client 19.x
- Redis（推荐）
- 已认证的微信服务号

### 后端部署

```bash
cd wx-approval-server

# 1. 安装依赖
npm install

# 2. 配置环境变量
cp .env.example .env
# 编辑 .env 填入实际的配置信息

# 3. 初始化数据库
# 在Oracle中执行 src/db/init.sql

# 4. 启动开发服务
npm run dev

# 5. 生产部署
pm2 start ecosystem.config.js --env production
```

### 前端部署

```bash
cd wx-approval-h5

# 1. 安装依赖
npm install

# 2. 开发模式
npm run dev

# 3. 构建生产版本
npm run build
# 将 dist/ 目录部署到Nginx
```

### 一键部署

```bash
# 在项目根目录执行
chmod +x wx-approval-server/deploy/deploy.sh
./wx-approval-server/deploy/deploy.sh
```

## 微信公众号配置

在微信公众平台后台需要配置：

1. **JS接口安全域名**: `wx.company.com`
2. **网页授权域名**: `wx.company.com`
3. **业务域名**: `wx.company.com`
4. **OAuth回调URL**: `https://wx.company.com/api/v1/wechat/callback`

## 重要说明

1. **模板消息已下线**: 微信已下线模板消息接口，本应用使用「订阅通知」+「客服消息」替代方案
2. **Oracle 11g必须使用Thick模式**: 需要安装Oracle Instant Client
3. **手机号获取**: 微信公众号无法直接获取手机号，需通过短信验证码绑定
4. **ERP表结构**: 采购审批Handler中的SQL需要根据实际ERP表结构调整

## 扩展新的审批类型

在 `src/services/approval/handlers/` 下创建新的Handler，实现以下方法：

```javascript
class NewApprovalHandler {
  name = '新审批类型'
  type = 'new_type'
  async getPendingList(userId, page, size, filters) { /* ... */ }
  async getDetail(userId, orderId) { /* ... */ }
  async process(userId, orderId, action, comment, extra) { /* ... */ }
  async getHistory(userId, page, size) { /* ... */ }
  async getMyApplications(userId, page, size) { /* ... */ }
}
```

然后在 `src/routes/approval.js` 中注册：

```javascript
const newHandler = require('../services/approval/handlers/newType')
engine.registerHandler('new_type', newHandler)
```
