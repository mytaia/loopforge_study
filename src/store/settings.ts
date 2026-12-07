// store/settings.ts — gomoku.settings.v1 读写（容错，design §3.6 / requirement §5.4）

export type Difficulty = 'easy' | 'medium' | 'hard'
export type PlayerColor = 'black' | 'white'

export interface Settings {
  difficulty: Difficulty
  playerColor: PlayerColor
  soundEnabled: boolean
}

const KEY = 'gomoku.settings.v1'

export const DEFAULT_SETTINGS: Settings = {
  difficulty: 'medium',
  playerColor: 'black',
  soundEnabled: true,
}

function getStorage(): Storage | null {
  try {
    return (globalThis as unknown as { localStorage?: Storage }).localStorage ?? null
  } catch {
    return null // 隐私模式等异常访问 localStorage
  }
}

export function isDifficulty(v: unknown): v is Difficulty {
  return v === 'easy' || v === 'medium' || v === 'hard'
}

export function isPlayerColor(v: unknown): v is PlayerColor {
  return v === 'black' || v === 'white'
}

/** 读取并校验；JSON 损坏/字段缺失回退默认值，不崩溃（§9 可靠性） */
export function loadSettings(): Settings {
  const storage = getStorage()
  if (!storage) return { ...DEFAULT_SETTINGS }
  try {
    const raw = storage.getItem(KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    const parsed = JSON.parse(raw) as Partial<Settings>
    if (
      !isDifficulty(parsed.difficulty) ||
      !isPlayerColor(parsed.playerColor) ||
      typeof parsed.soundEnabled !== 'boolean'
    ) {
      return { ...DEFAULT_SETTINGS }
    }
    return { difficulty: parsed.difficulty, playerColor: parsed.playerColor, soundEnabled: parsed.soundEnabled }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(s: Settings): void {
  const storage = getStorage()
  if (!storage) return
  try {
    storage.setItem(KEY, JSON.stringify(s))
  } catch {
    // 配额满/隐私模式：静默降级，不崩溃
  }
}
