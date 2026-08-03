import { useEffect, useState } from 'react'
import { socket } from './api/socket'
import type { ServerStatus } from '../shared/types'
import ServerCard from './components/ServerCard'

export default function App() {
  const [servers, setServers] = useState<ServerStatus[]>([])
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    socket.on('connect', () => setConnected(true))
    socket.on('disconnect', () => setConnected(false))

    // 接收完整列表
    socket.on('servers:list', (list: ServerStatus[]) => {
      setServers(list)
    })

    // 接收单台更新
    socket.on('server:update', (data: ServerStatus) => {
      setServers((prev) => {
        const idx = prev.findIndex((s) => s.serverId === data.serverId)
        if (idx >= 0) {
          const next = [...prev]
          next[idx] = data
          return next
        }
        return [...prev, data]
      })
    })

    return () => {
      socket.off('connect')
      socket.off('disconnect')
      socket.off('servers:list')
      socket.off('server:update')
    }
  }, [])

  const onlineCount = servers.filter((s) => s.online).length
  const offlineCount = servers.length - onlineCount

  // 汇总所有服务器的总出入站流量
  const totalRx = servers.reduce((sum, s) => sum + (s.totalRxBytes || 0), 0)
  const totalTx = servers.reduce((sum, s) => sum + (s.totalTxBytes || 0), 0)

  function formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B'
    const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']
    const i = Math.floor(Math.log(bytes) / Math.log(1024))
    return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${units[i]}`
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>服务器资源监控中心</h1>
        <div className="header-stats">
          <div className="header-stat">
            <span className={`dot ${connected ? 'online' : 'offline'}`}></span>
            {connected ? '已连接' : '断开中'}
          </div>
          <div className="header-stat">
            <span className="dot online"></span>
            在线: {onlineCount}
          </div>
          <div className="header-stat">
            <span className="dot offline"></span>
            离线: {offlineCount}
          </div>
          <div className="header-stat">总计: {servers.length}</div>
          <div className="header-stat traffic-stat">
            <span style={{ color: 'var(--accent-green)' }}>↓{formatBytes(totalRx)}</span>
            <span style={{ color: 'var(--accent-blue)' }}>↑{formatBytes(totalTx)}</span>
          </div>
        </div>
      </header>

      {servers.length === 0 ? (
        <div className="empty-state">
          <h2>暂无服务器连接</h2>
          <p>请在服务器上启动监控客户端 (client/index.ts) 开始上报数据</p>
        </div>
      ) : (
        <div className="server-grid">
          {servers.map((s) => (
            <ServerCard key={s.serverId} server={s} />
          ))}
        </div>
      )}
    </div>
  )
}
