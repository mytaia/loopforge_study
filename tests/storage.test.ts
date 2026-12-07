// settings/stats 存储单测（AC-20/21/22 持久化侧，§9 可靠性）

import { beforeEach, describe, expect, it } from 'vitest'
import { loadSettings, saveSettings, DEFAULT_SETTINGS } from '../src/store/settings'
import { clearStats, loadStats, saveResult, DEFAULT_STATS } from '../src/store/stats'

class MemStorage {
  map = new Map<string, string>()
  getItem(k: string): string | null {
    return this.map.has(k) ? (this.map.get(k) as string) : null
  }
  setItem(k: string, v: string): void {
    this.map.set(k, String(v))
  }
  removeItem(k: string): void {
    this.map.delete(k)
  }
}

let storage: MemStorage

beforeEach(() => {
  storage = new MemStorage()
  ;(globalThis as unknown as { localStorage: unknown }).localStorage = storage
})

describe('settings（gomoku.settings.v1）', () => {
  it('无存储时回退默认值（默认 中等+执黑+开）', () => {
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS)
    expect(DEFAULT_SETTINGS.difficulty).toBe('medium')
    expect(DEFAULT_SETTINGS.playerColor).toBe('black')
  })

  it('保存后读取一致', () => {
    saveSettings({ difficulty: 'hard', playerColor: 'white', soundEnabled: false })
    expect(loadSettings()).toEqual({ difficulty: 'hard', playerColor: 'white', soundEnabled: false })
  })

  it('JSON 损坏回退默认值不崩溃', () => {
    storage.setItem('gomoku.settings.v1', '{broken json!!')
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS)
  })

  it('字段缺失回退默认值', () => {
    storage.setItem('gomoku.settings.v1', JSON.stringify({ difficulty: 'hard' }))
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS)
  })
})

describe('stats（gomoku.stats.v1）', () => {
  it('无战绩时回退默认值', () => {
    expect(loadStats()).toEqual(DEFAULT_STATS)
  })

  it('saveResult 计数与 byDifficulty 正确（AC-20）', () => {
    saveResult('hard', 'black', 'win', 41)
    saveResult('hard', 'white', 'loss', 33)
    saveResult('easy', 'black', 'draw', 225)
    const s = loadStats()
    expect(s.total).toBe(3)
    expect(s.win).toBe(1)
    expect(s.loss).toBe(1)
    expect(s.draw).toBe(1)
    expect(s.byDifficulty.hard).toEqual({ total: 2, win: 1, loss: 1, draw: 0 })
    expect(s.byDifficulty.easy).toEqual({ total: 1, win: 0, loss: 0, draw: 1 })
    expect(s.recent).toHaveLength(3)
    expect(s.recent[0]).toMatchObject({ difficulty: 'easy', result: 'draw', moves: 225 })
  })

  it('recent 最多保留 20 条，新在前（FR-63）', () => {
    for (let i = 0; i < 25; i++) {
      saveResult('medium', 'black', i % 2 === 0 ? 'win' : 'loss', 10 + i)
    }
    const s = loadStats()
    expect(s.recent).toHaveLength(20)
    expect(s.total).toBe(25)
    expect(s.recent[0].moves).toBe(34) // 最新一局（i=24）在最前
  })

  it('clearStats 清空后 UI 与 localStorage 同步（FR-64）', () => {
    saveResult('hard', 'black', 'win', 41)
    clearStats()
    expect(loadStats()).toEqual(DEFAULT_STATS)
    expect(JSON.parse(storage.getItem('gomoku.stats.v1') as string)).toEqual(DEFAULT_STATS)
  })

  it('JSON 损坏回退默认值不崩溃', () => {
    storage.setItem('gomoku.stats.v1', 'not-json')
    expect(loadStats()).toEqual(DEFAULT_STATS)
  })
})
