// gameReducer 单测（AC-13/14/15/16/17/19）

import { describe, expect, it } from 'vitest'
import { reducer, initState } from '../src/store/gameReducer'

function startBlack() {
  return reducer(initState(), { type: 'START_GAME', playerColor: 'black' })
}

function startWhite() {
  return reducer(initState(), { type: 'START_GAME', playerColor: 'white' })
}

describe('开局（AC-01/02）', () => {
  it('执黑开局：玩家先手，PLAYING，gen=1', () => {
    const s = startBlack()
    expect(s.view).toBe('game')
    expect(s.phase).toBe('PLAYING')
    expect(s.turn).toBe('player')
    expect(s.moveCount).toBe(0)
    expect(s.undosLeft).toBe(3)
    expect(s.gen).toBe(1)
  })

  it('执白开局：AI 先手，AI_THINKING', () => {
    const s = startWhite()
    expect(s.phase).toBe('AI_THINKING')
    expect(s.turn).toBe('ai')
  })
})

describe('落子与回合流转（AC-19）', () => {
  it('玩家落子后进入 AI_THINKING，步数 +1', () => {
    let s = startBlack()
    s = reducer(s, { type: 'PLACE', x: 7, y: 7 })
    expect(s.moveCount).toBe(1)
    expect(s.phase).toBe('AI_THINKING')
    expect(s.turn).toBe('ai')
    expect(s.lastMove).toEqual([7, 7])
  })

  it('AI 落子（gen 匹配）后回到玩家回合', () => {
    let s = startBlack()
    s = reducer(s, { type: 'PLACE', x: 7, y: 7 })
    s = reducer(s, { type: 'AI_MOVE', x: 8, y: 7, gen: s.gen })
    expect(s.moveCount).toBe(2)
    expect(s.phase).toBe('PLAYING')
    expect(s.turn).toBe('player')
  })

  it('点击已占点无效（FR-12）', () => {
    let s = startBlack()
    s = reducer(s, { type: 'PLACE', x: 7, y: 7 })
    const before = s
    s = reducer(s, { type: 'PLACE', x: 7, y: 7 })
    expect(s).toEqual(before)
  })

  it('AI_THINKING 中玩家落子无效（未轮到玩家）', () => {
    let s = startBlack()
    s = reducer(s, { type: 'PLACE', x: 7, y: 7 })
    expect(s.phase).toBe('AI_THINKING')
    expect(reducer(s, { type: 'PLACE', x: 8, y: 8 })).toEqual(s)
  })
})

describe('胜负与平局（AC-06/07/08）', () => {
  it('玩家五连 → GAME_OVER win + 连线', () => {
    let s = startBlack()
    // 玩家在 (0..3,7) 落子，AI 每次应手到远处 (x,0)
    for (let i = 0; i < 4; i++) {
      s = reducer(s, { type: 'PLACE', x: i, y: 7 })
      s = reducer(s, { type: 'AI_MOVE', x: i, y: 0, gen: s.gen })
    }
    s = reducer(s, { type: 'PLACE', x: 4, y: 7 })
    expect(s.phase).toBe('GAME_OVER')
    expect(s.result).toBe('win')
    expect(s.winningLine).toEqual([
      [0, 7],
      [1, 7],
      [2, 7],
      [3, 7],
      [4, 7],
    ])
  })

  it('AI 五连 → 玩家失败', () => {
    let s = startBlack()
    for (let i = 0; i < 4; i++) {
      s = reducer(s, { type: 'PLACE', x: i, y: 14 })
      s = reducer(s, { type: 'AI_MOVE', x: i, y: 0, gen: s.gen })
    }
    s = reducer(s, { type: 'PLACE', x: 5, y: 14 }) // 玩家第 5 手（不连五），触发 AI 应手
    s = reducer(s, { type: 'AI_MOVE', x: 4, y: 0, gen: s.gen }) // AI 连五
    expect(s.phase).toBe('GAME_OVER')
    expect(s.result).toBe('loss')
    expect(s.winningLine).not.toBeNull()
  })

  it('棋盘落满无五连 → 平局', () => {
    let s = startBlack()
    // 终局图案：周期 4 填充（任意方向最长连子 ≤2，无五连）；
    // 按颜色分组指针取子，保证玩家/AI 严格轮流落子
    const cells1: Array<[number, number]> = []
    const cells2: Array<[number, number]> = []
    for (let y = 0; y < 15; y++) {
      for (let x = 0; x < 15; x++) {
        if ((x + 2 * y) % 4 < 2) cells1.push([x, y])
        else cells2.push([x, y])
      }
    }
    let i1 = 0
    let i2 = 0
    for (let n = 0; n < 225 && s.phase !== 'GAME_OVER'; n++) {
      if (s.turn === 'player') {
        const [x, y] = i1 < cells1.length ? cells1[i1++] : cells2[i2++]
        s = reducer(s, { type: 'PLACE', x, y })
      } else {
        const [x, y] = i2 < cells2.length ? cells2[i2++] : cells1[i1++]
        s = reducer(s, { type: 'AI_MOVE', x, y, gen: s.gen })
      }
    }
    expect(s.moveCount).toBe(225)
    expect(s.phase).toBe('GAME_OVER')
    expect(s.result).toBe('draw')
  })
})

