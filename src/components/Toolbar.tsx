// components/Toolbar.tsx — 对局工具栏（design §3.7，AC-24 全部按钮 ≥44×44px）

import { Button, Switch } from 'antd'
import { SoundOutlined, UndoOutlined, ReloadOutlined, PoweroffOutlined } from '@ant-design/icons'
import type { Phase, Turn } from '../store/gameReducer'

interface ToolbarProps {
  phase: Phase
  turn: Turn
  moveCount: number
  undosLeft: number
  soundEnabled: boolean
  onUndo: () => void
  onRestart: () => void
  onExit: () => void
  onToggleSound: () => void
}

export function Toolbar({ phase, turn, moveCount, undosLeft, soundEnabled, onUndo, onRestart, onExit, onToggleSound }: ToolbarProps) {
  const canUndo = phase === 'PLAYING' && turn === 'player' && moveCount >= 2 && undosLeft > 0
  // m-1 修复：上限后按钮禁用，原 message 分支不可达 → 标签保留 (n/3) 计数 + title 明示原因（AC-14「禁用并有提示」）
  const undoTitle =
    undosLeft <= 0 ? '本局悔棋次数已用完（3/3）'
    : moveCount < 2 ? '当前局面不足两步，无法悔棋'
    : '回退 AI 与玩家各一步'
  return (
    <div className="toolbar" role="toolbar" aria-label="对局工具栏">
      <Button
        className="tap-target"
        icon={<UndoOutlined />}
        disabled={!canUndo}
        onClick={onUndo}
        title={undoTitle}
        aria-label={`悔棋（回退两步，剩余 ${undosLeft}/3 次）`}
      >
        悔棋{undosLeft > 0 ? `(${undosLeft}/3)` : `(0/3)`}
      </Button>
      <Button className="tap-target" icon={<ReloadOutlined />} onClick={onRestart} aria-label="重新开始">
        重新开始
      </Button>
      <Button className="tap-target" danger icon={<PoweroffOutlined />} onClick={onExit} aria-label="退出对局">
        退出
      </Button>
      <div className="sound-switch" role="group" aria-label="音效开关">
        <SoundOutlined />
        <Switch checked={soundEnabled} onChange={onToggleSound} aria-label="音效开关" />
      </div>
      <span className="move-counter" aria-live="polite">
        第 {moveCount} 步
      </span>
    </div>
  )
}
