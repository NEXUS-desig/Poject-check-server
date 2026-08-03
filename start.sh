#!/bin/bash
echo "========================================"
echo "  服务器资源监控 - 一键启动"
echo "========================================"
echo ""

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

echo "[1/3] 启动后端服务器..."
gnome-terminal -- bash -c "cd '$SCRIPT_DIR' && npx tsx server/index.ts; exec bash" 2>/dev/null || \
xterm -e "cd '$SCRIPT_DIR' && npx tsx server/index.ts; bash" 2>/dev/null || \
npx tsx server/index.ts &

echo "[2/3] 启动前端页面..."
gnome-terminal -- bash -c "cd '$SCRIPT_DIR' && npx vite; exec bash" 2>/dev/null || \
xterm -e "cd '$SCRIPT_DIR' && npx vite; bash" 2>/dev/null || \
npx vite &

sleep 3

echo "[3/3] 启动本地监控客户端..."
gnome-terminal -- bash -c "cd '$SCRIPT_DIR' && npx tsx client/index.ts; exec bash" 2>/dev/null || \
xterm -e "cd '$SCRIPT_DIR' && npx tsx client/index.ts; bash" 2>/dev/null || \
npx tsx client/index.ts &

echo ""
echo "========================================"
echo "  全部已启动！"
echo "  前端页面: http://localhost:11011"
echo "  后端API:  http://localhost:3000"
echo "========================================"
