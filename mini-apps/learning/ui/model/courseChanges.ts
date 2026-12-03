/**
 * Where course changes reach the open course and the library. The backend's store feed watches the
 * project's Learning data folder, so a change the agent's `learning_course` tool makes (a review, a
 * new active lesson, a warmed module) arrives as a store frame for that project, and the UI's own
 * writes announce on `LEARNING_COURSES`. Either way the readers of that project re-read, whoever
 * moved the course.
 */
import { useResourceTopic } from '@localixai/mini-app-sdk/ui/shared-resource'
import { useStoreChanges } from '@localixai/mini-app-sdk/ui/store-resource'
import { useVisiblePolling } from '@localixai/mini-app-sdk/ui/visibility'
import { LEARNING_COURSES } from './topics'

/**
 * While a course or the library is shown, how often it still re-reads when the store feed is not
 * live: the backstop for a change no frame announced, not how the agent's change arrives.
 */
export const COURSE_BACKSTOP_MS = 60_000

/**
 * Re-read one project's courses when they change, for a course tab and the library alike.
 *
 * Both re-read on a raw 5 s `setInterval` gated only by the tab's own flag, so a course left open
 * in a background window re-read forever, to catch the agent's changes. A change now arrives on
 * `LEARNING_COURSES` (it costs one read, so it is heard even while hidden and the tab shows the
 * truth when it is next shown); the backstop is the SDK's visibility-gated, non-overlapping poll,
 * which stops in a hidden window.
 */
export function useCourseChanges(
  projectId: string,
  visible: boolean,
  refresh: () => Promise<unknown>,
): void {
  const live = useStoreChanges(
    { miniApp: 'learning', projectId },
    () => LEARNING_COURSES.invalidate(projectId),
    visible,
  )
  useResourceTopic(LEARNING_COURSES, () => void refresh(), projectId)
  useVisiblePolling({ enabled: visible && !live, intervalMs: COURSE_BACKSTOP_MS, onTick: refresh })
}
