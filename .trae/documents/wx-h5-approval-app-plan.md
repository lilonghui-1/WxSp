# 微信公众号H5采购审批移动应用 — 实施计划

## 一、项目概述

### 1.1 项目背景
现有ERP系统为B/S架构，不适合移动办公场景。需要将ERP中的采购审批流程外置到移动端，开发HTML5应用挂载到微信公众号上，实现随时随地的审批操作。

### 1.2 项目目标
- 将ERP采购审批流程外置到微信公众号H5应用
- 实现微信OAuth登录 + 手机号绑定权限校验
- 实现审批消息的实时推送通知
- 架构具备可扩展性，支持后续添加其他审批类型

### 1.3 技术选型

| 层级 | 技术方案 | 说明 |
|------|---------|------|
| 前端 | Vue 3 + Vant 4 + Vite | 移动端SPA，微信H5生态成熟 |
| 后端 | Node.js (Express/Koa) | 用户指定技术栈 |
| 数据库 | Oracle 11g (现有) | 通过 node-oracledb Thick模式连接 |
| 缓存 | Redis | Token缓存、验证码存储、会话管理 |
| 部署 | Nginx + PM2 | 反向代理 + 进程管理，与现有Tomcat并行 |
| 消息推送 | 微信订阅通知 + 客服消息 | 模板消息已下线，需使用替代方案 |

---

## 二、关键发现与决策

### 2.1 微信模板消息已下线（重大变更）
微信平台自2023年10月起已全面下线「模板消息」接口。**替代方案：**
- **主方案**：微信「订阅通知」— 用户在H5页面主动点击订阅组件授权后可推送
- **辅助方案**：一次性订阅消息 — 引导用户打开授权URL确认
- **兜底方案**：客服消息 — 用户48小时内与公众号有过互动时可推送

### 2.2 微信公众号无法直接获取手机号
手机号获取仅限微信小程序。**解决方案：** 用户主动输入手机号 + 短信验证码绑定，将手机号与微信openid关联存储。

### 2.3 Node.js连接Oracle 11g必须使用Thick模式
`node-oracledb`的Thin模式不支持Oracle 11g，必须安装Oracle Instant Client并启用Thick模式。

### 2.4 Tomcat与Node.js的部署关系
Node.js不能运行在Tomcat上。**采用Nginx统一入口**，根据URL路径将请求分发到Node.js（审批H5）和Tomcat（现有ERP），两者并行运行。

---

## 三、系统架构

```
                          ┌─────────────────────────────────────────┐
                          │              微信客户端                   │
                          │         (微信公众号内嵌H5)                │
                          └──────────────┬──────────────────────────┘
                                         │ HTTPS
                                         ▼
┌────────────────────────────────────────────────────────────────────────┐
│                           Nginx 反向代理                                │
│  - SSL证书终止 | 静态资源服务 | URL路由分发                              │
│  - /api/*  →  Node.js (端口3000)                                       │
│  - /erp/*  →  现有 Tomcat (端口8080)                                    │
└──────────┬─────────────────────────────┬──────────────────────────────┘
           │                             │
           ▼                             ▼
┌──────────────────────┐    ┌──────────────────────────┐
│   Node.js 后端服务    │    │   现有 Tomcat (ERP系统)    │
│   (PM2 进程管理)      │    │   (保持不变)               │
│   端口: 3000          │    │   端口: 8080              │
│                      │    │                          │
│  - 微信OAuth授权      │    │  - 现有ERP业务逻辑        │
│  - JS-SDK签名         │    │  - 现有Oracle连接         │
│  - 审批API            │    │                          │
│  - 消息推送           │    └──────────┬───────────────┘
│  - 短信验证码         │               │
│  - Oracle 11g连接     │               │
└──────────┬───────────┘               │
           │                           │
           ▼                           ▼
┌──────────────────────────────────────────────────────┐
│                  Oracle 11g 数据库                     │
│                                                      │
│  现有ERP表 (只读查询)          新增移动端表              │
│  - 采购订单表等              - wx_user_binding         │
│                            - wx_subscribe_record     │
│                            - wx_approval_log         │
│                            - wx_token_cache          │
└──────────────────────────────────────────────────────┘
```

**架构原则：**
1. **读写分离**：Node.js对现有ERP表以只读查询为主，审批状态回写通过更新特定状态字段实现
2. **独立数据表**：所有微信相关数据使用新增表，不修改现有ERP表结构
3. **可扩展引擎**：审批流程抽象为通用引擎，通过配置驱动支持多种审批类型

---

## 四、数据库设计

### 4.1 新增表

