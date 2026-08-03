import { useEffect, useRef } from 'react'
import {
  Chart,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Tooltip,
  Filler,
} from 'chart.js'
import type { ServerStatus } from '../../shared/types'

Chart.register(
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Tooltip,
  Filler,
)

function usageClass(usage: number): string {
  if (usage < 60) return 'usage-low'
  if (usage < 85) return 'usage-mid'
  return 'usage-high'
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']
  const i = Math.floor(Math.log(bytes) / Math.log(1024))
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${units[i]}`
}

function formatUptime(seconds: number): string {
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const parts: string[] = []
  if (d > 0) parts.push(`${d}天`)
  if (h > 0) parts.push(`${h}小时`)
  parts.push(`${m}分钟`)
  return parts.join(' ')
}

function CpuChart({ serverId, cpuUsage }: { serverId: string; cpuUsage: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const chartRef = useRef<Chart | null>(null)
  const dataRef = useRef<number[]>(Array(30).fill(0))

  useEffect(() => {
    if (!canvasRef.current) return

    chartRef.current = new Chart(canvasRef.current, {
      type: 'line',
      data: {
        labels: Array(30).fill(''),
        datasets: [
          {
            data: dataRef.current,
            borderColor: '#3b82f6',
            backgroundColor: 'rgba(59, 130, 246, 0.1)',
            fill: true,
            tension: 0.4,
            pointRadius: 0,
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 300 },
        plugins: { tooltip: { enabled: false } },
        scales: {
          x: { display: false },
          y: { min: 0, max: 100, ticks: { color: '#64748b', font: { size: 10 } }, grid: { color: '#1e2638' } },
        },
      },
    })

    return () => chartRef.current?.destroy()
  }, [serverId])

  useEffect(() => {
    dataRef.current = [...dataRef.current.slice(1), cpuUsage]
    if (chartRef.current) {
      chartRef.current.data.datasets[0].data = dataRef.current
      chartRef.current.update('none')
    }
  }, [cpuUsage, serverId, serverId])

  return (
    <div className="chart-container">
      <canvas ref={canvasRef}></canvas>
    </div>
  )
}

export default function ServerCard({ server }: { server: ServerStatus }) {
  const {
    serverName,
    online,
    platform,
    osInfo,
    hostname,
    cpuModel,
    cpuCores,
    cpuUsage,
    loadAvg,
    memTotal,
    memUsed,
    memUsage,
    disks,
    netInterfaces,
    totalRxBytes,
    totalTxBytes,
    uptime,
    processCount,
    timestamp,
  } = server

  const platformIcon = platform === 'win32' ? '🪟' : platform === 'linux' ? '🐧' : '🍎'
  const lastTime = new Date(timestamp).toLocaleTimeString('zh-CN')

  return (
    <div className={`server-card ${online ? '' : 'offline'}`}>
      {/* 头部 */}
      <div className="card-header">
        <div>
          <div className="server-name">
            <span>{platformIcon}</span>
            {serverName}
          </div>
          <div className="server-meta">
            {hostname} · {osInfo} · {cpuCores}核
          </div>
        </div>
        <span className={`status-badge ${online ? 'online' : 'offline'}`}>
          {online ? '● 在线' : '● 离线'}
        </span>
      </div>

      {/* CPU & 内存 */}
      <div className="metric-row">
        <div className="metric">
          <div className="metric-label">
            <span>CPU 使用率</span>
            <span>{cpuUsage.toFixed(1)}%</span>
          </div>
          <div className="metric-value">{cpuUsage.toFixed(1)}%</div>
          <div className="metric-bar">
            <div
              className={`metric-bar-fill ${usageClass(cpuUsage)}`}
              style={{ width: `${Math.min(cpuUsage, 100)}%` }}
            ></div>
          </div>
        </div>
        <div className="metric">
          <div className="metric-label">
            <span>内存使用率</span>
            <span>{memUsage.toFixed(1)}%</span>
          </div>
          <div className="metric-value">{memUsage.toFixed(1)}%</div>
          <div className="metric-bar">
            <div
              className={`metric-bar-fill ${usageClass(memUsage)}`}
              style={{ width: `${Math.min(memUsage, 100)}%` }}
            ></div>
          </div>
          <div className="server-meta" style={{ marginTop: 4 }}>
            {memUsed.toFixed(1)} / {memTotal.toFixed(1)} GB
          </div>
        </div>
      </div>

      {/* CPU 图表 */}
      <CpuChart serverId={server.serverId} cpuUsage={cpuUsage} />

      {/* 磁盘 */}
      {disks && disks.length > 0 && (
        <div className="disk-list">
          <div className="metric-label" style={{ marginBottom: 4 }}>
            <span>磁盘</span>
          </div>
          {disks.map((d) => (
            <div className="disk-item" key={d.mount}>
              <span className="disk-mount">{d.mount}</span>
              <span style={{ color: 'var(--text-muted)' }}>
                {d.used.toFixed(1)} / {d.total.toFixed(1)} GB
              </span>
              <span className={`disk-usage`} style={{ color: d.usage > 85 ? 'var(--accent-red)' : d.usage > 60 ? 'var(--accent-yellow)' : 'var(--accent-green)' }}>
                {d.usage.toFixed(1)}%
              </span>
            </div>
          ))}
        </div>
      )}

      {/* 网络 */}
      <div className="net-section">
        <div className="metric-label" style={{ marginBottom: 4 }}>
          <span>网络</span>
        </div>
        <div className="net-info">
          <span className="net-total">
            <span className="net-arrow net-in">↓</span>
            <span className="net-total-val">{formatBytes(totalRxBytes || 0)}</span>
            <span className="net-rate">({netInterfaces.reduce((s, n) => s + n.rx_sec, 0).toFixed(1)} KB/s)</span>
          </span>
          <span className="net-total">
            <span className="net-arrow net-out">↑</span>
            <span className="net-total-val">{formatBytes(totalTxBytes || 0)}</span>
            <span className="net-rate">({netInterfaces.reduce((s, n) => s + n.tx_sec, 0).toFixed(1)} KB/s)</span>
          </span>
        </div>
        {netInterfaces && netInterfaces.length > 1 && (
          <div className="net-interfaces">
            {netInterfaces.slice(0, 3).map((n) => (
              <span key={n.name} className="net-iface" title={n.name}>
                {n.name}: ↓{n.rx_sec.toFixed(1)} ↑{n.tx_sec.toFixed(1)} KB/s
              </span>
            ))}
          </div>
        )}
      </div>

      {/* 底部信息 */}
      <div className="server-meta" style={{ marginTop: 12, display: 'flex', justifyContent: 'space-between' }}>
        <span>运行: {formatUptime(uptime)}</span>
        <span>进程: {processCount}</span>
        <span>负载: {loadAvg.map((v) => v.toFixed(2)).join(' / ')}</span>
        <span>更新: {lastTime}</span>
      </div>
    </div>
  )
}
