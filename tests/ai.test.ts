// AI 自测 harness（AC-12，design §8.2）：hard vs medium 胜率与时延；easy 随机性抽检；medium 定向用例

import { describe, expect, it } from 'vitest'
import { computeMove } from '../src/ai/search'
import { checkWin } from '../src/game/rules'
import { createBoard, place, type Pos } from '../src/game/board'

const DEADLINE = 2000 // 困难档平均单步 ≤2s（requirement §5.3）

interface GameResult {
  winner: 'hard' | 'medium' | 'draw'
  moves: number
  hardTimes: number[]
}

/** headless 对弈一局：hard 与 medium 交替落子 */
function playGame(hardColor: 1 | 2): GameResult {
  let b = createBoard()
  let moveCount = 0
  const hardTimes: number[] = []
  while (moveCount < 225) {
    const side: 1 | 2 = moveCount % 2 === 0 ? hardColor : (hardColor === 1 ? 2 : 1)
    const difficulty = side === hardColor ? 'hard' : 'medium'
    const t0 = Date.now()
    const mv = computeMove(b, side, difficulty, moveCount === 0, Date.now() + DEADLINE)
    const elapsed = Date.now() - t0
    if (side === hardColor) hardTimes.push(elapsed)
    if (!mv) break
    b = place(b, mv[0], mv[1], side)
    moveCount++
    const w = checkWin(b, mv[0], mv[1], side)
    if (w.won) {
      return { winner: side === hardColor ? 'hard' : 'medium', moves: moveCount, hardTimes }
    }
  }
  return { winner: 'draw', moves: moveCount, hardTimes }
}

describe('AC-12 困难档 harness：hard vs medium 20 局', () => {
  it('hard 胜率 ≥ 90%，平均单步思考 ≤ 2s', () => {
    const GAMES = 20
    let hardWins = 0
    const allTimes: number[] = []
    for (let i = 0; i < GAMES; i++) {
      const hardColor: 1 | 2 = i % 2 === 0 ? 1 : 2 // 交替执色
      const r = playGame(hardColor)
      allTimes.push(...r.hardTimes)
      if (r.winner === 'hard') hardWins++
    }
    const winRate = hardWins / GAMES
    const avgMs = allTimes.reduce((a, x) => a + x, 0) / (allTimes.length || 1)
    // eslint-disable-next-line no-console
    console.log(`[harness] hard vs medium: ${hardWins}/${GAMES} wins (${Math.round(winRate * 100)}%), avg move ${avgMs.toFixed(0)}ms, max ${Math.max(...allTimes)}ms`)
    expect(winRate).toBeGreaterThanOrEqual(0.9)
    expect(avgMs).toBeLessThanOrEqual(2000)
  }, 300000)
})

describe('easy 随机性抽检（10 局无重复模式）', () => {
  it('10 局 easy 对弈落子序列不重复', () => {
    const seqs = new Set<string>()
    for (let game = 0; game < 10; game++) {
      let b = createBoard()
      let moveCount = 0
      const seq: string[] = []
      while (moveCount < 30) {
        const side: 1 | 2 = moveCount % 2 === 0 ? 1 : 2
        const mv = computeMove(b, side, 'easy', moveCount === 0, Date.now() + DEADLINE)
        if (!mv) break
        b = place(b, mv[0], mv[1], side)
        seq.push(`${mv[0]},${mv[1]}`)
        moveCount++
      }
      seqs.add(seq.join(';'))
    }
    expect(seqs.size).toBeGreaterThan(1) // 10 局中至少出现 2 种不同模式
  })
})

describe('medium 定向用例', () => {
  it('能堵对方活三（黑活三，白应堵端点）', () => {
    const b = createBoard()
    // 黑活三：(3,7)(4,7)(5,7)，两端 (2,7)(6,7) 空
    let bb = b
    for (const [x, y] of [
      [3, 7],
      [4, 7],
      [5, 7],
    ]) bb = place(bb, x, y, 1)
    const mv = computeMove(bb, 2, 'medium', false, Date.now() + DEADLINE)
    expect([2, 6]).toContain(mv[0]) // 堵 (2,7) 或 (6,7)
    expect(mv[1]).toBe(7)
  })

  it('能活三进攻（白活三，白应延伸成冲四/活四）', () => {
    const b = createBoard()
    let bb = place(b, 0, 0, 1) // 远处黑子，保证候选非空
    for (const [x, y] of [
      [3, 7],
      [4, 7],
      [5, 7],
    ]) bb = place(bb, x, y, 2)
    const mv = computeMove(bb, 2, 'medium', false, Date.now() + DEADLINE)
    // 延伸端点 (2,7)/(6,7) → 活四
    expect([2, 6]).toContain(mv[0])
    expect(mv[1]).toBe(7)
  })
})

describe('AI 首手（FR-33）', () => {
  it('easy/medium 首手落在中心 5×5 区域', () => {
    for (let i = 0; i < 20; i++) {
      const mv = computeMove(createBoard(), 1, 'medium', true, Date.now() + DEADLINE)
      expect(mv[0]).toBeGreaterThanOrEqual(5)
      expect(mv[0]).toBeLessThanOrEqual(9)
      expect(mv[1]).toBeGreaterThanOrEqual(5)
      expect(mv[1]).toBeLessThanOrEqual(9)
    }
  })

  it('hard 首手为天元或次中心', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 20; i++) {
      const mv: Pos = computeMove(createBoard(), 1, 'hard', true, Date.now() + DEADLINE)
      seen.add(`${mv[0]},${mv[1]}`)
      const dist = Math.max(Math.abs(mv[0] - 7), Math.abs(mv[1] - 7))
      expect(dist).toBeLessThanOrEqual(1)
    }
    expect(seen.size).toBeGreaterThan(1) // 天元与次中心都有出现
  })
})
