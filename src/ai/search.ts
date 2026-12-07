// ai/search.ts — 三档 AI 算法（design §3.3 / requirement §5.3）
// easy: 纯随机合法点；medium: 贪心启发式；hard: Minimax + α-β，深度 4，迭代加深 + 2s 超时兜底

import { BOARD_SIZE, type Board, type Pos, emptyCells, neighbors1, place } from '../game/board'
import { checkWin } from '../game/rules'
import { centerWeight, evaluate, patternScore, type Color } from './evaluate'

export type Difficulty = 'easy' | 'medium' | 'hard'

export const WIN_BASE = 1e9
const MAX_DEPTH = 4
const NODE_BUDGET = 400000 // 硬安全上限，防搜索量失控
const DEFAULT_DEADLINE_MS = 2000 // 困难档平均单步 ≤2s（AC-12）

const opp = (c: Color): Color => (c === 1 ? 2 : 1)

/** AI 首手（FR-33）：hard → 天元或次中心；easy/medium → 中心 5×5 随机 */
export function firstMoveOf(difficulty: Difficulty): Pos {
  if (difficulty === 'hard') {
    // 天元 (7,7) 或次中心（天元四邻）
    const ring: Pos[] = [
      [7, 7],
      [6, 7],
      [8, 7],
      [7, 6],
      [7, 8],
    ]
    return ring[Math.floor(Math.random() * ring.length)]
  }
  const x = 5 + Math.floor(Math.random() * 5)
  const y = 5 + Math.floor(Math.random() * 5)
  return [x, y]
}

/** 简单档：纯随机合法点（不评估棋型） */
function randomMove(b: Board): Pos {
  const cells = emptyCells(b)
  if (cells.length === 0) return [7, 7]
  return cells[Math.floor(Math.random() * cells.length)]
}

/** 便宜走法排序（同色邻居越多越优先），降低 α-β 剪枝成本 */
function orderCandidates(b: Board, me: Color, cands: Pos[]): Pos[] {
  const scored = cands.map(([x, y]) => {
    let same = 0
    let enemy = 0
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || nx >= BOARD_SIZE || ny < 0 || ny >= BOARD_SIZE) continue
        const v = b[ny][nx]
        if (v === me) same++
        else if (v !== 0) enemy++
      }
    }
    return { pos: [x, y] as Pos, key: same * 2 + enemy }
  })
  scored.sort((a, b) => b.key - a.key)
  return scored.map((s) => s.pos)
}

/** 中等档：贪心启发式 —— 我方收益 + 对方威胁消除 × 0.9 + 中心增益 */
function greedyMove(b: Board, me: Color, cands: Pos[]): Pos {
  const enemy = opp(me)
  let best = cands[0]
  let bestScore = -Infinity
  for (const [x, y] of cands) {
    const nb = place(b, x, y, me)
    const gain = patternScore(nb, me) - patternScore(b, me) // 我方棋型收益
    const blocked = patternScore(b, enemy) - patternScore(nb, enemy) // 对方威胁消除（堵截）
    const center = centerWeight(nb, me) - centerWeight(b, me)
    const s = gain + 0.9 * blocked + center
    if (s > bestScore) {
      bestScore = s
      best = [x, y]
    }
  }
  return best
}

interface SearchState {
  nodes: number
  done: boolean // 超时/超预算中断标志
}

/** Negamax + α-β；返回以 me（走子方）视角的分数 */
function negamax(b: Board, me: Color, depth: number, alpha: number, beta: number, deadline: number, st: SearchState): number {
  if (st.done) return 0
  if (depth === 0) return evaluate(b, me)
  const cands = neighbors1(b)
  if (cands.length === 0) return 0 // 无子可下 → 平局
  let value = -Infinity
  for (const [x, y] of orderCandidates(b, me, cands)) {
    st.nodes++
    if (st.nodes > NODE_BUDGET || Date.now() > deadline) {
      st.done = true
      return value
    }
    const nb = place(b, x, y, me)
    if (checkWin(nb, x, y, me).won) return WIN_BASE - depth // 越快获胜分越高
    const child = -negamax(nb, opp(me), depth - 1, -beta, -alpha, deadline, st)
    if (st.done) return value
    if (child > value) value = child
    if (value >= beta) return value // β 剪枝
    if (value > alpha) alpha = value
  }
  return value
}

/** 根搜索：遍历根候选，返回最优点与是否中断 */
function searchRoot(b: Board, me: Color, depth: number, deadline: number): { move: Pos; done: boolean } {
  const st: SearchState = { nodes: 0, done: false }
  const cands = orderCandidates(b, me, neighbors1(b))
  let best = cands[0]
  let bestScore = -Infinity
  for (const [x, y] of cands) {
    st.nodes++
    if (st.nodes > NODE_BUDGET || Date.now() > deadline) {
      st.done = true
      break
    }
    const nb = place(b, x, y, me)
    if (checkWin(nb, x, y, me).won) return { move: [x, y], done: false } // 直接连五
    const child = -negamax(nb, opp(me), depth - 1, -Infinity, Infinity, deadline, st)
    if (st.done) break
    if (child > bestScore) {
      bestScore = child
      best = [x, y]
    }
  }
  return { move: best, done: st.done }
}

/** 困难档：迭代加深 1→4 层；任一层超时则返回当前最优（2s 兜底） */
function hardMove(b: Board, me: Color, deadline: number): Pos {
  const cands = neighbors1(b)
  if (cands.length === 0) return [7, 7]
  let best = orderCandidates(b, me, cands)[0]
  for (let depth = 1; depth <= MAX_DEPTH; depth++) {
    const r = searchRoot(b, me, depth, deadline)
    if (r.done) break // 超时兜底：保留已完成的浅层最优
    best = r.move
  }
  return best
}

export function computeMove(
  b: Board,
  aiColor: Color,
  difficulty: Difficulty,
  isFirstMove: boolean,
  deadline: number = Date.now() + DEFAULT_DEADLINE_MS,
): Pos {
  if (isFirstMove) return firstMoveOf(difficulty)
  if (difficulty === 'easy') return randomMove(b)
  const cands = neighbors1(b)
  if (cands.length === 0) return [7, 7]
  if (difficulty === 'medium') return greedyMove(b, aiColor, cands)
  return hardMove(b, aiColor, deadline)
}