describe('悔棋（FR-40~42，AC-13/14）', () => {
  it('悔棋回退两步：棋盘/步数/回合同步', () => {
    let s = startBlack()
    s = reducer(s, { type: 'PLACE', x: 7, y: 7 })
    s = reducer(s, { type: 'AI_MOVE', x: 8, y: 7, gen: s.gen })
    expect(s.moveCount).toBe(2)
    s = reducer(s, { type: 'UNDO' })
    expect(s.moveCount).toBe(0)
    expect(s.phase).toBe('PLAYING')
    expect(s.turn).toBe('player')
    expect(s.board[7][7]).toBe(0)
    expect(s.board[8][7]).toBe(0)
    expect(s.undosLeft).toBe(2)
  })

  it('悔棋两步但不回到空盘（保留更早局面）', () => {
    let s = startBlack()
    s = reducer(s, { type: 'PLACE', x: 7, y: 7 })
    s = reducer(s, { type: 'AI_MOVE', x: 8, y: 7, gen: s.gen })
    s = reducer(s, { type: 'PLACE', x: 6, y: 7 })
    s = reducer(s, { type: 'AI_MOVE', x: 5, y: 7, gen: s.gen })
    s = reducer(s, { type: 'UNDO' })
    expect(s.moveCount).toBe(2)
    expect(s.board[7][7]).toBe(1)
    expect(s.board[6][7]).toBe(0)
    expect(s.turn).toBe('player')
  })

  it('AI_THINKING 中悔棋禁用（FR-42）', () => {
    let s = startBlack()
    s = reducer(s, { type: 'PLACE', x: 7, y: 7 })
    const before = s
    expect(reducer(s, { type: 'UNDO' })).toEqual(before)
  })

  it('不足两步时悔棋禁用', () => {
    let s = startBlack()
    s = reducer(s, { type: 'PLACE', x: 7, y: 7 })
    s = reducer(s, { type: 'AI_MOVE', x: 8, y: 7, gen: s.gen })
    s = reducer(s, { type: 'UNDO' }) // 回到空盘
    const before = s
    expect(reducer(s, { type: 'UNDO' })).toEqual(before) // moveCount=0 <2
  })

  it('第 4 次悔棋禁用（上限 3，FR-41）', () => {
    let s = startBlack()
    for (let round = 0; round < 3; round++) {
      s = reducer(s, { type: 'PLACE', x: 7, y: 7 })
      s = reducer(s, { type: 'AI_MOVE', x: 8, y: 7, gen: s.gen })
      s = reducer(s, { type: 'UNDO' })
    }
    expect(s.undosLeft).toBe(0)
    // 已回到空盘，再构造两步局面验证禁用
    s = reducer(s, { type: 'PLACE', x: 7, y: 7 })
    s = reducer(s, { type: 'AI_MOVE', x: 8, y: 7, gen: s.gen })
    const before = s
    expect(reducer(s, { type: 'UNDO' })).toEqual(before)
  })
})

describe('重新开始与退出（Q1，AC-15/16）', () => {
  it('重新开始：保留设置、清空棋盘、gen++、立即可落子', () => {
    let s = startBlack()
    s = reducer(s, { type: 'PLACE', x: 7, y: 7 })
    s = reducer(s, { type: 'AI_MOVE', x: 8, y: 7, gen: s.gen })
    const genBefore = s.gen
    s = reducer(s, { type: 'RESTART', playerColor: 'black' })
    expect(s.board[7][7]).toBe(0)
    expect(s.board[8][7]).toBe(0)
    expect(s.moveCount).toBe(0)
    expect(s.undosLeft).toBe(3)
    expect(s.gen).toBe(genBefore + 1)
    expect(s.settings.playerColor).toBe('black')
    expect(s.phase).toBe('PLAYING')
    expect(s.turn).toBe('player')
  })

  it('重新开始（执白）：AI 先手重新思考', () => {
    let s = startWhite()
    s = reducer(s, { type: 'AI_MOVE', x: 7, y: 7, gen: s.gen })
    s = reducer(s, { type: 'PLACE', x: 8, y: 8 })
    s = reducer(s, { type: 'RESTART', playerColor: 'white' })
    expect(s.phase).toBe('AI_THINKING')
    expect(s.turn).toBe('ai')
  })

  it('退出：返回设置视图', () => {
    const s = startBlack()
    expect(reducer(s, { type: 'EXIT' }).view).toBe('settings')
  })
})
