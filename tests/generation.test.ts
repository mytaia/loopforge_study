// 世代号与 Worker 生命周期单测（AC-17/18，§6-Q2 闭环）

import { describe, expect, it, vi } from 'vitest'
import { reducer, initState } from '../src/store/gameReducer'
import { requestAiMove, setAiResponseHandler, terminateAiWorker } from '../src/ai/workerManager'
import { createBoard } from '../src/game/board'

describe('世代号丢弃（AC-17）', () => {
  it('AI_THINKING 中重开后，旧 gen 的 AI 结果被静默丢弃；新 gen 正常应用', () => {
    // 执白开局：AI（黑）先手思考中
    let s = reducer(initState(), { type: 'START_GAME', playerColor: 'white' })
    expect(s.phase).toBe('AI_THINKING')
    const staleGen = s.gen

    // 重开（gen++，执白仍是 AI 先手）
    s = reducer(s, { type: 'RESTART', playerColor: 'white' })
    expect(s.gen).toBe(staleGen + 1)
    expect(s.board[7][7]).toBe(0)

    // 旧 Worker 的迟到结果（gen=staleGen）→ 不落子、不改棋盘
    const afterStale = s
    s = reducer(s, { type: 'AI_MOVE', x: 7, y: 8, gen: staleGen })
    expect(s).toEqual(afterStale)

    // 新 gen 的结果正常应用（AI 执黑，落 (x=7,y=8) → board[8][7]）
    s = reducer(s, { type: 'AI_MOVE', x: 7, y: 8, gen: s.gen })
    expect(s.board[8][7]).toBe(1)
    expect(s.phase).toBe('PLAYING')
    expect(s.turn).toBe('player')
  })

  it('退出后旧 gen 结果同样丢弃', () => {
    let s = reducer(initState(), { type: 'START_GAME', playerColor: 'white' })
    const staleGen = s.gen
    s = reducer(s, { type: 'EXIT' })
    expect(s.view).toBe('settings')
    s = reducer(s, { type: 'AI_MOVE', x: 7, y: 7, gen: staleGen })
    expect(s.view).toBe('settings')
    expect(s.moveCount).toBe(0)
  })

  it('悔棋 gen++，在途结果防御性丢弃', () => {
    let s = reducer(initState(), { type: 'START_GAME', playerColor: 'black' })
    s = reducer(s, { type: 'PLACE', x: 7, y: 7 })
    s = reducer(s, { type: 'AI_MOVE', x: 8, y: 7, gen: s.gen })
    const genBefore = s.gen
    s = reducer(s, { type: 'UNDO' })
    expect(s.gen).toBe(genBefore + 1)
    const before = s
    s = reducer(s, { type: 'AI_MOVE', x: 7, y: 7, gen: genBefore })
    expect(s).toEqual(before)
  })
})

describe('Worker terminate 生命周期（AC-18）', () => {
  it('terminate 后旧 Worker 被销毁，引用清空；再次请求新建', () => {
    const created: Array<{ postMessage: ReturnType<typeof vi.fn>; terminate: ReturnType<typeof vi.fn> }> = []
    class MockWorker {
      postMessage = vi.fn()
      terminate = vi.fn()
      constructor() {
        created.push(this)
      }
    }
    const g = globalThis as unknown as { Worker: unknown }
    const original = g.Worker
    g.Worker = MockWorker
    try {
      setAiResponseHandler(() => {})
      const board = createBoard()
      requestAiMove({ gen: 1, board, aiColor: 2, difficulty: 'hard', isFirstMove: true })
      expect(created).toHaveLength(1)
      expect(created[0].postMessage).toHaveBeenCalledTimes(1)
      terminateAiWorker()
      expect(created[0].terminate).toHaveBeenCalledTimes(1)
      requestAiMove({ gen: 2, board, aiColor: 2, difficulty: 'hard', isFirstMove: true })
      expect(created).toHaveLength(2) // 新局按需新建
    } finally {
      g.Worker = original
    }
  })

  it('无 Worker 环境降级：同步计算并回调（协议不变）', () => {
    const g = globalThis as unknown as { Worker: unknown }
    const original = g.Worker
    g.Worker = undefined
    try {
      const handler = vi.fn()
      setAiResponseHandler(handler)
      requestAiMove({ gen: 9, board: createBoard(), aiColor: 1, difficulty: 'easy', isFirstMove: true })
      expect(handler).toHaveBeenCalledTimes(1)
      const resp = handler.mock.calls[0][0]
      expect(resp.gen).toBe(9)
      expect(resp.move).not.toBeNull()
      setAiResponseHandler(null)
    } finally {
      g.Worker = original
    }
  })
})
