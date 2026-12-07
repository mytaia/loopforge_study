// game/board.ts — 棋盘纯数据模型（design §4.2 契约）
// 15×15 交叉点；0=空 1=黑 2=白；所有函数不可变操作

export const BOARD_SIZE = 15
export type Board = number[][]
export type Pos = [number, number]

export function createBoard(): Board {
  return Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(0))
}

export function cloneBoard(b: Board): Board {
  return b.map((row) => row.slice())
}

export function place(b: Board, x: number, y: number, c: 1 | 2): Board {
  const nb = cloneBoard(b)
  nb[y][x] = c
  return nb
}

export function isEmpty(b: Board, x: number, y: number): boolean {
  return b[y][x] === 0
}

export function countPieces(b: Board): number {
  let n = 0
  for (const row of b) {
    for (const v of row) {
      if (v !== 0) n++
    }
  }
  return n
}

export function boardsEqual(a: Board, b: Board): boolean {
  for (let y = 0; y < BOARD_SIZE; y++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      if (a[y][x] !== b[y][x]) return false
    }
  }
  return true
}

/**
 * 候选点：已有棋子 Chebyshev 距离 ≤1 的空位（design §3.3：困难档候选 ≤40）。
 * 棋盘非空时返回值不为空；空棋盘由调用方走「AI 首手」分支。
 */
export function neighbors1(b: Board): Pos[] {
  const seen = new Set<number>()
  for (let y = 0; y < BOARD_SIZE; y++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      if (b[y][x] === 0) continue
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue
          const nx = x + dx
          const ny = y + dy
          if (nx < 0 || nx >= BOARD_SIZE || ny < 0 || ny >= BOARD_SIZE) continue
          if (b[ny][nx] !== 0) continue
          seen.add(ny * BOARD_SIZE + nx)
        }
      }
    }
  }
  return Array.from(seen, (k) => [k % BOARD_SIZE, Math.floor(k / BOARD_SIZE)] as Pos)
}

/** 全部空位（简单档纯随机用） */
export function emptyCells(b: Board): Pos[] {
  const out: Pos[] = []
  for (let y = 0; y < BOARD_SIZE; y++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      if (b[y][x] === 0) out.push([x, y])
    }
  }
  return out
}
