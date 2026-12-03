import { useState } from 'react'
import type { AgentView } from '../shared/view'
import { useGraphStream } from './graphStream'

/**
 * The agent's requests for this project's map, as they are made.
 *
 * They used to arrive through a long-poll re-issued every second while the tab was visible; the
 * stream pushes each one instead, and the snapshot poll still carries the latest as its backstop
 * (a request made while the tab was closed, or while the socket was down).
 */
export function useAgentRequests(active: boolean, projectId: string | null) {
  const [received, setReceived] = useState<{ projectId: string; agent: AgentView } | null>(null)
  useGraphStream(projectId, active, {
    agent: (agent) => {
      if (!projectId) return
      setReceived((current) =>
        current?.projectId === projectId && current.agent.revision >= agent.revision
          ? current
          : { projectId, agent },
      )
    },
  })
  return received?.projectId === projectId ? received.agent : undefined
}
