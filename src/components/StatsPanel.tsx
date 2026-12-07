// components/StatsPanel.tsx — 战绩摘要 + 最近 20 局列表（FR-63）

import { Empty } from 'antd'
import type { Result, Stats } from '../store/stats'

interface StatsPanelProps {
  stats: Stats
}

const RESULT_TEXT: Record<Result, string> = {
  win: '胜',
  loss: '负',
  draw: '平',
}

const RESULT_CLASS: Record<Result, string> = {
  win: 'result-win',
  loss: 'result-loss',
  draw: 'result-draw',
}

const DIFFICULTY_TEXT = { easy: '简单', medium: '中等', hard: '困难' } as const
const COLOR_TEXT = { black: '黑', white: '白' } as const

function formatTime(ts: number): string {
  const d = new Date(ts)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

export function StatsPanel({ stats }: StatsPanelProps) {
  const hasGames = stats.total > 0
  return (
    <div className="stats-panel">
      <h2 className="panel-title">战绩</h2>
      <div className="stats-summary" aria-label={`战绩摘要：总 ${stats.total} 局，胜 ${stats.win}，负 ${stats.loss}，平 ${stats.draw}`}>
        <span>
          总场 <b>{stats.total}</b>
        </span>
        <span className={RESULT_CLASS.win}>
          胜 <b>{stats.win}</b>
        </span>
        <span className={RESULT_CLASS.loss}>
          负 <b>{stats.loss}</b>
        </span>
        <span className={RESULT_CLASS.draw}>
          平 <b>{stats.draw}</b>
        </span>
      </div>
      {!hasGames ? (
        <Empty description="暂无战绩，快开始一局吧" image={Empty.PRESENTED_IMAGE_SIMPLE} />
      ) : (
        <ul className="recent-list" aria-label="最近 20 局">
          {stats.recent.map((e, i) => (
            <li key={`${e.time}-${i}`} className="recent-item">
              <span className="recent-time">{formatTime(e.time)}</span>
              <span className="recent-meta">
                {DIFFICULTY_TEXT[e.difficulty]} · 执{COLOR_TEXT[e.playerColor]} · {e.moves} 步
              </span>
              <span className={`recent-result ${RESULT_CLASS[e.result]}`}>{RESULT_TEXT[e.result]}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
