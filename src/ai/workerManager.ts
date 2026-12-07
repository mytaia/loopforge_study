// ai/workerManager.ts — Worker 生命周期管理（design §5.2，Q2 闭环）
// 懒创建；重开确认/退出/悔棋（gen++）时 terminateAiWorker() 立即释放（AC-18）

import { computeMove } from './search'
import type { AiRequest, AiResponse } from './worker'

let worker: Worker | null = null
let onResponse: ((resp: AiResponse) => void) | null = null

export function setAiResponseHandler(fn: ((resp: AiResponse) => void) | null): void {
  onResponse = fn
}

export function requestAiMove(req: AiRequest): void {
  if (typeof Worker === 'undefined') {
    // 无 Worker 环境降级：主线程同步计算（协议不变，结果仍带 gen）
    const move = computeMove(req.board, req.aiColor, req.difficulty, req.isFirstMove)
    if (onResponse) onResponse({ gen: req.gen, move })
    return
  }
  if (!worker) {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<AiResponse>) => {
      if (onResponse) onResponse(e.data)
    }
  }
  worker.postMessage(req)
}

/** 世代号变更时调用：terminate 旧 Worker，丢弃在途批次（§6-Q2-4） */
export function terminateAiWorker(): void {
  if (worker) {
    worker.terminate()
    worker = null
  }
}
