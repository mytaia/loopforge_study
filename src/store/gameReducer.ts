// store/gameReducer.ts — 对局状态机（design §3.4 / §4.5，requirement §5.2）
// phase: PLAYING | AI_THINKING | GAME_OVER；gen 世代号在开新局/重开确认/退出/悔棋四处 ++（§6-Q2）

import { checkWin, isFull } from '../game/rules'
import { BOARD_SIZE, createBoard, place, type Board, type Pos } from '../game/board'
import { DEFAULT_SETTINGS, type Settings } from './settings'

export type View = 'settings' | 'game'
export type Phase = 'PLAYING' | 'AI_THINKING' | 'GAME_OVER'
export type Turn = 'player' | 'ai'
export type Result = 'win' | 'loss' | 'draw' | null

export interface HistoryEntry {
  board: Board
  moveCount: number
  lastMove: Pos | null
}

export interface GameState {
  view: View
  board: Board
  turn: Turn
  phase: Phase
  moveCount: number // 步数（FR-15，AC-19）
  lastMove: Pos | null
  winningLine: Pos[] | null
  result: Result
  history: HistoryEntry[] // 悔棋栈（FR-40）
  undosLeft: number // 初始 3（FR-41）
  settings: Settings
  gen: number // 世代号（§6-Q2）
}

export type Action =
  | { type: 'SET_SETTINGS'; settings: Settings }
  | { type: 'START_GAME'; playerColor: 'black' | 'white' }
  | { type: 'PLACE'; x: number; y: number }
  | { type: 'AI_MOVE'; x: number; y: number; gen: number }
  | { type: 'UNDO' }
  | { type: 'RESTART'; playerColor: 'black' | 'white' }
  | { type: 'EXIT' }

const UNDO_LIMIT = 3

export function initState(): GameState {
  return {
    view: 'settings',
    board: createBoard(),
    turn: 'player',
    phase: 'PLAYING',
    moveCount: 0,
    lastMove: null,
    winningLine: null,
    result: null,
    history: [],
    undosLeft: UNDO_LIMIT,
    settings: { ...DEFAULT_SETTINGS },
    gen: 0,
  }
}

function startGame(state: GameState, playerColor: 'black' | 'white'): GameState {
  const playerFirst = playerColor === 'black'
  return {
    ...state,
    view: 'game',
    board: createBoard(),
    turn: playerFirst ? 'player' : 'ai',
    phase: playerFirst ? 'PLAYING' : 'AI_THINKING',
    moveCount: 0,
    lastMove: null,
    winningLine: null,
    result: null,
    history: [],
    undosLeft: UNDO_LIMIT,
    settings: { ...state.settings, playerColor }, // 执色同步进 state（AI 颜色推导依据）
    gen: state.gen + 1, // 开新局 gen++（§6-Q2-1）
  }
}

function pushHistory(state: GameState, board: Board, moveCount: number): GameState {
  return {
    ...state,
    history: [...state.history, { board, moveCount, lastMove: state.lastMove }],
  }
}

function finish(state: GameState, result: Result, winningLine: Pos[] | null): GameState {
  return {
    ...state,
    phase: 'GAME_OVER',
    result,
    winningLine,
  }
}

export function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'SET_SETTINGS':
      return { ...state, settings: action.settings }

    case 'START_GAME':
      return startGame(state, action.playerColor)

    case 'RESTART':
      // Q1：保留当前设置直接开新局（设置不变，棋盘/步数/悔棋清空）
      return startGame(state, action.playerColor)

    case 'EXIT':
      return { ...state, view: 'settings', gen: state.gen + 1 }

    case 'PLACE': {
      // 仅玩家回合且 PLAYING 可落子；已占点无效（FR-12，不报错）
      if (state.view !== 'game' || state.phase !== 'PLAYING' || state.turn !== 'player') return state
      const { x, y } = action
      if (x < 0 || x >= BOARD_SIZE || y < 0 || y >= BOARD_SIZE || state.board[y][x] !== 0) return state
      const myColor = state.settings.playerColor === 'black' ? 1 : 2
      const nb = place(state.board, x, y, myColor)
      const base = pushHistory(state, nb, state.moveCount + 1)
      const w = checkWin(nb, x, y, myColor)
      if (w.won) return finish({ ...base, board: nb, moveCount: state.moveCount + 1, lastMove: [x, y] }, 'win', w.line)
      if (isFull(nb)) return finish({ ...base, board: nb, moveCount: state.moveCount + 1, lastMove: [x, y] }, 'draw', null)
      return { ...base, board: nb, moveCount: state.moveCount + 1, lastMove: [x, y], turn: 'ai', phase: 'AI_THINKING' }
    }

    case 'AI_MOVE': {
      // 世代号不匹配 → 静默丢弃（不落子/不改棋盘/不回写状态，AC-17）
      if (state.phase !== 'AI_THINKING') return state
      if (action.gen !== state.gen) return state
      const { x, y } = action
      if (x < 0 || x >= BOARD_SIZE || y < 0 || y >= BOARD_SIZE || state.board[y][x] !== 0) return state
      const aiColor = state.settings.playerColor === 'black' ? 2 : 1
      const nb = place(state.board, x, y, aiColor)
      const base = pushHistory(state, nb, state.moveCount + 1)
      const w = checkWin(nb, x, y, aiColor)
      if (w.won) return finish({ ...base, board: nb, moveCount: state.moveCount + 1, lastMove: [x, y] }, 'loss', w.line)
      if (isFull(nb)) return finish({ ...base, board: nb, moveCount: state.moveCount + 1, lastMove: [x, y] }, 'draw', null)
      return { ...base, board: nb, moveCount: state.moveCount + 1, lastMove: [x, y], turn: 'player', phase: 'PLAYING' }
    }

    case 'UNDO': {
      // FR-42：仅 PLAYING（玩家回合）悔棋；AI_THINKING 中禁用；不足两步禁用
      if (state.phase !== 'PLAYING' || state.turn !== 'player') return state
      if (state.moveCount < 2 || state.undosLeft <= 0) return state
      const history = state.history.slice(0, -2) // 弹出 AI 一步 + 玩家一步
      const prev = history.length > 0 ? history[history.length - 1] : null
      return {
        ...state,
        board: prev ? prev.board : createBoard(),
        moveCount: prev ? prev.moveCount : 0,
        lastMove: prev ? prev.lastMove : null,
        history,
        undosLeft: state.undosLeft - 1,
        turn: 'player',
        phase: 'PLAYING',
        winningLine: null,
        result: null,
        gen: state.gen + 1, // 悔棋防御性丢弃在途结果（§5.2）
      }
    }

    default:
      return state
  }
}
