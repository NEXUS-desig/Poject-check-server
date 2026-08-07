# 服务器资源监控站

一个跨平台的实时服务器资源监控系统。支持 Windows / Linux / macOS，通过网页端总部集中管理多台服务器，实时查看 CPU、内存、磁盘、网络、IP 等指标，并支持远程下发命令和传输文件。

## 功能特性

### 实时监控
- **CPU**：使用率 + 30 秒动态折线图
- **内存**：使用量/总量 + 使用率动态图
- **磁盘**：多分区使用情况（每个分区独立显示）
- **网络**：多网卡实时上下行速率 + 累计总流量 + 动态图
- **IP 地址**：自动识别并展示所有 IPv4 地址
- **系统信息**：OS、主机名、CPU 型号、核心数、进程数、负载均衡、运行时长

### 远程管理
- **命令下发**：在网页端输入命令，远程服务器执行并返回 stdout / stderr / 退出码
- **快捷命令**：根据平台（Win/Linux）自动提供常用命令按钮
- **文件传输**：上传文件到总部，自动推送到目标服务器指定路径
- **传输记录**：命令执行历史和文件传输记录可查

### 其他
- **自动离线判定**：10 秒无上报判定为离线，5 分钟无上报自动从列表移除
- **WebSocket 实时推送**：状态变更秒级反映到前端
- **跨平台**：客户端兼容 Windows / Linux / macOS
- **独立部署版客户端**：远程服务器无需编译，拷贝即用

## 架构

```
┌─────────────────────────────────────────────────────────┐
│                    总部中心 (本仓库)                      │
│                                                         │
│  ┌─────────────┐   WebSocket    ┌──────────────────┐   │
│  │  后端服务    │ <───────────> │   前端页面        │   │
│  │  (port 3000) │   REST API    │   (port 11011)   │   │
│  │              │               │   React + Vite   │   │
│  │  Express +   │               │                  │   │
│  │  Socket.IO   │               │  · 服务器卡片    │   │
│  │              │               │  · 命令/文件面板 │   │
│  └──────┬───────┘               └──────────────────┘   │
│         │                                               │
└─────────┼───────────────────────────────────────────────┘
          │ HTTP 上报 + WebSocket 接收命令
          │
    ┌─────┴─────────────────┬───────────────────┐
    │                     │                   │
┌───▼────────┐     ┌──────▼──────┐    ┌──────▼──────┐
│ 客户端 A    │     │ 客户端 B     │    │ 客户端 C     │
│ Windows    │     │ Linux       │    │ macOS       │
│            │     │             │    │             │
│ 接入总站/  │     │ 接入总站/   │    │ 接入总站/   │
│ index.js   │     │ index.js    │    │ index.js    │
└────────────┘     └─────────────┘    └─────────────┘
```

## 项目结构

```
服务器资源监控/
├── server/                  # 后端服务 (Express + Socket.IO)
│   └── index.ts            #   HTTP API + WebSocket + 命令/文件下发
├── src/                     # 前端 (React + Vite)
│   ├── App.tsx             #   主页面，订阅 WebSocket 事件
│   ├── api/socket.ts       #   Socket.IO 客户端
│   ├── components/
│   │   ├── ServerCard.tsx  #     服务器卡片（指标展示 + 管理按钮）
│   │   └── ManagePanel.tsx #     命令下发 + 文件传输面板
│   └── index.css           #   样式
├── client/                  # TypeScript 客户端 (开发用)
│   └── index.ts
├── 接入总站/                # 独立部署版客户端 (拷贝到远程服务器)
│   ├── index.js            #   主程序
│   ├── config.json         #   配置文件
│   ├── package.json
│   ├── start.bat           #   Windows 启动脚本
│   ├── start.sh            #   Linux/macOS 启动脚本
│   └── monitor-client.service  # systemd 服务文件
├── shared/types.ts          # 共享类型定义
├── start.bat / stop.bat     # 总部一键启动/停止
└── vite.config.ts
```

## 快速开始

### 环境要求
- Node.js 18+
- npm 或 pnpm

### 启动总部中心

1. **安装依赖**
   ```cmd
   npm install --legacy-peer-deps
   ```

2. **一键启动**（推荐）
   ```cmd
   start.bat
   ```
   会同时启动后端（端口 3000）和前端（端口 11011），并自动打开浏览器。

3. **手动启动**（开发模式）
   ```cmd
   :: 后端
   npx tsx server/index.ts

   :: 前端 (另开终端)
   npx vite
   ```

4. **停止服务**
   ```cmd
   stop.bat
   ```

5. **访问页面**
   - 本机：http://localhost:11011
   - 远程：http://你的服务器IP:11011

### 部署远程客户端

#### 方式一：独立部署版（推荐，拷贝即用）

1. 将 `接入总站/` 文件夹整体拷贝到远程服务器
2. 编辑 `config.json`：
   ```json
   {
     "总部地址": "http://你的总部IP:3000",
     "服务器名称": "我的服务器",
     "上报间隔_秒": 3
   }
   ```
3. 启动：
   - **Windows**：双击 `start.bat`
   - **Linux/macOS**：`chmod +x start.sh && ./start.sh`

首次启动会自动执行 `npm install` 安装依赖。

#### 方式二：环境变量配置

