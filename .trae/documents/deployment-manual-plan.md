# 部署手册生成计划

## 概述

为微信公众号H5审批应用生成一份专业的 `.docx` 部署手册，涵盖从环境准备到上线验证的完整部署流程。

## 当前状态分析

项目已完成全部开发和优化，包含以下部署相关文件：
- `wx-approval-server/.env.example` — 环境变量模板（7类配置项）
- `wx-approval-server/deploy/deploy.sh` — 自动化部署脚本（7步）
- `wx-approval-server/deploy/nginx.conf` — Nginx反向代理配置（SSL/HTTP2/API代理）
- `wx-approval-server/ecosystem.config.js` — PM2集群配置（2实例/500M内存限制）
- `wx-approval-server/src/db/init.sql` — Oracle数据库初始化脚本（4张表+索引+存储过程）
- `wx-approval-server/src/config/index.js` — 7个必填环境变量校验逻辑

## 生成方案

使用 `docx-js` 生成 `.docx` 文件，保存至 `/workspace/部署手册-微信公众号H5审批应用.docx`。

### 文档结构

1. **封面** — 项目名称、文档版本、日期
2. **目录概述** — 手册内容说明
3. **第1章 环境要求** — 硬件/软件/网络要求表格
4. **第2章 基础环境安装**
   - 2.1 Node.js >= 16 安装
   - 2.2 Oracle Instant Client 19.x 安装与配置
   - 2.3 Redis 安装与配置
   - 2.4 Nginx 安装（含SSL/HTTP2模块）
   - 2.5 PM2 全局安装
5. **第3章 应用部署**
   - 3.1 目录结构规划（/opt/wx-approval 等）
   - 3.2 后端服务部署（依赖安装、.env配置）
   - 3.3 前端构建与部署（npm build、静态文件部署）
   - 3.4 PM2服务启动与集群配置
6. **第4章 数据库初始化**
   - 4.1 Oracle 11g建表脚本执行（含11g序列替代方案说明）
   - 4.2 ERP表名配置
   - 4.3 定时清理任务配置
7. **第5章 Nginx配置**
   - 5.1 SSL证书部署
   - 5.2 反向代理配置详解（API/微信回调/ERP代理）
   - 5.3 静态资源缓存策略
   - 5.4 Gzip压缩配置
8. **第6章 微信公众平台配置**
   - 6.1 公众号基本设置（AppID/AppSecret）
   - 6.2 安全域名配置（JS接口安全域名、网页授权域名）
   - 6.3 回调URL配置（OAuth回调、订阅通知回调）
   - 6.4 订阅消息模板申请
9. **第7章 环境变量配置详解** — 全部环境变量说明表格
10. **第8章 验证与测试** — 各模块验证步骤
11. **第9章 运维管理** — 日志查看、服务重启、更新部署
12. **第10章 常见问题排查** — FAQ表格

### 技术要点

- 使用 CJK 字体配置（Microsoft YaHei）
- 单section结构，避免空白页
- 表格使用双宽度设置（columnWidths + cell width）
- 列表使用 LevelFormat.BULLET，不使用unicode字符
- 生成后运行 sanitize.py 清理

## 假设与决策

- 文档语言：中文
- 页面尺寸：A4（docx-js默认）
- 部署目标系统：CentOS 7+ / Ubuntu 18.04+
- 包含Oracle 11g的IDENTITY语法兼容性说明

## 验证步骤

1. 确认 .docx 文件生成成功
2. 确认 sanitize.py 执行无报错
3. 确认文件可正常打开、中文显示正确、表格格式正常
