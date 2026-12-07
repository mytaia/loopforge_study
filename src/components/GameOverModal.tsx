// components/GameOverModal.tsx — 结算弹窗（FR-52/60，AntD Modal 自带焦点陷阱满足 AC-27）

import { Modal } from 'antd'
import type { Result } from '../store/gameReducer'
import type { Difficulty, PlayerColor } from '../store/settings'

interface GameOverModalProps {
  open: boolean
  result: Result
  moves: number
  difficulty: Difficulty
  playerColor: PlayerColor
  onPlayAgain: () => void
  onBackToSettings: () => void
}

const RESULT_TEXT: Record<Exclude<Result, null>, string> = {
  win: '胜利！',
  loss: '失败',
  draw: '平局',
}

const DIFFICULTY_TEXT = { easy: '简单', medium: '中等', hard: '困难' } as const

export function GameOverModal({ open, result, moves, difficulty, playerColor, onPlayAgain, onBackToSettings }: GameOverModalProps) {
  return (
    <Modal
      open={open}
      title={RESULT_TEXT[result ?? 'draw']}
      footer={null}
      maskClosable={false}
      closable={false}
      centered
      aria-label="对局结算"
    >
      <div className="gameover-body" role="alert">
        <p>
          {result === 'win' ? '恭喜，你击败了 AI！' : result === 'loss' ? '再接再厉，向困难档发起挑战！' : '棋盘落满，握手言和。'}
        </p>
        <p className="gameover-meta">
          本局步数 <b>{moves}</b> · 难度 {DIFFICULTY_TEXT[difficulty]} · 执
          {playerColor === 'black' ? '黑' : '白'}
        </p>
        <div className="gameover-actions">
          <button className="tap-primary" onClick={onPlayAgain} aria-label="再来一局">
            再来一局
          </button>
          <button className="tap-secondary" onClick={onBackToSettings} aria-label="返回设置">
            返回设置
          </button>
        </div>
      </div>
    </Modal>
  )
}
