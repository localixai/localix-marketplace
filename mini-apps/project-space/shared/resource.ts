import { localixUri, parseLocalixUri } from '@localixai/mini-app-sdk/navigation'

/**
 * The board's addresses: its route, its tab and its URI — values both sides import, so a writer
 * and a reader can never disagree on a spelling. There is one board per project; its URI opens
 * the board of the project it is followed from.
 */
export const ROUTE_PATH = '/rpc/project-space'

/** Where the board lives in its project (project-relative, `/`-separated), and its pasted files. */
export const BOARD_DIR = '.localix/project-space'
export const BOARD_FILE = `${BOARD_DIR}/space.json`
export const PASTED_DIR = `${BOARD_DIR}/files`
export const SPACE_KIND = 'project-space:space'
export const SPACE_TITLE = 'Project Space'
export const SPACE_FRAME_TAG = 'p'
export const SPACE_SUBSCRIBE = 'project-space:subscribe'
export const SPACE_UNSUBSCRIBE = 'project-space:unsubscribe'
/** The agent's camera moves for one project's open board (`backend/camera-hub.ts`), on the same tag. */
export const CAMERA_SUBSCRIBE = 'project-space:camera.subscribe'
export const CAMERA_UNSUBSCRIBE = 'project-space:camera.unsubscribe'
export const SPACE_TOOLS = {
  read: 'space_read',
  apply: 'space_apply',
  view: 'space_view',
} as const

/** The namespace of the board's address, which the view's anchor opens (`ui/register.tsx`). */
export const SPACE_PROVIDER = 'project-space'

/** The board's address: the board tab of the project it is followed from. */
export const spaceUri = () => localixUri('resource', [SPACE_PROVIDER, 'space'])

/** Whether a URI is the board's address (one with a trailing project segment still is). */
export function parseSpaceUri(uri: string): boolean {
  const parsed = parseLocalixUri(uri)
  if (parsed?.primitive !== 'resource' || parsed.breadcrumbs[0] !== SPACE_PROVIDER) return false
  const [, kind, , ...rest] = parsed.breadcrumbs
  return kind === 'space' && rest.length === 0
}
