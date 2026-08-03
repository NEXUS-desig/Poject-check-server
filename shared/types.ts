// 服务器资源监控 - 共享类型定义

/** 单块磁盘信息 */
export interface DiskInfo {
  /** 挂载点 / 盘符 (Linux: /, Windows: C:) */
  mount: string;
  /** 总容量 (GB) */
  total: number;
  /** 已用容量 (GB) */
  used: number;
  /** 可用容量 (GB) */
  available: number;
  /** 使用率 (%) */
  usage: number;
}

/** 单个网络接口信息 */
export interface NetInterfaceInfo {
  /** 接口名称 */
  name: string;
  /** 接收速率 (KB/s) */
  rx_sec: number;
  /** 发送速率 (KB/s) */
  tx_sec: number;
}

/** 客户端上报的完整资源数据 */
export interface ReportData {
  /** 服务器唯一标识 */
  serverId: string;
  /** 服务器名称 */
  serverName: string;
  /** 操作系统平台 (linux / win32 / darwin) */
  platform: string;
  /** 操作系统详细信息 */
  osInfo: string;
  /** 主机名 */
  hostname: string;
  /** CPU 型号 */
  cpuModel: string;
  /** CPU 核心数 */
  cpuCores: number;
  /** CPU 使用率 (%) */
  cpuUsage: number;
  /** CPU 负载均衡 (1/5/15分钟) */
  loadAvg: number[];
  /** 总内存 (GB) */
  memTotal: number;
  /** 已用内存 (GB) */
  memUsed: number;
  /** 内存使用率 (%) */
  memUsage: number;
  /** 磁盘列表 */
  disks: DiskInfo[];
  /** 网络接口列表 */
  netInterfaces: NetInterfaceInfo[];
  /** 累计总入站流量 (字节) */
  totalRxBytes: number;
  /** 累计总出站流量 (字节) */
  totalTxBytes: number;
  /** 服务器运行时长 (秒) */
  uptime: number;
  /** 进程数 */
  processCount: number;
  /** 上报时间戳 (ms) */
  timestamp: number;
}

/** 在线服务器状态 (包含最后上报时间) */
export interface ServerStatus extends ReportData {
  /** 最后一次上报的时间戳 (ms) */
  lastReportAt: number;
  /** 是否在线 (超过10秒未上报视为离线) */
  online: boolean;
}
