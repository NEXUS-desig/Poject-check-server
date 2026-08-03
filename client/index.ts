import si from 'systeminformation'
import os from 'os'
import axios from 'axios'
import path from 'path'
import { fileURLToPath } from 'url'
import type { ReportData, DiskInfo, NetInterfaceInfo } from '../shared/types'

// ============ 配置 ============
// 总部服务器地址，可通过环境变量 SERVER_URL 覆盖
const SERVER_URL = process.env.SERVER_URL || 'http://localhost:3000'
// 上报间隔 (毫秒)
const REPORT_INTERVAL = 3000
// 服务器名称，可通过环境变量 SERVER_NAME 覆盖
const SERVER_NAME = process.env.SERVER_NAME || os.hostname()
// 服务器唯一ID (基于主机名 + 平台)
const SERVER_ID = `${os.hostname()}-${os.platform()}`

// ============ 缓存静态信息 ============
let cpuInfo: si.Systeminformation.CpuData | null = null
let osInfo: si.Systeminformation.OsData | null = null

async function initStaticInfo() {
  try {
    cpuInfo = await si.cpu()
    osInfo = await si.osInfo()
    console.log(`[初始化] CPU: ${cpuInfo.manufacturer} ${cpuInfo.brand} (${cpuInfo.cores}核)`)
    console.log(`[初始化] OS: ${osInfo.distro} ${osInfo.release}`)
  } catch (e) {
    console.error('[初始化] 获取静态信息失败:', e)
  }
}

// ============ 采集资源数据 ============
async function collectData(): Promise<ReportData> {
  // CPU 使用率
  const cpuLoad = await si.currentLoad()
  const cpuUsage = cpuLoad.currentLoad || 0

  // 内存
  const mem = await si.mem()
  const memTotal = mem.total / 1024 / 1024 / 1024
  const memUsed = mem.active / 1024 / 1024 / 1024
  const memUsage = (mem.active / mem.total) * 100

  // 磁盘
  const fsSize = await si.fsSize()
  const disks: DiskInfo[] = fsSize.map((d) => ({
    mount: d.mount,
    total: +(d.size / 1024 / 1024 / 1024).toFixed(2),
    used: +(d.used / 1024 / 1024 / 1024).toFixed(2),
    available: +((d.size - d.used) / 1024 / 1024 / 1024).toFixed(2),
    usage: d.use || 0,
  }))

  // 网络
  const netStats = await si.networkStats()
  const netInterfaces: NetInterfaceInfo[] = netStats
    .filter((n) => n.iface !== 'lo' && !n.iface.startsWith('Loopback'))
    .map((n) => ({
      name: n.iface,
      rx_sec: +(n.rx_sec / 1024).toFixed(2),
      tx_sec: +(n.tx_sec / 1024).toFixed(2),
    }))

  // 累计总出入站流量 (所有接口之和)
  const totalRxBytes = netStats.reduce((sum, n) => sum + (n.rx_bytes || 0), 0)
  const totalTxBytes = netStats.reduce((sum, n) => sum + (n.tx_bytes || 0), 0)

  // 负载均衡 (Linux/Mac 有，Windows 为 [0,0,0])
  const loadAvg = os.loadavg()

  // 进程数
  const processes = await si.processes()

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
    processCount: processes.all || 0,
    timestamp: Date.now(),
  }
}

// ============ 上报数据 ============
async function report() {
  try {
    const data = await collectData()
    await axios.post(`${SERVER_URL}/api/report`, data, { timeout: 5000 })
    console.log(
      `[上报成功] ${new Date().toLocaleTimeString('zh-CN')} | ` +
        `CPU: ${data.cpuUsage.toFixed(1)}% | ` +
        `内存: ${data.memUsage.toFixed(1)}% | ` +
        `磁盘: ${data.disks.map((d) => `${d.mount} ${d.usage.toFixed(0)}%`).join(', ')}`
    )
  } catch (e: any) {
    if (e.code === 'ECONNREFUSED') {
      console.error(`[上报失败] 无法连接到总部服务器 ${SERVER_URL}，请确认服务端已启动`)
    } else {
      console.error(`[上报失败] ${e.message}`)
    }
  }
}

// ============ 主函数 ============
async function main() {
  console.log('========================================')
  console.log('  服务器资源监控 - 客户端')
  console.log('========================================')
  console.log(`  服务器名称:  ${SERVER_NAME}`)
  console.log(`  服务器ID:    ${SERVER_ID}`)
  console.log(`  平台:        ${os.platform()} (${os.arch()})`)
  console.log(`  主机名:      ${os.hostname()}`)
  console.log(`  总部地址:    ${SERVER_URL}`)
  console.log(`  上报间隔:    ${REPORT_INTERVAL / 1000}秒`)
  console.log('========================================')
  console.log('')

  await initStaticInfo()

  // 首次立即上报
  await report()

  // 定时上报
  setInterval(report, REPORT_INTERVAL)

  console.log('\n[运行中] 每3秒上报一次资源数据，按 Ctrl+C 退出...\n')
}

main().catch(console.error)
