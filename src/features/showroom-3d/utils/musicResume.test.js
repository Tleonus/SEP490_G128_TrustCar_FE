import { describe, expect, it } from 'vitest'
import { MUSIC_KEY, readMusicPosition, saveMusicPosition } from './musicResume'

const memory = () => {
  const data = {}
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = String(v) }, data }
}

describe('musicResume', () => {
  it('starts from 0 when nothing was saved', () => {
    expect(readMusicPosition('abc', memory())).toBe(0)
  })

  it('resumes from the saved second of the same video', () => {
    const s = memory()
    saveMusicPosition('abc', 75.8, 200, s)
    expect(readMusicPosition('abc', s)).toBe(75)
  })

  it('ignores a position saved for another video', () => {
    const s = memory()
    saveMusicPosition('other', 50, 200, s)
    expect(readMusicPosition('abc', s)).toBe(0)
  })

  it('saves 0 near the end so the next visit starts the song again', () => {
    const s = memory()
    saveMusicPosition('abc', 199, 200, s)
    expect(readMusicPosition('abc', s)).toBe(0)
  })

  it('survives broken data and a blocked storage', () => {
    const s = memory()
    s.setItem(MUSIC_KEY, '{broken')
    expect(readMusicPosition('abc', s)).toBe(0)
    const blocked = { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') } }
    expect(readMusicPosition('abc', blocked)).toBe(0)
    expect(() => saveMusicPosition('abc', 10, 200, blocked)).not.toThrow()
  })
})