```sql
-- 微信用户绑定表
CREATE TABLE wx_user_binding (
  id            NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  openid        VARCHAR2(64)  NOT NULL,
  unionid       VARCHAR2(64),
  phone_number  VARCHAR2(20)  NOT NULL,
  erp_user_id   VARCHAR2(50),
  nickname      VARCHAR2(100),
  avatar_url    VARCHAR2(500),
  bind_time     DATE          DEFAULT SYSDATE,
  last_login    DATE          DEFAULT SYSDATE,
  status        CHAR(1)       DEFAULT '1',
  CONSTRAINT uk_wx_openid UNIQUE (openid),
  CONSTRAINT uk_wx_phone UNIQUE (phone_number)
);

-- 微信订阅记录表
CREATE TABLE wx_subscribe_record (
  id             NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  openid         VARCHAR2(64)  NOT NULL,
  template_id    VARCHAR2(100) NOT NULL,
  scene          NUMBER,
  subscribe_time DATE          DEFAULT SYSDATE,
  used_time      DATE,
  status         CHAR(1)       DEFAULT '0',
  action         VARCHAR2(20)
);

-- 审批操作日志表
CREATE TABLE wx_approval_log (
  id          NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id    VARCHAR2(50)  NOT NULL,
  openid      VARCHAR2(64)  NOT NULL,
  action      VARCHAR2(20)  NOT NULL,
  comment     VARCHAR2(500),
  ip_address  VARCHAR2(50),
  create_time DATE          DEFAULT SYSDATE
);

-- Token缓存表（也可用Redis替代）
CREATE TABLE wx_token_cache (
  cache_key   VARCHAR2(100) PRIMARY KEY,
  cache_value VARCHAR2(2000) NOT NULL,
  expire_time DATE          NOT NULL
);
```

### 4.2 Oracle连接配置要点
- 使用 `node-oracledb` Thick模式（需安装Oracle Instant Client）
- 连接池配置：poolMin=2, poolMax=10, poolPingInterval=60s
- 使用参数化查询防止SQL注入
- 数据库账户使用最小权限原则

---

## 五、API设计

### 5.1 接口总览

```
认证相关:
  GET  /api/v1/wechat/auth              → 发起微信授权
  GET  /api/v1/wechat/callback          → 微信授权回调
  POST /api/v1/wechat/bind-phone        → 绑定手机号
  POST /api/v1/wechat/send-sms          → 发送短信验证码
  GET  /api/v1/wechat/user-info         → 获取当前用户信息

审批相关:
  GET  /api/v1/approval/pending         → 待审批列表（分页）
  GET  /api/v1/approval/detail/:id      → 审批详情
  POST /api/v1/approval/process         → 提交审批操作
  GET  /api/v1/approval/history         → 已审批历史
  GET  /api/v1/approval/mine            → 我提交的申请

微信服务:
  GET  /api/v1/wechat/js-sdk-config     → JS-SDK签名参数
  POST /api/v1/wechat/subscribe-callback → 订阅通知回调
```

### 5.2 核心接口说明

**手机号绑定** `POST /api/v1/wechat/bind-phone`
- 请求：`{ phone, code }`
- 验证短信验证码 → 查询ERP员工表匹配 → 写入绑定关系 → 生成JWT

**审批操作** `POST /api/v1/approval/process`
- 请求：`{ orderId, action(approve/reject), comment, signatureImage? }`
- 校验权限 → 更新ERP审批状态 → 记录操作日志 → 发送通知

---

## 六、微信集成方案

### 6.1 OAuth 2.0 授权流程
1. 用户打开H5 → 后端构造授权URL → 302重定向到微信
2. 用户同意授权 → 微信回调携带code → 后端用code换取openid
3. 查询绑定表：已绑定则直接进入应用，未绑定则跳转手机号绑定页
4. 采用两阶段策略：先用 `snsapi_base` 静默授权，未绑定再用 `snsapi_userinfo`

### 6.2 JS-SDK配置
- 后端获取access_token → 获取jsapi_ticket → 生成SHA1签名
- 前端 `wx.config()` 注入配置
- SPA路由变化时需重新获取签名

### 6.3 消息推送策略
```
审批提交时：
  1. 检查审批人是否已订阅通知 → 已订阅则直接发送
  2. 未订阅 → 发送客服消息（若在48小时窗口内）
  3. 都不行 → 审批人下次打开H5时引导订阅

审批结果通知：
  1. 优先使用订阅通知
  2. 兜底使用客服消息
```

---

## 七、前端设计

### 7.1 技术栈
- Vue 3 + Vite + Vant 4 + Pinia + Vue Router 4
- 移动端适配：postcss-px-to-viewport
- HTTP：Axios封装

### 7.2 页面清单
| 页面 | 功能 |
|------|------|
| Login.vue | 手机号绑定页（首次使用） |
| Home.vue | 首页（待办/已办/我的申请入口） |
| PendingList.vue | 待审批列表（分页、筛选） |
| ApprovalDetail.vue | 审批详情（明细、审批操作） |
| HistoryList.vue | 已审批历史 |
| MyApplications.vue | 我提交的申请 |
| SubscribeGuide.vue | 订阅通知引导页 |

### 7.3 关键组件
- ApprovalCard：审批卡片（列表项）
- SignaturePad：手写签名（审批时可选）
- AmountDisplay：金额展示
- EmptyState：空状态提示

---

## 八、后端项目结构

