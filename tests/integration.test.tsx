// tests/integration.test.tsx — 组件级端到端集成测试（jsdom，AC-01~AC-22/AC-28 主链路）
// 覆盖：设置视图渲染 → 开局 → 落子/AI 应手 → 悔棋矩阵 → 重开确认 → 退出 → 结算写战绩 → 清空 → 刷新回设置视图。
//
// AI 传输层 mock 说明：mock workerManager.requestAiMove，令 AI 恒定占 row 14 依次落子
// （避开玩家脚本横线 row 7 x=5..9，每次响应均为空格）。AI 算法本身由 tests/ai.test.ts
// 真实 harness 验证（hard vs medium 20/20）；本文件只验证 App 接线与副作用编排，不重复测算法。
// 另：本环境无 Worker，workerManager 本来就在 jsdom 下降级为同步计算，mock 不改变协议语义。
//
// AC-24/25/26/27（热区/误触率/断点/焦点）与 AC-23（可闻性）需真机/DevTools，见 test-report.md 未验证范围。

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../src/App'
import type { AiRequest, AiResponse } from '../src/ai/worker'

// AI 恒定占 row 14 从左到右依次落子（避开玩家脚本横线 row 7 x=5..9；每次响应均为空格）：
// 确定性脚本，避免贪心 AI 随机占格破坏脚本（对局逻辑不受影响）
let aiSeq = 0
vi.mock('../src/ai/workerManager', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/ai/workerManager')>()
  let handler: ((resp: AiResponse) => void) | null = null
  return {
    setAiResponseHandler: (fn: ((resp: AiResponse) => void) | null) => {
      handler = fn
      actual.setAiResponseHandler(fn)
    },
    requestAiMove: (req: AiRequest) => {
      queueMicrotask(() => handler?.({ gen: req.gen, move: [aiSeq, 14] }))
      aiSeq += 1
    },
    terminateAiWorker: actual.terminateAiWorker,
  }
})

const HOT_ZONES = 'svg.board circle[role="button"]'

function hotZone(x: number, y: number): HTMLElement {
  const zones = document.querySelectorAll<HTMLElement>(HOT_ZONES)
  expect(zones.length).toBe(225) // 225 交叉点（AC-03）
  return zones[y * 15 + x]
}

function pieceCircles(): SVGElement[] {
  return Array.from(document.querySelectorAll<SVGElement>('svg.board circle.piece'))
}

async function confirmModal(): Promise<HTMLElement> {
  // Modal.confirm 异步渲染：轮询等待 .ant-modal-confirm（antd Modal 默认 role=document，非 dialog）
  for (let i = 0; i < 100; i++) {
    const modal = document.querySelector('.ant-modal-confirm')
    if (modal) return modal as HTMLElement
    await new Promise((r) => setTimeout(r, 20))
  }
  throw new Error('Modal.confirm 未出现')
}

/** antd 会在 CJK 按钮文案中插入空格（「清空」→「清 空」），用容错正则匹配 */
async function modalButton(text: string): Promise<HTMLElement> {
  const modal = await confirmModal()
  const tolerant = new RegExp(text.split('').join('\\s*'))
  return within(modal).getByRole('button', { name: tolerant })
}

beforeEach(() => {
  localStorage.clear()
  document.body.innerHTML = ''
})

afterEach(() => {
  cleanup()
})

