/**
 * The channel `manage_chart` reaches the chart on: Trading's own realtime frames, per project.
 *
 * A Localix window showing a project follows `trading:chart.subscribe` for it (the project's
 * `workspace.background` surface, `ui/chartFollower.tsx`); a command the agent's tool sends for
 * that project is pushed to every such follower as a {@link ChartCommandFrame}. A snapshot is the
 * one round trip: the window answers through `POST /rpc/trading/chart/reply`, matched by the
 * frame's `commandId`, and the tool waits a bounded time for it.
 *
 * `register()` runs once at boot (the frames and routes) and again for each agent run (the tools),
 * each with a fresh module import, so the followers and the waiting replies live on `globalThis`,
 * like the trading service (`singleton.ts`).
 */
import type { WsFrameContribution } from '@localixai/mini-app-sdk/backend'
import { z } from 'zod'
import {
  CHART_FRAME_TAG,
  CHART_SUBSCRIBE,
  CHART_UNSUBSCRIBE,
  type ChartCommandFrame,
  type ChartCommandPayload,
} from './chart-command'

/** How long a snapshot waits for a window's answer. */
export const CHART_REPLY_TIMEOUT_MS = 5_000

/** A window's answer to a snapshot, as `POST /rpc/trading/chart/reply` takes it. */
export const chartReplySchema = z.object({
  commandId: z.string().min(1),
  ok: z.boolean(),
  result: z.unknown().optional(),
  error: z.string().optional(),
})

export type { ChartCommandFrame }
export type ChartReply = Omit<z.infer<typeof chartReplySchema>, 'commandId'>

export type ChartReplyOutcome =
  | { ok: true; result: unknown }
  | { ok: false; noReply?: true; error: string }

/** What a tool run holds to reach the chart of its project. */
export interface ChartCommandSink {
  /** Push a command; false when no window follows the project. */
  emitCommand?(miniApp: string, channel: string, payload: ChartCommandPayload): boolean | void
  emitCommandWithReply?(
    miniApp: string,
    channel: string,
    payload: ChartCommandPayload,
  ): Promise<ChartReplyOutcome>
}

interface Hub {
  followers: Map<string, Set<(frame: string) => void>>
  waiting: Map<string, (reply: ChartReply) => void>
  seq: number
}

const GLOBAL_KEY = Symbol.for('localix.mini-app.trading.chart-channel')

function hub(): Hub {
  const g = globalThis as { [key: symbol]: Hub | undefined }
  return (g[GLOBAL_KEY] ??= { followers: new Map(), waiting: new Map(), seq: 0 })
}

const keyOf = (userId: string, projectId: string) => `${userId}\u0000${projectId}`

function push(userId: string, projectId: string, frame: Omit<ChartCommandFrame, 'seq' | 'projectId'>): boolean {
  const followers = hub().followers.get(keyOf(userId, projectId))
  if (!followers || followers.size === 0) return false
  const json = JSON.stringify({ ...frame, projectId, seq: ++hub().seq })
  for (const send of Array.from(followers)) send(json)
  return true
}

/** The sink a tool run of `userId` uses for `projectId`'s chart. */
export function chartChannel(
  userId: string,
  projectId: string,
  timeoutMs = CHART_REPLY_TIMEOUT_MS,
): Required<ChartCommandSink> {
  return {
    emitCommand: (miniApp, channel, payload) =>
      push(userId, projectId, { miniApp, channel, payload, commandId: crypto.randomUUID() }),
    emitCommandWithReply: (miniApp, channel, payload) => {
      const commandId = crypto.randomUUID()
      const { waiting } = hub()
      return new Promise<ChartReplyOutcome>((resolve) => {
        const timer = setTimeout(() => {
          waiting.delete(commandId)
          resolve({ ok: false, noReply: true, error: 'No reply from the UI.' })
        }, timeoutMs)
        waiting.set(commandId, (reply) => {
          clearTimeout(timer)
          waiting.delete(commandId)
          resolve(reply.ok ? { ok: true, result: reply.result } : { ok: false, error: reply.error ?? 'The UI refused.' })
        })
        if (!push(userId, projectId, { miniApp, channel, payload, commandId })) {
          waiting.get(commandId)?.({ ok: false, error: 'No Localix window shows this project.' })
        }
      })
    },
  }
}

/** A window's answer to a snapshot; false when nothing waits for it (late or unknown). */
export function answerChartCommand(commandId: string, reply: ChartReply): boolean {
  const settle = hub().waiting.get(commandId)
  if (!settle) return false
  settle(reply)
  return true
}

/** The frames a window follows a project's chart commands with. */
export function createChartCommandFrames(): WsFrameContribution {
  return {
    subscribeCommand: CHART_SUBSCRIBE,
    unsubscribeCommand: CHART_UNSUBSCRIBE,
    frameTag: CHART_FRAME_TAG,
    key: (params) => (typeof params.projectId === 'string' ? params.projectId : 'invalid'),
    start(params, send, { userId }) {
      if (typeof params.projectId !== 'string' || !params.projectId) return () => {}
      const key = keyOf(userId, params.projectId)
      const { followers } = hub()
      const set = followers.get(key) ?? new Set()
      followers.set(key, set)
      set.add(send)
      return () => {
        set.delete(send)
        if (set.size === 0 && followers.get(key) === set) followers.delete(key)
      }
    },
    stop: (handle) => {
      if (typeof handle === 'function') (handle as () => void)()
    },
  }
}
