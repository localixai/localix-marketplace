import { describe, expect, it } from 'bun:test'
import { answerChartCommand, chartChannel, createChartCommandFrames, type ChartCommandFrame } from './chart-channel'
import type { ChartCommandPayload } from './chart-command'

const payload: ChartCommandPayload = { action: 'open', connectionId: 'public:hyperliquid', symbol: 'BTC/USDC:USDC' }

/** A window following `projectId` for `userId`: the frames it was pushed, and how it leaves. */
function follow(userId: string, projectId: string) {
  const frames: ChartCommandFrame[] = []
  const contribution = createChartCommandFrames()
  const handle = contribution.start({ projectId }, (json) => frames.push(JSON.parse(json)), { userId })
  return { frames, leave: () => contribution.stop(handle) }
}

describe('the chart channel: a tool reaches the windows of its own project', () => {
  it('pushes a command to the windows following that project, and to no other', async () => {
    const mine = follow('u1', 'p-a')
    const other = follow('u1', 'p-b')
    const stranger = follow('u2', 'p-a')
    try {
      expect(chartChannel('u1', 'p-a').emitCommand('trading', 'chart', payload)).toBe(true)
      expect(mine.frames).toHaveLength(1)
      expect(mine.frames[0]).toMatchObject({ projectId: 'p-a', miniApp: 'trading', channel: 'chart', payload })
      expect(other.frames).toHaveLength(0)
      expect(stranger.frames).toHaveLength(0)
    } finally {
      mine.leave()
      other.leave()
      stranger.leave()
    }
  })

  it('says so when no window follows the project', () => {
    const gone = follow('u1', 'p-gone')
    gone.leave()
    expect(chartChannel('u1', 'p-gone').emitCommand('trading', 'chart', payload)).toBe(false)
  })

  it('a snapshot waits for the window that answers its command id', async () => {
    const window = follow('u1', 'p-snap')
    try {
      const pending = chartChannel('u1', 'p-snap').emitCommandWithReply('trading', 'chart', payload)
      const { commandId } = window.frames[0]!
      expect(answerChartCommand(commandId, { ok: true, result: { mounted: true } })).toBe(true)
      expect(await pending).toEqual({ ok: true, result: { mounted: true } })
      // A second answer finds nothing waiting.
      expect(answerChartCommand(commandId, { ok: true })).toBe(false)
    } finally {
      window.leave()
    }
  })

  it('a silent window is a "no reply", not a hang', async () => {
    const window = follow('u1', 'p-quiet')
    try {
      const outcome = await chartChannel('u1', 'p-quiet', 5).emitCommandWithReply('trading', 'chart', payload)
      expect(outcome).toMatchObject({ ok: false, noReply: true })
    } finally {
      window.leave()
    }
  })

  it('a snapshot with no window following fails at once', async () => {
    const outcome = await chartChannel('u1', 'p-none').emitCommandWithReply('trading', 'chart', payload)
    expect(outcome).toMatchObject({ ok: false, error: 'No Localix window shows this project.' })
  })
})
