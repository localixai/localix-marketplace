import { miniAppCommandBus } from '@localixai/mini-app-sdk/ui/commands'
import { createRealtimeFeed, useRealtimeFeed } from '@localixai/mini-app-sdk/ui/realtime-feed'
import type { ProjectSurfaceProps } from '@localixai/mini-app-sdk/ui'
import {
  CHART_FRAME_TAG,
  CHART_SUBSCRIBE,
  CHART_UNSUBSCRIBE,
  type ChartCommandFrame,
} from '../backend/chart-command'
import { tradingApi } from './api/tradingApi'

/**
 * How `manage_chart` reaches this window: while a project is shown, its `workspace.background`
 * follows Trading's chart channel for that project (`backend/chart-channel.ts`) and hands each
 * command to `miniAppCommandBus`, where the chart sink (`model/agentChartCommands.ts`) opens the
 * chart and applies it. A snapshot's answer goes back to the waiting tool by the command's id.
 * It renders nothing.
 */

const chartFeed = createRealtimeFeed<string, ChartCommandFrame>({
  tag: CHART_FRAME_TAG,
  subscribe: (projectId) => ({ t: CHART_SUBSCRIBE, projectId }),
  unsubscribe: (projectId) => ({ t: CHART_UNSUBSCRIBE, projectId }),
  decode: (json) => JSON.parse(json) as ChartCommandFrame,
  route: (frame) => frame.projectId,
})

/** Hand one pushed command to the sink; a snapshot's reply is posted back. Exported for tests. */
export function deliverChartFrame(frame: ChartCommandFrame): void {
  miniAppCommandBus.publish(frame, true, (reply) => {
    void tradingApi.answerChart(frame.commandId, reply).catch(() => {
      // The tool stops waiting on its own and says no reply came; nothing to tell the person.
    })
  })
}

export function ChartFollower({ projectId }: ProjectSurfaceProps): null {
  useRealtimeFeed(chartFeed, projectId, { frame: deliverChartFrame })
  return null
}
