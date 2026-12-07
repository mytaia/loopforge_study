// store/stats.ts — gomoku.stats.v1 读写（容错，recent≤20 新在前，design §3.6 / requirement §5.4）

import { isDifficulty, isPlayerColor, type Difficulty, type PlayerColor } from './settings'

export type Result = 'win' | 'loss' | 'draw'

export interface RecentEntry {
  time: number
  difficulty: Difficulty
  playerColor: PlayerColor
  result: Result
  moves: number
}

export interface DifficultyStat {
  total: number
  win: number
  loss: number
  draw: number
}

export interface Stats {
  total: number
  win: number
  loss: number
  draw: number
  byDifficulty: Record<Difficulty, DifficultyStat>
  recent: RecentEntry[]
}

const KEY = 'gomoku.stats.v1'
const RECENT_MAX = 20

export const DEFAULT_STATS: Stats = {
  total: 0,
  win: 0,
  loss: 0,
  draw: 0,
  byDifficulty: {
    easy: { total: 0, win: 0, loss: 0, draw: 0 },
    medium: { total: 0, win: 0, loss: 0, draw: 0 },
    hard: { total: 0, win: 0, loss: 0, draw: 0 },
  },
  recent: [],
}

function getStorage(): Storage | null {
  try {
    return (globalThis as unknown as { localStorage?: Storage }).localStorage ?? null
  } catch {
    return null
  }
}

function emptyDifficultyStat(): DifficultyStat {
  return { total: 0, win: 0, loss: 0, draw: 0 }
}

function isResult(v: unknown): v is Result {
  return v === 'win' || v === 'loss' || v === 'draw'
}

/** 读取并校验；损坏/缺失回退默认值，不崩溃 */
export function loadStats(): Stats {
  const storage = getStorage()
  if (!storage) return structuredClone(DEFAULT_STATS)
  try {
    const raw = storage.getItem(KEY)
    if (!raw) return structuredClone(DEFAULT_STATS)
    const parsed = JSON.parse(raw) as Partial<Stats>
    const byDifficulty: Record<Difficulty, DifficultyStat> = {
      easy: { ...emptyDifficultyStat(), ...(parsed.byDifficulty?.easy ?? {}) },
      medium: { ...emptyDifficultyStat(), ...(parsed.byDifficulty?.medium ?? {}) },
      hard: { ...emptyDifficultyStat(), ...(parsed.byDifficulty?.hard ?? {}) },
    }
    const recent = Array.isArray(parsed.recent)
      ? parsed.recent
          .filter(
            (e): e is RecentEntry =>
              e &&
              typeof e.time === 'number' &&
              isResult(e.result) &&
              typeof e.moves === 'number' &&
              isDifficulty(e.difficulty) && // m-3：difficulty/playerColor 校验，防坏数据渲染「undefined · 执undefined」
              isPlayerColor(e.playerColor),
          )
          .slice(0, RECENT_MAX)
      : []
    return {
      total: typeof parsed.total === 'number' ? parsed.total : 0,
      win: typeof parsed.win === 'number' ? parsed.win : 0,
      loss: typeof parsed.loss === 'number' ? parsed.loss : 0,
      draw: typeof parsed.draw === 'number' ? parsed.draw : 0,
      byDifficulty,
      recent,
    }
  } catch {
    return structuredClone(DEFAULT_STATS)
  }
}

/** 结算时写入：计数 + byDifficulty + recent（新在前，最多 20 条） */
export function saveResult(difficulty: Difficulty, playerColor: PlayerColor, result: Result, moves: number): void {
  const storage = getStorage()
  const stats = loadStats()
  stats.total += 1
  stats[result] += 1
  const d = stats.byDifficulty[difficulty]
  d.total += 1
  d[result] += 1
  stats.recent.unshift({ time: Date.now(), difficulty, playerColor, result, moves })
  if (stats.recent.length > RECENT_MAX) stats.recent.length = RECENT_MAX
  if (!storage) return
  try {
    storage.setItem(KEY, JSON.stringify(stats))
  } catch {
    // 配额满/隐私模式：静默降级
  }
}

/** 清空战绩：UI 与 localStorage 同步（FR-64） */
export function clearStats(): void {
  const storage = getStorage()
  if (!storage) return
  try {
    storage.setItem(KEY, JSON.stringify(structuredClone(DEFAULT_STATS)))
  } catch {
    // 静默降级
  }
}
