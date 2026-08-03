import { createServer } from 'http';
import express from 'express';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';
import path from 'path';
import type { ReportData, ServerStatus } from '../shared/types';

const app = express();
const httpServer = createServer(app);
const io = new SocketIOServer(httpServer, {
  cors: { origin: '*' },
});

app.use(cors());
app.use(express.json());

// 静态文件托管 (生产环境)
app.use(express.static(path.join(__dirname, '..', 'dist')));

// 服务器数据存储 (内存中)
const servers = new Map<string, ServerStatus>();

// 历史数据存储 (每台服务器保留最近60条记录)
const history = new Map<string, ReportData[]>();
const MAX_HISTORY = 60;

// 离线判定阈值 (毫秒)
const OFFLINE_THRESHOLD = 10_000;
// 离线后自动消除阈值 (5分钟)
const AUTO_REMOVE_THRESHOLD = 5 * 60 * 1000;

/** 判断服务器是否在线 */
function isOnline(lastReportAt: number): boolean {
  return Date.now() - lastReportAt < OFFLINE_THRESHOLD;
}

/** 获取所有服务器状态 */
function getAllServers(): ServerStatus[] {
  const now = Date.now();
  return Array.from(servers.values()).map((s) => ({
    ...s,
    online: now - s.lastReportAt < OFFLINE_THRESHOLD,
  }));
}

// ============ REST API ============

// 获取所有服务器当前状态
app.get('/api/servers', (_req, res) => {
  res.json(getAllServers());
});

// 获取某台服务器的历史数据
app.get('/api/servers/:id/history', (req, res) => {
  const id = req.params.id;
  const data = history.get(id) || [];
  res.json(data);
});

// 客户端通过 HTTP 上报数据
app.post('/api/report', (req, res) => {
  const data = req.body as ReportData;
  if (!data || !data.serverId) {
    res.status(400).json({ error: '无效的数据: 缺少 serverId' });
    return;
  }

  const status: ServerStatus = {
    ...data,
    lastReportAt: Date.now(),
    online: true,
  };

  servers.set(data.serverId, status);

  // 保存历史数据
  const hist = history.get(data.serverId) || [];
  hist.push(data);
  if (hist.length > MAX_HISTORY) hist.shift();
  history.set(data.serverId, hist);

  // 通过 WebSocket 推送给前端
  io.emit('server:update', status);

  res.json({ ok: true });
});

// ============ WebSocket ============
io.on('connection', (socket) => {
  console.log(`[WebSocket] 前端已连接: ${socket.id}`);
  // 连接时推送所有服务器当前状态
  socket.emit('servers:list', getAllServers());

  socket.on('disconnect', () => {
    console.log(`[WebSocket] 前端已断开: ${socket.id}`);
  });
});

// 定期检查在线状态，离线超过5分钟自动消除
setInterval(() => {
  const now = Date.now();
  let changed = false;
  const toRemove: string[] = [];

  for (const [id, s] of servers) {
    const elapsed = now - s.lastReportAt;
    const online = elapsed < OFFLINE_THRESHOLD;

    if (s.online !== online) {
      s.online = online;
      changed = true;
      console.log(`[状态更新] ${s.serverName} (${id}) -> ${online ? '在线' : '离线'}`);
    }

    // 离线超过5分钟，自动消除
    if (elapsed >= AUTO_REMOVE_THRESHOLD) {
      toRemove.push(id);
    }
  }

  for (const id of toRemove) {
    const s = servers.get(id);
    console.log(`[自动消除] ${s?.serverName} (${id}) 离线超过5分钟，已从列表移除`);
    servers.delete(id);
    history.delete(id);
    changed = true;
  }

  if (changed) {
    io.emit('servers:list', getAllServers());
  }
}, 3000);

const PORT = 3000;
httpServer.listen(PORT, () => {
  console.log(`========================================`);
  console.log(`  服务器资源监控 - 总部中心`);
  console.log(`  HTTP API:  http://localhost:${PORT}`);
  console.log(`  WebSocket: ws://localhost:${PORT}`);
  console.log(`  前端页面:  http://localhost:11011 (开发)`);
  console.log(`========================================`);
});