```
wx-approval-server/
├── src/
│   ├── app.js                  # 应用入口
│   ├── config/                 # 配置（微信/数据库/短信）
│   ├── routes/                 # 路由（auth/approval/wechat）
│   ├── controllers/            # 控制器
│   ├── services/
│   │   ├── wechat/             # 微信服务（OAuth/Token/JS-SDK/订阅）
│   │   ├── approval/
│   │   │   ├── engine.js       # 审批引擎（可扩展）
│   │   │   └── handlers/
│   │   │       └── purchase.js # 采购审批处理器
│   │   ├── sms.js              # 短信服务
│   │   └── notification.js     # 通知调度
│   ├── db/                     # 数据库层（连接池/DAO/SQL）
│   ├── middleware/             # 中间件（鉴权/限流/错误处理）
│   └── utils/                  # 工具函数
├── ecosystem.config.js         # PM2配置
└── package.json
```

---

## 九、安全措施

| 安全领域 | 措施 |
|----------|------|
| 传输安全 | 全站HTTPS |
| 认证安全 | JWT Token设置为HttpOnly Cookie |
| CSRF防护 | JWT + SameSite Cookie + state参数校验 |
| SQL注入 | 参数化查询（绑定变量），禁止拼接SQL |
| 接口限流 | 短信验证码接口IP+手机号双维度限流 |
| 数据库安全 | 最小权限账户，仅授予必要表的SELECT/UPDATE |
| Token安全 | access_token/jsapi_ticket仅存储在服务端 |
| 敏感数据 | 手机号脱敏显示 |
| 日志审计 | 所有审批操作记录操作人、时间、IP |

---

## 十、部署方案

### 10.1 部署架构
- **Nginx**：统一入口（端口80/443），SSL终止，静态资源服务，URL路由分发
- **Node.js + PM2**：审批后端服务（端口3000），集群模式2实例
- **Tomcat**：现有ERP系统（端口8080），保持不变
- **Redis**：Token缓存、验证码存储
- **Oracle 11g**：数据库（端口1521）

### 10.2 Nginx路由规则
- `/` → H5前端静态文件（Vue SPA）
- `/api/*`、`/wechat/*` → Node.js后端
- `/erp/*` → 现有Tomcat

---

## 十一、实施步骤

### 阶段一：基础设施搭建
1. 搭建Node.js开发环境，安装oracledb并配置Oracle Instant Client（Thick模式）
2. 验证Oracle 11g连接和连接池配置
3. 搭建Express/Koa项目骨架，配置中间件
4. 在Oracle中创建新增表（wx_user_binding等4张表）

### 阶段二：微信基础集成
5. 配置微信公众号后台（JS接口安全域名、网页授权域名）
6. 实现OAuth 2.0授权流程（snsapi_base + snsapi_userinfo两阶段）
7. 实现JS-SDK签名服务
8. 实现access_token和jsapi_ticket的缓存管理

### 阶段三：用户认证体系
9. 实现短信验证码发送与校验（含防刷策略）
10. 实现手机号绑定流程（验证码 → ERP员工匹配 → 写入绑定关系）
11. 实现JWT会话管理与鉴权中间件

### 阶段四：审批核心功能
12. 实现审批引擎框架（可扩展的Handler注册机制）
13. 实现采购审批Handler（待办列表、详情查询、审批操作）
14. 实现审批API接口与操作日志记录

### 阶段五：消息通知
15. 开通订阅通知功能，选用审批通知模板
16. 实现订阅通知发送服务
17. 实现一次性订阅消息引导流程
18. 实现客服消息兜底推送

### 阶段六：前端开发
19. 搭建Vue 3 + Vant项目骨架
20. 实现登录/手机号绑定页面
21. 实现首页、待审批列表、审批详情页面
22. 实现审批操作（通过/驳回/手写签名）
23. 实现订阅通知引导组件
24. 移动端屏幕适配与测试

### 阶段七：部署上线
25. 配置Nginx反向代理和SSL证书
26. 配置PM2进程管理
27. 前端构建打包部署
28. 微信公众号配置回调URL
29. 全链路集成测试
30. 灰度发布上线

---

## 十二、风险与应对

| 风险 | 应对措施 |
|------|----------|
| 模板消息已下线，订阅通知需用户主动授权 | 多通道推送策略 + 首次使用强引导订阅 |
| Oracle 11g + Node.js Thick模式部署复杂 | 提前搭建测试环境验证，准备Docker镜像标准化 |
| 微信服务号无法获取手机号 | 优化绑定流程，减少用户操作步骤 |
| 现有ERP表结构不可修改 | 仅读取+更新状态字段，不修改表结构 |
| 微信接口调用频率限制 | 全局缓存Token，监控调用频率 |

---

## 十三、假设与前提

1. 微信公众号为已认证的服务号（OAuth和订阅通知需要）
2. 现有Oracle 11g数据库允许新建表
3. ERP系统中存在员工表，可通过手机号匹配用户身份
4. 服务器环境支持安装Oracle Instant Client
5. 已有短信服务商账号（用于发送验证码）
6. 已有域名并可配置SSL证书
