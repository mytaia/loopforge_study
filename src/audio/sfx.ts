// audio/sfx.ts — WebAudio 合成音效（design §3.5，零素材方案，规避版权待确认项）
// AudioContext 懒创建于首个用户手势；soundEnabled=false 全静音；不可用时静默降级

export type SfxKind = 'place' | 'win' | 'loss' | 'draw'

let ctx: AudioContext | null = null

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!ctx) {
    try {
      ctx = new Ctor()
    } catch {
      return null // WebAudio 不可用：静默降级不崩溃
    }
  }
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {})
  }
  return ctx
}

function playNoise(c: AudioContext, durationMs: number, gainValue: number): void {
  const len = Math.floor((c.sampleRate * durationMs) / 1000)
  const buf = c.createBuffer(1, len, c.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) {
    // 带快速衰减的噪声 → 短促敲击感（落子音 ≈60ms）
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2)
  }
  const src = c.createBufferSource()
  src.buffer = buf
  const gain = c.createGain()
  gain.gain.value = gainValue
  src.connect(gain)
  gain.connect(c.destination)
  src.start()
}

function playTone(c: AudioContext, freq: number, startAt: number, durationMs: number, gainValue: number): void {
  const osc = c.createOscillator()
  osc.type = 'triangle'
  osc.frequency.value = freq
  const gain = c.createGain()
  gain.gain.setValueAtTime(gainValue, c.currentTime + startAt)
  gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + startAt + durationMs / 1000)
  osc.connect(gain)
  gain.connect(c.destination)
  osc.start(c.currentTime + startAt)
  osc.stop(c.currentTime + startAt + durationMs / 1000 + 0.02)
}

/** m-5 修复：音效开关在用户手势内打开时预热（创建+resume）AudioContext，
 *  避免结算音在 useEffect（非手势）中首次创建 ctx 被 iOS Safari 拒绝播放 */
export function primeAudio(): void {
  getCtx()
}

/** 落子：短促噪声敲击；胜利：上行琶音；失败：下行双音；平局：单音 */
export function playSfx(kind: SfxKind, enabled: boolean): void {
  if (!enabled) return // 关开关全静音（FR-70/71）
  const c = getCtx()
  if (!c) return
  switch (kind) {
    case 'place':
      playNoise(c, 60, 0.25)
      break
    case 'win':
      playTone(c, 523.25, 0, 160, 0.22) // C5
      playTone(c, 659.25, 0.12, 160, 0.22) // E5
      playTone(c, 783.99, 0.24, 160, 0.22) // G5
      playTone(c, 1046.5, 0.36, 320, 0.22) // C6
      break
    case 'loss':
      playTone(c, 392, 0, 220, 0.2) // G4
      playTone(c, 261.63, 0.18, 320, 0.2) // C4 下行
      break
    case 'draw':
      playTone(c, 440, 0, 300, 0.18) // A4 单音
      break
  }
}
