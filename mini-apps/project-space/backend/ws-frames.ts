import type {
  WorkspaceScopeHost,
  WsFrameContribution,
  WsFrameStreamContext,
} from '@localixai/mini-app-sdk/backend'
import type { CameraFrame } from '../shared/camera'
import {
  CAMERA_SUBSCRIBE,
  CAMERA_UNSUBSCRIBE,
  SPACE_FRAME_TAG,
  SPACE_SUBSCRIBE,
  SPACE_UNSUBSCRIBE,
} from '../shared/resource'
import { cameraHub } from './camera-hub'
import { spaceStore } from './space-store'

/**
 * The board's two streams, on one tag: the authorized project's board revisions (so edits from
 * other tabs and the agent arrive too), and the agent's camera moves for that project's open tab.
 * The camera is its own subscription because only a mounted board takes moves: `listening` on
 * the hub must count boards, not every surface that follows the board's revisions.
 */
export function createSpaceWsFrames(scope: Pick<WorkspaceScopeHost, 'resolveProjectRoot'>): {
  wsFrames: WsFrameContribution[]
  onShutdown: () => void
} {
  interface Handle {
    stopped: boolean
    release: () => void
  }
  const active = new Set<Handle>()
  const stop = (handle: Handle) => {
    handle.stopped = true
    handle.release()
    handle.release = () => {}
    active.delete(handle)
  }
  /** Attach only once the socket's user is known to work in the project it names. */
  const authorized =
    (attach: (root: string, projectId: string, send: (data: string) => void) => () => void) =>
    (params: Record<string, unknown>, send: (data: string) => void, ctx: WsFrameStreamContext) => {
      const handle: Handle = { stopped: false, release: () => {} }
      const projectId = typeof params.projectId === 'string' ? params.projectId : null
      if (!projectId) return handle
      active.add(handle)
      void scope
        .resolveProjectRoot(ctx.userId, projectId)
        .then((root) => {
          if (!root || handle.stopped) return
          handle.release = attach(root, projectId, send)
        })
        .catch(() => {})
      return handle
    }
  const key = (params: Record<string, unknown>) =>
    typeof params.projectId === 'string' ? params.projectId : 'invalid'
  return {
    wsFrames: [
      {
        subscribeCommand: SPACE_SUBSCRIBE,
        unsubscribeCommand: SPACE_UNSUBSCRIBE,
        frameTag: SPACE_FRAME_TAG,
        key,
        start: authorized((root, projectId, send) =>
          spaceStore.subscribe(root, (revision) => send(JSON.stringify({ projectId, revision }))),
        ),
        stop(handle) {
          stop(handle as Handle)
        },
      },
      {
        subscribeCommand: CAMERA_SUBSCRIBE,
        unsubscribeCommand: CAMERA_UNSUBSCRIBE,
        frameTag: SPACE_FRAME_TAG,
        key,
        start: authorized((_root, projectId, send) =>
          cameraHub.follow(projectId, (camera) =>
            send(JSON.stringify({ projectId, camera } satisfies CameraFrame)),
          ),
        ),
        stop(handle) {
          stop(handle as Handle)
        },
      },
    ],
    // Registry removal only blocks new subscribes. Release existing sockets on hot disable too.
    onShutdown: () => {
      for (const handle of active) stop(handle)
    },
  }
}
