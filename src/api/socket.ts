import { io, Socket } from 'socket.io-client'
import type { ServerStatus } from '../../shared/types'

const socket: Socket = io({
  autoConnect: true,
})

export { socket }
export type { ServerStatus }
