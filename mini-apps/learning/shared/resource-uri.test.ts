import { describe, expect, it } from 'bun:test'

import {
  learningCourseUri,
  learningLessonUri,
  learningModuleUri,
  learningStepUri,
  parseLearningResourceUri,
} from './resource-uri'

describe('learning resource URI', () => {
  it('round-trips the complete course hierarchy', () => {
    expect(parseLearningResourceUri(learningCourseUri('course/a'))).toEqual({
      kind: 'course',
      courseId: 'course/a',
    })
    expect(parseLearningResourceUri(learningModuleUri('course/a', 'module 1'))).toEqual({
      kind: 'module',
      courseId: 'course/a',
      moduleId: 'module 1',
    })
    expect(
      parseLearningResourceUri(learningLessonUri('course/a', 'module 1', 'lesson:1')),
    ).toEqual({
      kind: 'lesson',
      courseId: 'course/a',
      moduleId: 'module 1',
      lessonId: 'lesson:1',
    })
    expect(
      parseLearningResourceUri(learningStepUri('course/a', 'module 1', 'lesson:1', 'practice/1')),
    ).toEqual({
      kind: 'step',
      courseId: 'course/a',
      moduleId: 'module 1',
      lessonId: 'lesson:1',
      stepId: 'practice/1',
    })
  })

  it('rejects other providers and malformed hierarchy', () => {
    expect(parseLearningResourceUri('localix://resource/db/course')).toBeNull()
    expect(parseLearningResourceUri('localix://resource/learning/course/lesson')).toBeNull()
  })
})
