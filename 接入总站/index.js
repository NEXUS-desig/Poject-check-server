/**
 * 服务器资源监控 - 远程客户端 (独立部署版)
 * 兼容 Linux / Windows / macOS
 *
 * 使用方式:
 *   1. 修改 config.json 中的总部地址
 *   2. npm install
 *   3. node index.js
 *
 * 也可通过环境变量覆盖配置:
 *   SERVER_URL=http://总部IP:3000 SERVER_NAME=我的服务器 node index.js
 */

const si = require('systeminformation')
const os = require('os')
const axios = require('axios')
const fs = require('fs')
const path = require('path')

// ============ 读取配置 ============
function loadConfig() {
  const configPath = path.join(__dirname, 'config.json')
  let fileConfig = {}
  try {
    const raw = fs.readFileSync(configPath, 'utf-8')
    // 支持 JSONC (带注释的 JSON 不支持，但支持中文 key)
    fileConfig = JSON.parse(raw)
  } catch (e) {
    console.warn('[配置] 读取 config.json 失败，将使用环境变量或默认值:', e.message)
  }

  let serverUrl =
    process.env.SERVER_URL ||
    fileConfig['总部地址'] ||
    'http://localhost:3000'
  // 自动去除反引号、引号、首尾空格等常见误输入
  serverUrl = String(serverUrl).replace(/[`"' \s]/g, '').trim()

  const serverName =
    process.env.SERVER_NAME ||
    fileConfig['服务器名称'] ||
    os.hostname()

  const interval =
    (process.env.REPORT_INTERVAL
      ? parseInt(process.env.REPORT_INTERVAL, 10)
      : fileConfig['上报间隔_秒']) || 3

  return { serverUrl, serverName, interval }
}

const { serverUrl: SERVER_URL, serverName: SERVER_NAME, interval: INTERVAL_SEC } = loadConfig()
const REPORT_INTERVAL = INTERVAL_SEC * 1000
const SERVER_ID = `${os.hostname()}-${os.platform()}`

// ============ 缓存静态信息 ============
let cpuInfo = null
let osInfo = null

async function initStaticInfo() {
  try {
    cpuInfo = await si.cpu()
    osInfo = await si.osInfo()
    console.log(`[初始化] CPU: ${cpuInfo.manufacturer} ${cpuInfo.brand} (${cpuInfo.cores}核)`)
    console.log(`[初始化] OS: ${osInfo.distro} ${osInfo.release}`)
  } catch (e) {
    console.error('[初始化] 获取静态信息失败:', e.message)
  }
}

// ============ 采集资源数据 ============
async function collectData() {
  // CPU 使用率
  const cpuLoad = await si.currentLoad()
  const cpuUsage = cpuLoad.currentLoad || 0

  // 内存
  const mem = await si.mem()
  const memTotal = mem.total / 1024 / 1024 / 1024
  const memUsed = mem.active / 1024 / 1024 / 1024
  const memUsage = mem.total > 0 ? (mem.active / mem.total) * 100 : 0

  // 磁盘
  const fsSize = await si.fsSize()
  const disks = fsSize.map((d) => ({
    mount: d.mount,
    total: +(d.size / 1024 / 1024 / 1024).toFixed(2),
    used: +(d.used / 1024 / 1024 / 1024).toFixed(2),
    available: +((d.size - d.used) / 1024 / 1024 / 1024).toFixed(2),
    usage: d.use || 0,
  }))

  // 网络
  const netStats = await si.networkStats()
  const netInterfaces = netStats
    .filter((n) => n.iface !== 'lo' && !n.iface.startsWith('Loopback'))
    .map((n) => ({
      name: n.iface,
      rx_sec: +(n.rx_sec / 1024).toFixed(2),
      tx_sec: +(n.tx_sec / 1024).toFixed(2),
    }))

  // 累计总出入站流量 (所有接口之和)
  const totalRxBytes = netStats.reduce((sum, n) => sum + (n.rx_bytes || 0), 0)
  const totalTxBytes = netStats.reduce((sum, n) => sum + (n.tx_bytes || 0), 0)

  // 负载均衡 (Linux/Mac 有值，Windows 为 [0,0,0])
  const loadAvg = os.loadavg()

  // 进程数
  let processCount = 0
  try {
    const processes = await si.processes()
    processCount = processes.all || 0
  } catch (e) {
    // 某些环境获取进程数可能失败，不影响整体上报
    processCount = 0
  }

  return {
    serverId: SERVER_ID,
    serverName: SERVER_NAME,
    platform: os.platform(),
    osInfo: osInfo ? `${osInfo.distro} ${osInfo.release}` : os.type(),
    hostname: os.hostname(),
    cpuModel: cpuInfo ? `${cpuInfo.manufacturer} ${cpuInfo.brand}` : 'Unknown',
    cpuCores: cpuInfo ? cpuInfo.cores : os.cpus().length,
    cpuUsage: +cpuUsage.toFixed(2),
    loadAvg,
    memTotal: +memTotal.toFixed(2),
    memUsed: +memUsed.toFixed(2),
    memUsage: +memUsage.toFixed(2),
    disks,
    netInterfaces,
    totalRxBytes,
    totalTxBytes,
    uptime: os.uptime(),
    processCount,
    timestamp: Date.now(),
  }
}

// ============ 上报数据 ============
async function report() {
  try {
    const data = await collectData()
    await axios.post(`${SERVER_URL}/api/report`, data, { timeout: 5000 })
    const time = new Date().toLocaleTimeString('zh-CN')
    const diskSummary = data.disks.map((d) => `${d.mount} ${d.usage.toFixed(0)}%`).join(', ')
    console.log(
      `[上报成功] ${time} | ` +
        `CPU: ${data.cpuUsage.toFixed(1)}% | ` +
        `内存: ${data.memUsage.toFixed(1)}% (${data.memUsed.toFixed(1)}/${data.memTotal.toFixed(1)}GB) | ` +
        `磁盘: ${diskSummary} | ` +
        `网络: ↓${data.netInterfaces.map((n) => n.rx_sec).reduce((a, b) => a + b, 0).toFixed(1)} ↑${data.netInterfaces.map((n) => n.tx_sec).reduce((a, b) => a + b, 0).toFixed(1)} KB/s`
    )
  } catch (e) {
    if (e.code === 'ECONNREFUSED') {
      console.error(`[上报失败] 无法连接到总部服务器 ${SERVER_URL}，请确认服务端已启动`)
    } else if (e.code === 'ETIMEDOUT') {
      console.error(`[上报失败] 连接超时，请检查网络或总部地址是否正确: ${SERVER_URL}`)
    } else {
      console.error(`[上报失败] ${e.message}`)
    }
  }
}

// ============ 优雅退出 ============
process.on('SIGINT', () => {
  console.log('\n[退出] 监控客户端已停止')
  process.exit(0)
})
process.on('SIGTERM', () => {
  console.log('\n[退出] 收到终止信号，监控客户端已停止')
  process.exit(0)
})

// ============ 主函数 ============
async function main() {
  console.log('========================================')
  console.log('  服务器资源监控 - 远程客户端')
  console.log('  独立部署版 v1.0')
  console.log('========================================')
  console.log(`  服务器名称:  ${SERVER_NAME}`)
  console.log(`  服务器ID:    ${SERVER_ID}`)
  console.log(`  平台:        ${os.platform()} (${os.arch()})`)
  console.log(`  主机名:      ${os.hostname()}`)
  console.log(`  总部地址:    ${SERVER_URL}`)
  console.log(`  上报间隔:    ${INTERVAL_SEC}秒`)
  console.log('========================================')
  console.log('')

  await initStaticInfo()

  // 首次立即上报
  await report()

  // 定时上报
  setInterval(report, REPORT_INTERVAL)

  console.log(`\n[运行中] 每${INTERVAL_SEC}秒上报一次资源数据，按 Ctrl+C 退出...\n`)
}

main().catch((e) => {
  console.error('[启动失败]', e)
  process.exit(1)
})
