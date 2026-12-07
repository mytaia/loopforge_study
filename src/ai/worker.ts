// ai/worker.ts — Web Worker 入口（design §4.1 消息协议）
// 主线程 → Worker: { gen, board, aiColor, difficulty, isFirstMove }
// Worker → 主线程: { gen, move }；gen 原样回传供主线程世代号校验（§6-Q2）

import { type Board } from '../game/board'
import { computeMove, type Difficulty } from './search'

export interface AiRequest {
  gen: number
  board: Board
  aiColor: 1 | 2
  difficulty: Difficulty
  isFirstMove: boolean
}

export interface AiResponse {
  gen: number
  move: [number, number] | null
}

self.onmessage = (e: MessageEvent<AiRequest>) => {
  const req = e.data
  if (!req || typeof req.gen !== 'number' || !req.board) return
  const respond = (move: [number, number] | null) => {
    const resp: AiResponse = { gen: req.gen, move }
    ;(self as unknown as Worker).postMessage(resp)
  }
  // 简单档 300–800ms 随机思考延迟（requirement §5.3）
  if (req.difficulty === 'easy') {
    const delay = 300 + Math.floor(Math.random() * 500)
    setTimeout(() => respond(computeMove(req.board, req.aiColor, req.difficulty, req.isFirstMove)), delay)
    return
  }
  respond(computeMove(req.board, req.aiColor, req.difficulty, req.isFirstMove))
}
