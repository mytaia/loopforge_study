// components/SettingsView.tsx — 设置视图（design §3.7，AC-01）

import { Button, Modal, Radio, Switch } from 'antd'
import { ClearOutlined, PlayCircleOutlined } from '@ant-design/icons'
import type { Settings } from '../store/settings'
import type { Stats } from '../store/stats'
import { StatsPanel } from './StatsPanel'

interface SettingsViewProps {
  settings: Settings
  stats: Stats
  onStart: () => void
  onChange: (patch: Partial<Settings>) => void
  onClearStats: () => void
}

const DIFFICULTY_TEXT = { easy: '简单', medium: '中等', hard: '困难' } as const

export function SettingsView({ settings, stats, onStart, onChange, onClearStats }: SettingsViewProps) {
  return (
    <div className="settings-view">
      <h1 className="app-title">五子棋 · 人机对战</h1>

      <div className="settings-card">
        <div className="settings-row">
          <span className="settings-label">AI 难度</span>
          <Radio.Group
            value={settings.difficulty}
            onChange={(e) => onChange({ difficulty: e.target.value })}
            optionType="button"
            buttonStyle="solid"
            aria-label="AI 难度选择"
          >
            <Radio.Button value="easy">{DIFFICULTY_TEXT.easy}</Radio.Button>
            <Radio.Button value="medium">{DIFFICULTY_TEXT.medium}</Radio.Button>
            <Radio.Button value="hard">{DIFFICULTY_TEXT.hard}</Radio.Button>
          </Radio.Group>
        </div>

        <div className="settings-row">
          <span className="settings-label">执色（执黑先行）</span>
          <Radio.Group
            value={settings.playerColor}
            onChange={(e) => onChange({ playerColor: e.target.value })}
            optionType="button"
            buttonStyle="solid"
            aria-label="执色选择"
          >
            <Radio.Button value="black">执黑（先手）</Radio.Button>
            <Radio.Button value="white">执白（后手）</Radio.Button>
          </Radio.Group>
        </div>

        <div className="settings-row">
          <span className="settings-label">音效</span>
          <Switch checked={settings.soundEnabled} onChange={(checked) => onChange({ soundEnabled: checked })} aria-label="音效开关" />
        </div>

        <Button
          type="primary"
          size="large"
          icon={<PlayCircleOutlined />}
          className="tap-target start-btn"
          onClick={onStart}
          aria-label="开始游戏"
        >
          开始游戏
        </Button>
      </div>

      <StatsPanel stats={stats} />

      <Button
        className="tap-target clear-stats-btn"
        danger
        icon={<ClearOutlined />}
        onClick={() =>
          Modal.confirm({
            title: '清空战绩',
            content: '将清空全部战绩记录，该操作不可恢复。确定继续吗？',
            okText: '清空',
            cancelText: '取消',
            okButtonProps: { danger: true },
            onOk: onClearStats,
          })
        }
        aria-label="清空战绩"
      >
        清空战绩
      </Button>
    </div>
  )
}