```cmd
:: Windows
set SERVER_URL=http://总部IP:3000
set SERVER_NAME=我的服务器
node index.js
```

```bash
# Linux/macOS
SERVER_URL=http://总部IP:3000 SERVER_NAME=我的服务器 node index.js
```

#### 方式三：systemd 服务（Linux 常驻）

```bash
# 复制 service 文件
sudo cp monitor-client.service /etc/systemd/system/

# 修改 service 文件中的路径和配置
sudo nano /etc/systemd/system/monitor-client.service

# 启用并启动
sudo systemctl daemon-reload
sudo systemctl enable monitor-client
sudo systemctl start monitor-client

# 查看状态
sudo systemctl status monitor-client
```

## 监控指标

| 指标 | 说明 | 更新频率 |
|------|------|---------|
| CPU 使用率 | 当前整体负载 | 3 秒 |
| 内存 | 已用/总量/使用率 | 3 秒 |
| 磁盘 | 每个分区的容量和使用情况 | 3 秒 |
| 网络 | 每个网卡的实时速率和累计流量 | 3 秒 |
| IP 地址 | 所有 IPv4 地址 | 3 秒 |
| 进程数 | 当前运行进程总数 | 3 秒 |
| 运行时长 | 系统开机时长 | 3 秒 |
| 负载均衡 | 1/5/15 分钟平均负载（仅 Linux/macOS） | 3 秒 |

## 远程管理功能

### 命令下发
1. 在网页端点击服务器卡片的「管理」按钮
2. 切换到「命令下发」Tab
3. 输入命令或点击快捷命令按钮
4. 按 Enter 或点击「发送」
5. 命令执行结果会实时显示在下方历史记录中

**快捷命令示例：**
- Windows：`systeminfo`、`tasklist`、`netstat -ano`、`wmic logicaldisk get`
- Linux：`uname -a`、`ps aux`、`ss -tunlp`、`df -h`

### 文件传输
1. 切换到「文件传输」Tab
2. 点击「选择文件」选择要传输的文件
3. （可选）填写保存路径，留空则保存到客户端 `downloads/` 目录
4. 点击「开始传输」
5. 传输结果会显示在下方记录中

**保存路径示例：**
- Windows：`D:\apps\tool.exe`
- Linux：`/opt/app/tool`

## 配置说明

### 前端端口
默认端口为 `11011`，如需修改请同步更改以下文件：
- `vite.config.ts` 中的 `server.port`
- `start.bat` 中的端口号

### 后端端口
默认端口为 `3000`，修改位置：`server/index.ts` 末尾的 `PORT` 常量。

### 数据更新频率
- 默认 3 秒上报一次
- 修改 `接入总站/config.json` 中的 `上报间隔_秒`
- 或通过环境变量 `REPORT_INTERVAL`（单位：秒）

### 离线判定
- 10 秒无上报 → 标记为离线
- 5 分钟无上报 → 从列表自动移除
- 配置位置：`server/index.ts` 中的 `OFFLINE_THRESHOLD` 和 `AUTO_REMOVE_THRESHOLD`

## API 接口

### 数据上报
```
POST /api/report
```
Body：`ReportData`（见 `shared/types.ts`）

### 获取服务器列表
```
GET /api/servers
```

### 获取历史数据
```
GET /api/servers/:id/history
```

### 下发命令
```
POST /api/servers/:id/command
```
Body：`{ "command": "命令内容" }`

### 上传文件
```
POST /api/servers/:id/file
```
Form-Data：`file`（文件）+ `savePath`（可选保存路径）

### 客户端下载文件
```
GET /api/files/:taskId
```

### 上报命令执行结果
```
POST /api/command/result
```

### 上报文件传输结果
```
POST /api/file/result
```

## 技术栈

| 层 | 技术 |
|----|------|
| 前端 | React 18 + TypeScript + Vite + Chart.js |
| 后端 | Express + Socket.IO + Multer |
| 客户端 | Node.js + systeminformation + axios + socket.io-client |
| 通信 | REST API（数据上报）+ WebSocket（实时推送/命令下发） |

## 常见问题

### Q: 客户端启动报 `Cannot find module 'socket.io-client'`
A: 依赖未安装完整。删除 `node_modules` 后重新执行 `start.bat`，或手动 `npm install --legacy-peer-deps`。

### Q: 网络速率显示为 0
A: 首次上报时没有历史数据无法计算差值，第二次上报（3 秒后）即可正常显示。

### Q: 远程访问前端显示 `Blocked request`
A: 已在 `vite.config.ts` 配置 `allowedHosts: true`，若仍出现请确认 Vite 版本 ≥ 5.4。

### Q: 命令下发后无响应
A: 检查客户端是否已通过 WebSocket 连接（日志中应显示 `[WebSocket] 已连接到总部`）。HTTP 轮询模式不支持命令下发。

### Q: Linux 上 `rx_sec`/`tx_sec` 为 null
A: 这是 `systeminformation` 在部分平台的已知问题。客户端已改为自行计算速率差值，不依赖库的返回值。

### Q: 残留 node 进程导致卡顿
A: 使用 `stop.bat` 停止服务，或执行 `Stop-Process -Name node -Force` 清理所有 node 进程后重新启动。

## License

MIT
