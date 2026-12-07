// App.tsx — 视图切换与副作用编排（design §3.7 / §5.1/5.2）
// 注意：useApp 必须在 AntApp 提供者的子组件内调用（antd AppContext 默认值为 {message:{}}，
// 根组件自身外层无提供者时 message 为空对象 → message.info 抛 TypeError）。故拆出 AppInner。

import { useEffect, useReducer, useRef, useState } from 'react'
import { App as AntApp, ConfigProvider, Modal, Spin } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import { Board } from './components/Board'
import { Toolbar } from './components/Toolbar'
import { SettingsView } from './components/SettingsView'
import { GameOverModal } from './components/GameOverModal'
import { StatsPanel } from './components/StatsPanel'
import { reducer, initState } from './store/gameReducer'
import { loadSettings, saveSettings, type Settings } from './store/settings'
import { clearStats, loadStats, saveResult, type Stats } from './store/stats'
import { playSfx, primeAudio } from './audio/sfx'
import { requestAiMove, setAiResponseHandler, terminateAiWorker } from './ai/workerManager'
import type { AiRequest } from './ai/worker'

export default function App() {
  return (
    <ConfigProvider locale={zhCN}>
      <AntApp>
        <AppInner />
      </AntApp>
    </ConfigProvider>
  )
}

function AppInner() {
  const [state, dispatch] = useReducer(reducer, undefined, initState)
  const { message } = AntApp.useApp()
  const [settings, setSettings] = useState<Settings>(() => loadSettings())
  const [stats, setStats] = useState<Stats>(() => loadStats())

  const stateRef = useRef(state)
  stateRef.current = state
  const recordedGen = useRef(-1)
  const lastGen = useRef(state.gen)
  const aiReqKey = useRef('')

  // 设置注入 reducer（开局确定先后手）
  useEffect(() => {
    dispatch({ type: 'SET_SETTINGS', settings })
  }, [settings])

  // AI 响应处理：世代号匹配才应用，否则静默丢弃（§6-Q2-3，AC-17）
  useEffect(() => {
    setAiResponseHandler((resp) => {
      const s = stateRef.current
      if (!resp || resp.gen !== s.gen || !resp.move) return
      dispatch({ type: 'AI_MOVE', x: resp.move[0], y: resp.move[1], gen: resp.gen })
    })
    return () => setAiResponseHandler(null)
  }, [])

  // gen++（开新局/重开确认/退出/悔棋）→ 立即 terminate 旧 Worker（§6-Q2-4，AC-18）
  useEffect(() => {
    if (state.gen !== lastGen.current) {
      lastGen.current = state.gen
      terminateAiWorker()
    }
  }, [state.gen])

  // 结算副作用：写战绩 + 结算音效（每局只记一次）
  useEffect(() => {
    const s = state
    if (s.phase === 'GAME_OVER' && s.result && recordedGen.current !== s.gen) {
      recordedGen.current = s.gen
      saveResult(settings.difficulty, settings.playerColor, s.result, s.moveCount)
      setStats(loadStats())
      playSfx(s.result === 'win' ? 'win' : s.result === 'loss' ? 'loss' : 'draw', settings.soundEnabled)
    }
  }, [state.phase, state.result, state.gen, state.moveCount, settings])

  // AI 回合触发：至多一个在途请求（effect 幂等去重）
  useEffect(() => {
    if (state.view !== 'game' || state.phase !== 'AI_THINKING' || state.turn !== 'ai') return
    const key = `${state.gen}:${state.moveCount}:${state.lastMove ? state.lastMove.join(',') : ''}`
    if (aiReqKey.current === key) return
    aiReqKey.current = key
    const req: AiRequest = {
      gen: state.gen,
      board: state.board,
      aiColor: settings.playerColor === 'black' ? 2 : 1,
      difficulty: settings.difficulty,
      isFirstMove: state.moveCount === 0,
    }
    requestAiMove(req)
  }, [state, settings])

  const handlePlace = (x: number, y: number) => {
    if (stateRef.current.phase !== 'PLAYING' || stateRef.current.turn !== 'player') return
    dispatch({ type: 'PLACE', x, y })
    playSfx('place', settings.soundEnabled) // 用户手势链路触发（FR-71）
  }

  const handleUndo = () => {
    const s = stateRef.current
    if (s.phase === 'AI_THINKING') return // FR-42：AI_THINKING 中禁用
    if (s.moveCount < 2 || s.undosLeft <= 0) {
      message.warning(s.undosLeft <= 0 ? '本局悔棋次数已用完（3/3）' : '当前局面不足两步，无法悔棋')
      return
    }
    dispatch({ type: 'UNDO' })
    if (s.undosLeft - 1 === 0) message.info('本局悔棋次数已用完（3/3）')
  }

  const handleRestart = () => {
    Modal.confirm({
      title: '重新开始',
      content: '当前对局进度将丢失，确定要重新开始吗？',
      okText: '重新开始',
      cancelText: '取消',
      onOk: () => dispatch({ type: 'RESTART', playerColor: settings.playerColor }),
    })
  }

  const handleExit = () => dispatch({ type: 'EXIT' })

  const handlePlayAgain = () => dispatch({ type: 'RESTART', playerColor: settings.playerColor })
  const handleBackToSettings = () => dispatch({ type: 'EXIT' })

  const handleChangeSettings = (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch }
    setSettings(next)
    saveSettings(next) // FR-03：即时写入 localStorage
    if (patch.soundEnabled && !settings.soundEnabled) primeAudio() // m-5：手势内预热 AudioContext
  }

  const handleClearStats = () => {
    clearStats()
    setStats(loadStats())
  }

  const boardDisabled = !(state.phase === 'PLAYING' && state.turn === 'player')

  return (
    <div className="app">
      {state.view === 'settings' ? (
            <SettingsView
              settings={settings}
              stats={stats}
              onStart={() => dispatch({ type: 'START_GAME', playerColor: settings.playerColor })}
              onChange={handleChangeSettings}
              onClearStats={handleClearStats}
            />
          ) : (
            <div className="game-view">
              <Toolbar
                phase={state.phase}
                turn={state.turn}
                moveCount={state.moveCount}
                undosLeft={state.undosLeft}
                soundEnabled={settings.soundEnabled}
                onUndo={handleUndo}
                onRestart={handleRestart}
                onExit={handleExit}
                onToggleSound={() => handleChangeSettings({ soundEnabled: !settings.soundEnabled })}
              />
              <div className="game-body">
                <div className="game-main">
                  <div className="board-stage">
                  <Board
                    board={state.board}
                    myColor={settings.playerColor === 'black' ? 1 : 2}
                    lastMove={state.lastMove}
                    winningLine={state.winningLine}
                    disabled={boardDisabled}
                    onPlace={handlePlace}
                  />
                  {state.phase === 'AI_THINKING' && (
                    <div className="thinking-indicator" role="status" aria-live="polite">
                      <Spin size="small" />
                      <span>AI 思考中…</span>
                    </div>
                  )}
                  </div>
                </div>
                <aside className="game-side">
                  <StatsPanel stats={stats} />
                </aside>
              </div>
            </div>
          )}
          <GameOverModal
            open={state.view === 'game' && state.phase === 'GAME_OVER'}
            result={state.result}
            moves={state.moveCount}
            difficulty={settings.difficulty}
            playerColor={settings.playerColor}
            onPlayAgain={handlePlayAgain}
            onBackToSettings={handleBackToSettings}
          />
    </div>
  )
}
