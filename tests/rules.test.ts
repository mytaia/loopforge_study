// rules + board 单测（AC-03/05/06/07/08/10）

import { describe, expect, it } from 'vitest'
import { checkWin, isFull } from '../src/game/rules'
import { createBoard, isEmpty, place, type Board } from '../src/game/board'

function mkBoard(fill: Array<[number, number, number]>): Board {
  const b = createBoard()
  for (const [x, y, c] of fill) b[y][x] = c
  return b
}

describe('checkWin（FR-20/21）', () => {
  it('横向五连判胜并返回连线', () => {
    let b = mkBoard([
      [0, 7, 1],
      [1, 7, 1],
      [2, 7, 1],
      [3, 7, 1],
    ])
    b = place(b, 4, 7, 1) // 落第 5 子后判定
    const r = checkWin(b, 4, 7, 1)
    expect(r.won).toBe(true)
    expect(r.line).toEqual([
      [0, 7],
      [1, 7],
      [2, 7],
      [3, 7],
      [4, 7],
    ])
  })

  it('竖向五连判胜', () => {
    let b = mkBoard([
      [7, 0, 2],
      [7, 1, 2],
      [7, 2, 2],
      [7, 3, 2],
    ])
    b = place(b, 7, 4, 2)
    expect(checkWin(b, 7, 4, 2).won).toBe(true)
  })

  it('正斜（↘）五连判胜', () => {
    let b = mkBoard([
      [0, 0, 1],
      [1, 1, 1],
      [2, 2, 1],
      [3, 3, 1],
    ])
    b = place(b, 4, 4, 1)
    expect(checkWin(b, 4, 4, 1).won).toBe(true)
  })

  it('反斜（↙）五连判胜', () => {
    let b = mkBoard([
      [4, 0, 2],
      [3, 1, 2],
      [2, 2, 2],
      [1, 3, 2],
    ])
    b = place(b, 0, 4, 2)
    expect(checkWin(b, 0, 4, 2).won).toBe(true)
  })

  it('边角五连判胜（左上角横向）', () => {
    let b = mkBoard([
      [0, 0, 1],
      [1, 0, 1],
      [2, 0, 1],
      [3, 0, 1],
    ])
    b = place(b, 4, 0, 1)
    expect(checkWin(b, 4, 0, 1).won).toBe(true)
  })

  it('边角五连判胜（右下角反斜）', () => {
    let b = mkBoard([
      [14, 14, 1],
      [13, 13, 1],
      [12, 12, 1],
      [11, 11, 1],
    ])
    b = place(b, 10, 10, 1)
    expect(checkWin(b, 10, 10, 1).won).toBe(true)
  })

  it('长连（6 连）同样判胜（简单规则，FR-21）', () => {
    let b = mkBoard([
      [0, 7, 1],
      [1, 7, 1],
      [2, 7, 1],
      [3, 7, 1],
      [4, 7, 1],
    ])
    b = place(b, 5, 7, 1)
    const r = checkWin(b, 5, 7, 1)
    expect(r.won).toBe(true)
    expect(r.line.length).toBe(6)
  })

  it('四连未胜', () => {
    let b = mkBoard([
      [0, 7, 1],
      [1, 7, 1],
      [2, 7, 1],
      [3, 7, 1],
    ])
    expect(checkWin(b, 3, 7, 1).won).toBe(false)
  })

  it('被隔断的棋型不判胜', () => {
    const b = mkBoard([
      [0, 7, 1],
      [1, 7, 1],
      [2, 7, 2], // 白子隔断
      [3, 7, 1],
      [4, 7, 1],
    ])
    expect(checkWin(b, 4, 7, 1).won).toBe(false)
  })
})

describe('isFull（FR-22 平局）', () => {
  it('空棋盘不满', () => {
    expect(isFull(createBoard())).toBe(false)
  })

  it('225 点填满且无五连 → 平局（周期 4 填充保证任意方向无五连）', () => {
    const b = createBoard()
    for (let y = 0; y < 15; y++) {
      for (let x = 0; x < 15; x++) {
        b[y][x] = (x + 2 * y) % 4 < 2 ? 1 : 2
      }
    }
    expect(isFull(b)).toBe(true)
    // 任意方向最长连子 ≤2，无五连
    expect(checkWin(b, 14, 14, b[14][14] as 1 | 2).won).toBe(false)
    expect(checkWin(b, 0, 0, b[0][0] as 1 | 2).won).toBe(false)
  })
})

describe('board（AC-03/05）', () => {
  it('place 不可变：返回新棋盘且原棋盘不变', () => {
    const b = createBoard()
    const nb = place(b, 7, 7, 1)
    expect(nb[7][7]).toBe(1)
    expect(b[7][7]).toBe(0)
  })

  it('isEmpty 查询', () => {
    const b = place(createBoard(), 3, 3, 2)
    expect(isEmpty(b, 3, 3)).toBe(false)
    expect(isEmpty(b, 4, 4)).toBe(true)
  })
})
