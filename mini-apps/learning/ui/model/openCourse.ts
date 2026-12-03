import { miniAppWorkspace } from '@localixai/mini-app-sdk/ui/runtime'

import { learningCourseUri } from '../../shared/resource-uri'

export const learningCourseTabId = (courseId: string) => `learning:course:${courseId}`

export function openLearningLibrary(projectId: string): void {
  miniAppWorkspace.openWorkItem({
    workKind: 'learning:workspace',
    id: 'learning:workspace',
    title: 'Learning Studio',
    scope: projectId,
  })
}

/**
 * A course is stored inside the project that owns it, so its tab opens in THAT project. The owner
 * was optional once, and a call without it left the host to place the tab in whichever one was in
 * front — where the course does not exist. Every caller now names the owner.
 */
export function openLearningCourse(
  projectId: string,
  courseId: string,
  title: string,
  resourceUri?: string,
): void {
  miniAppWorkspace.openWorkItem({
    workKind: 'learning:course',
    id: learningCourseTabId(courseId),
    title,
    scope: projectId,
    payload: {
      courseId,
      resourceUri: resourceUri ?? learningCourseUri(courseId),
    },
  })
}
