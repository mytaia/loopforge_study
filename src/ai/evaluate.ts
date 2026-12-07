// ai/evaluate.ts — 棋型评分表与评估函数（design §3.3）
// 连五 100000 > 活四 10000 > 冲四/活三 1000 > 眠三 100 > 活二 100 > 眠二 10 > 单子 1

import { BOARD_SIZE, type Board } from '../game/board'

export type Color = 1 | 2

const SCORE_FIVE = 100000
const SCORE_OPEN_FOUR = 10000
const SCORE_FOUR = 1000 // 冲四
const SCORE_OPEN_THREE = 1000 // 活三
const SCORE_THREE = 100 // 眠三
const SCORE_OPEN_TWO = 100 // 活二
const SCORE_TWO = 10 // 眠二
const SCORE_ONE = 1

const DIRS: Array<[number, number]> = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
]

function inBoard(x: number, y: number): boolean {
  return x >= 0 && x < BOARD_SIZE && y >= 0 && y < BOARD_SIZE
}

/** 单条棋型分值：按连续长度 L 与两端是否开放分类 */
function runScore(length: number, openEnds: number): number {
  if (length >= 5) return SCORE_FIVE
  if (length === 4) return openEnds >= 2 ? SCORE_OPEN_FOUR : SCORE_FOUR
  if (length === 3) return openEnds >= 2 ? SCORE_OPEN_THREE : SCORE_THREE
  if (length === 2) return openEnds >= 2 ? SCORE_OPEN_TWO : SCORE_TWO
  return SCORE_ONE
}

/**
 * 单次遍历同时统计黑白双方棋型分（避免重复扫描）。
 * 每条 run 只从其起点计一次：要求前一个格子不同色或越界。
 */
export function patternScores(b: Board): [number, number] {
  const scores: [number, number] = [0, 0]
  for (let y = 0; y < BOARD_SIZE; y++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      const c = b[y][x]
      if (c === 0) continue
      for (const [dx, dy] of DIRS) {
        // 只统计以 (x,y) 为起点的 run
        const px = x - dx
        const py = y - dy
        if (inBoard(px, py) && b[py][px] === c) continue
        let length = 1
        let openEnds = 0
        let cx = x + dx
        let cy = y + dy
        while (inBoard(cx, cy) && b[cy][cx] === c) {
          length++
          cx += dx
          cy += dy
        }
        if (!inBoard(cx, cy)) openEnds++
        else if (b[cy][cx] === 0) openEnds++
        cx = x - dx
        cy = y - dy
        if (!inBoard(cx, cy)) openEnds++
        else if (b[cy][cx] === 0) openEnds++
        scores[c - 1] += runScore(length, Math.min(openEnds, 2))
      }
    }
  }
  return scores
}

export function patternScore(b: Board, color: Color): number {
  const [black, white] = patternScores(b)
  return color === 1 ? black : white
}

/** 中心位置权重：距天元越近分越高（困难档评估用） */
export function centerWeight(b: Board, color: Color): number {
  let w = 0
  for (let y = 0; y < BOARD_SIZE; y++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      if (b[y][x] !== color) continue
      const dist = Math.max(Math.abs(x - 7), Math.abs(y - 7))
      w += Math.max(0, 6 - dist) * 3
    }
  }
  return w
}

/**
 * 困难档叶评估（以 me 视角）：双方棋型分差 + 中心权重差。
 */
export function evaluate(b: Board, me: Color): number {
  const [black, white] = patternScores(b)
  const my = me === 1 ? black : white
  const op = me === 1 ? white : black
  const center = centerWeight(b, me) - centerWeight(b, (me === 1 ? 2 : 1) as Color)
  return my - op + center * 0.5
}
