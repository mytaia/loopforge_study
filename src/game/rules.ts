// game/rules.ts — 规则判定纯函数（design §3.2，AC-06/07/08/10）
// 简单规则：五连（含长连 ≥6）即胜，无禁手；225 点落满无五连 → 平局

import { BOARD_SIZE, type Board, type Pos } from './board'

const DIRS: Array<[number, number]> = [
  [1, 0], // 横
  [0, 1], // 竖
  [1, 1], // 正斜 ↘
  [1, -1], // 反斜 ↙
]

export interface WinResult {
  won: boolean
  line: Pos[]
}

/**
 * 从落子点 (x,y) 向 4 方向双向扩展同色连续段；
 * 任一方向 total ≥5 即胜（含长连），返回该连线供高亮（FR-23）。
 */
export function checkWin(b: Board, x: number, y: number, c: 1 | 2): WinResult {
  if (b[y][x] !== c) return { won: false, line: [] } // 防御：落子点须为该色
  for (const [dx, dy] of DIRS) {
    const fwd: Pos[] = []
    const bwd: Pos[] = []
    let cx = x + dx
    let cy = y + dy
    while (cx >= 0 && cx < BOARD_SIZE && cy >= 0 && cy < BOARD_SIZE && b[cy][cx] === c) {
      fwd.push([cx, cy])
      cx += dx
      cy += dy
    }
    cx = x - dx
    cy = y - dy
    while (cx >= 0 && cx < BOARD_SIZE && cy >= 0 && cy < BOARD_SIZE && b[cy][cx] === c) {
      bwd.push([cx, cy])
      cx -= dx
      cy -= dy
    }
    const total = fwd.length + bwd.length + 1
    if (total >= 5) {
      bwd.reverse()
      return { won: true, line: [...bwd, [x, y], ...fwd] }
    }
  }
  return { won: false, line: [] }
}

/** 225 点全部落子且无五连 → 平局（FR-22） */
export function isFull(b: Board): boolean {
  for (const row of b) {
    for (const v of row) {
      if (v === 0) return false
    }
  }
  return true
}
