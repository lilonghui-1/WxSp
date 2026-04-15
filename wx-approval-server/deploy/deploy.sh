#!/bin/bash
# ============================================================
# 部署脚本 - 微信公众号H5审批应用
# ============================================================

set -e

echo "========================================="
echo "  微信H5审批应用 - 部署脚本"
echo "========================================="

# 配置变量
APP_DIR="/opt/wx-approval"
SERVER_DIR="${APP_DIR}/server"
H5_DIR="${APP_DIR}/h5"
LOG_DIR="/var/log/wx-approval"
NGINX_CONF="/etc/nginx/conf.d/wx-approval.conf"

# 1. 创建目录
echo "[1/7] 创建目录..."
sudo mkdir -p ${APP_DIR} ${SERVER_DIR} ${H5_DIR} ${LOG_DIR}
sudo chown -R $USER:$USER ${APP_DIR} ${LOG_DIR}

# 2. 部署后端服务
echo "[2/7] 部署后端服务..."
cp -r wx-approval-server/* ${SERVER_DIR}/
cd ${SERVER_DIR}

# 安装依赖
echo "[3/7] 安装Node.js依赖..."
npm install --production

# 检查Oracle Instant Client
if [ -z "$ORACLE_CLIENT_LIB_DIR" ]; then
    echo "⚠️  警告: 未设置 ORACLE_CLIENT_LIB_DIR 环境变量"
    echo "   Oracle Thick模式需要安装 Oracle Instant Client"
    echo "   请在 .env 文件中配置正确的路径"
fi

# 3. 部署前端
echo "[4/7] 部署前端..."
cp -r wx-approval-h5/* ${H5_DIR}/
cd ${H5_DIR}
npm install
npm run build

# 将构建产物复制到Nginx目录
echo "[5/7] 部署静态文件..."
sudo mkdir -p /var/www/wx-approval-h5
sudo cp -r ${H5_DIR}/dist/* /var/www/wx-approval-h5/

# 4. 配置Nginx
echo "[6/7] 配置Nginx..."
if [ -f "${SERVER_DIR}/deploy/nginx.conf" ]; then
    sudo cp ${SERVER_DIR}/deploy/nginx.conf ${NGINX_CONF}
    sudo nginx -t && sudo systemctl reload nginx
    echo "✅ Nginx配置已更新"
else
    echo "⚠️  未找到nginx.conf，请手动配置"
fi

# 5. 启动/重启PM2服务
echo "[7/7] 启动服务..."
cd ${SERVER_DIR}
pm2 delete wx-approval-server 2>/dev/null || true
pm2 start ecosystem.config.js --env production
pm2 save

echo ""
echo "========================================="
echo "  ✅ 部署完成！"
echo "========================================="
echo ""
echo "  后端服务: http://localhost:3000"
echo "  前端页面: https://wx.company.com"
echo "  API地址:  https://wx.company.com/api/v1"
echo ""
echo "  后续操作："
echo "  1. 配置 .env 文件中的数据库和微信参数"
echo "  2. 在Oracle中执行 src/db/init.sql 创建表"
echo "  3. 在微信公众平台配置安全域名和回调URL"
echo "  4. 使用 pm2 logs wx-approval-server 查看日志"
echo ""
