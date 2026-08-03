#!/bin/bash
# ========================================
#  服务器资源监控 - 远程客户端启动脚本
# ========================================

set -e

cd "$(dirname "$0")"

echo "========================================"
echo "  服务器资源监控 - 远程客户端"
echo "  首次运行请先执行: npm install"
echo "========================================"
echo ""

# 检查 Node.js
if ! command -v node &> /dev/null; then
  echo "[错误] 未检测到 Node.js，请先安装 Node.js 18+"
  echo "  Ubuntu/Debian: curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - && sudo apt-get install -y nodejs"
  echo "  CentOS/RHEL:   curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash - && sudo yum install -y nodejs"
  exit 1
fi

# 检查 node_modules
if [ ! -d "node_modules" ]; then
  echo "[安装] 首次运行，正在安装依赖..."
  npm install
  echo ""
fi

# 启动监控
echo "[启动] 正在启动监控客户端..."
echo ""
node index.js
