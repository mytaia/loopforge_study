// sfx 单测（AC-22：关开关静音分支；WebAudio 不可用静默降级）

import { afterEach, describe, expect, it, vi } from 'vitest'
import { playSfx } from '../src/audio/sfx'

class MockAudioContext {
  state = 'running'
  currentTime = 0
  sampleRate = 44100
  destination = {}
  resume = vi.fn().mockResolvedValue(undefined)
  createBuffer = vi.fn().mockReturnValue({ getChannelData: () => new Float32Array(64) })
  createBufferSource = vi.fn().mockReturnValue({ connect: vi.fn(), start: vi.fn(), buffer: null })
  createGain = vi.fn().mockReturnValue({ connect: vi.fn(), gain: { value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() } })
  createOscillator = vi.fn().mockReturnValue({ connect: vi.fn(), start: vi.fn(), stop: vi.fn(), frequency: { value: 0 }, type: '' })
}

const g = globalThis as unknown as { window?: Record<string, unknown> }
const originalWindow = g.window

afterEach(() => {
  g.window = originalWindow
})

describe('sfx', () => {
  it('soundEnabled=false 时不创建 AudioContext（全静音）', () => {
    const Ctor = vi.fn()
    g.window = { AudioContext: Ctor }
    playSfx('place', false)
    playSfx('win', false)
    playSfx('loss', false)
    playSfx('draw', false)
    expect(Ctor).not.toHaveBeenCalled()
  })

  it('soundEnabled=true 时正常发声且不抛错', () => {
    const Ctor = vi.fn(() => new MockAudioContext())
    g.window = { AudioContext: Ctor }
    expect(() => {
      playSfx('place', true)
      playSfx('win', true)
      playSfx('loss', true)
      playSfx('draw', true)
    }).not.toThrow()
    expect(Ctor).toHaveBeenCalled()
  })

  it('WebAudio 不可用时静默降级不崩溃', () => {
    g.window = {}
    expect(() => playSfx('place', true)).not.toThrow()
  })
})