describe('端到端主链路（jsdom 组件集成）', () => {
  it('AC-01 首屏设置视图：难度三档/执色二选一/开始按钮，默认 中等+执黑', () => {
    render(<App />)
    expect(screen.getByText('五子棋 · 人机对战')).toBeTruthy()
    expect(screen.getByRole('radio', { name: '简单' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: '中等' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: '困难' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: '执黑（先手）' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: '执白（后手）' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '开始游戏' })).toBeTruthy()
    expect(screen.getByText('总场')).toBeTruthy() // 战绩摘要
    // FR-03：设置仅在变更时写入；默认值不落盘（变更后见 AC-22 断言）
    expect(localStorage.getItem('gomoku.settings.v1')).toBeNull()
  })

  it('AC-02/03/04/19 开局落子 + AI 应手 + 步数同步（执黑玩家先手）', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: '开始游戏' }))

    expect(document.querySelectorAll<HTMLElement>(HOT_ZONES).length).toBe(225)
    expect(hotZone(0, 0).getAttribute('aria-label')).toBe('A1，空格') // AC-27 aria-label 抽查

    await user.click(hotZone(7, 7)) // 玩家落子；AI 同步降级应手（jsdom 无 Worker）
    expect(pieceCircles()).toHaveLength(2)
    expect(pieceCircles()[0].className.baseVal).toContain('piece-black') // 首子为黑（fill 走 CSS 类）
    expect(screen.getByText('第 2 步')).toBeTruthy() // AC-19：玩家+AI 各一手
  })

  it('AC-05 点击已占点无变化、无报错', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: '开始游戏' }))
    await user.click(hotZone(7, 7))
    expect(await screen.findByText('第 2 步')).toBeTruthy()
    const before = pieceCircles().length
    await user.click(hotZone(7, 7)) // 已占点
    expect(pieceCircles()).toHaveLength(before) // 无新增、无报错（jsdom 未抛异常即通过）
    expect(screen.getByText('第 2 步')).toBeTruthy()
  })

  it('AC-13 悔棋回退 AI+玩家两步，棋盘/步数同步；AC-14 第 4 次禁用并有提示', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: '开始游戏' }))
    await user.click(hotZone(7, 7))
    expect(await screen.findByText('第 2 步')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: /悔棋/ }))
    expect(pieceCircles()).toHaveLength(0)
    expect(screen.getByText('第 0 步')).toBeTruthy()
    expect(screen.getByText('悔棋(2/3)')).toBeTruthy() // m-1：计数保留（accessible name 走 aria-label，文本断言走 content）

    // 第二、三次悔棋（每次重新制造两步局面）
    for (let i = 0; i < 2; i++) {
      await user.click(hotZone(7, 7))
      expect(await screen.findByText('第 2 步')).toBeTruthy()
      await user.click(screen.getByRole('button', { name: /悔棋/ }))
      expect(screen.getByText('第 0 步')).toBeTruthy()
    }
    // 第 4 次：按钮禁用 + title 提示（AC-14「禁用并有提示」）
    const undoBtn = screen.getByRole('button', { name: /悔棋/ }) as HTMLButtonElement
    expect(undoBtn.disabled).toBe(true)
    expect(undoBtn.getAttribute('title')).toBe('本局悔棋次数已用完（3/3）')
    expect(screen.getByText('悔棋(0/3)')).toBeTruthy()
  })

  it('AC-15 重新开始：确认弹窗 → 棋盘清空、设置不变、立即可落子', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: '开始游戏' }))
    await user.click(hotZone(7, 7))
    expect(await screen.findByText('第 2 步')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: '重新开始' }))
    const modal = await confirmModal()
    expect(modal.textContent).toContain('当前对局进度将丢失') // Q1 文案
    await user.click(within(modal).getByRole('button', { name: /重\s*新\s*开\s*始/ }))

    expect(pieceCircles()).toHaveLength(0)
    expect(screen.getByText('第 0 步')).toBeTruthy()
    await user.click(hotZone(7, 7)) // 立即可落子（设置保留：同难度执色直开新局）
    expect(pieceCircles()).toHaveLength(2)
  })

  it('AC-16 退出返回设置视图', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: '开始游戏' }))
    await user.click(screen.getByRole('button', { name: '退出对局' }))
    expect(screen.getByRole('button', { name: '开始游戏' })).toBeTruthy()
    expect(document.querySelector('svg.board')).toBeNull()
  })

  it('AC-20 结算写战绩（横线五连必胜）+ AC-28 刷新回设置视图且战绩保留', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: '开始游戏' }))

    // 脚本横线：row 7 x=5..9（AI mock 恒占 (0,14)，不干扰）
    for (const x of [5, 6, 7, 8]) {
      await user.click(hotZone(x, 7))
      expect(await screen.findByText(`第 ${2 * (x - 4)} 步`)).toBeTruthy() // 每轮玩家+AI 各一手
    }
    await user.click(hotZone(9, 7)) // 第五子成五 → 终局
    expect(screen.getByText('胜利！')).toBeTruthy() // GameOverModal
    // getByText 不跨嵌套元素匹配，直接断言 .gameover-meta 文本
    const meta = document.querySelector('.gameover-meta') as HTMLElement
    expect(meta.textContent).toContain('本局步数 9') // 5 玩家 + 4 AI
    expect(meta.textContent).toContain('难度 中等')
    expect(meta.textContent).toContain('执黑')

    const stats = JSON.parse(localStorage.getItem('gomoku.stats.v1') as string)
    expect(stats.total).toBe(1)
    expect(stats.win).toBe(1)
    expect(stats.recent).toHaveLength(1)
    expect(stats.recent[0]).toMatchObject({ result: 'win', difficulty: 'medium', playerColor: 'black', moves: 9 })

    // AC-28：重新挂载（模拟刷新）→ 回设置视图、战绩保留
    cleanup()
    render(<App />)
    expect(screen.getByRole('button', { name: '开始游戏' })).toBeTruthy()
    expect(screen.getByText('总场')).toBeTruthy()
    // 战绩摘要：胜计数（文本跨嵌套元素，直接断言 DOM）
    const summary = document.querySelector('.stats-summary') as HTMLElement
    expect(summary.textContent).toContain('总场')
    expect(summary.querySelector('.result-win b')?.textContent).toBe('1')
  })

  it('AC-21 + m-3 清空战绩：二次确认；坏字段 recent 条目被校验过滤', async () => {
    const user = userEvent.setup()
    localStorage.setItem(
      'gomoku.stats.v1',
      JSON.stringify({
        total: 1,
        win: 1,
        loss: 0,
        draw: 0,
        byDifficulty: {},
        recent: [{ time: 1, difficulty: 'bogus', playerColor: 'black', result: 'win', moves: 9 }],
      }),
    )
    render(<App />)
    expect(screen.queryByText(/执undefined/)).toBeNull() // m-3：difficulty 非法条目被过滤

    await user.click(screen.getByRole('button', { name: '清空战绩' }))
    await user.click(await modalButton('清空'))
    expect(screen.getByText('暂无战绩，快开始一局吧')).toBeTruthy()
    expect(JSON.parse(localStorage.getItem('gomoku.stats.v1') as string)).toEqual({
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
    })
  })

  it('AC-22 工具栏音效开关即时切换并持久化；关闭后落子静音分支不崩溃', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: '开始游戏' }))
    const soundSwitch = screen.getByRole('switch', { name: '音效开关' })
    await user.click(soundSwitch)
    expect(JSON.parse(localStorage.getItem('gomoku.settings.v1') as string).soundEnabled).toBe(false)
    await user.click(soundSwitch) // 重新打开（m-5：手势内预热 AudioContext；jsdom 无 WebAudio → 静默降级）
    expect(JSON.parse(localStorage.getItem('gomoku.settings.v1') as string).soundEnabled).toBe(true)
    await user.click(soundSwitch) // 再次关闭
    await user.click(hotZone(7, 7)) // 静音分支落子：不抛错即通过（AC-22）
    expect(await screen.findByText('第 2 步')).toBeTruthy()
  })
})
