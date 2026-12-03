import { expect, test } from 'bun:test'
import { courseDirName } from './course-dir'

test('a course id becomes one safe path segment', () => {
  expect(courseDirName('systems-thinking')).toBe('systems-thinking')
  expect(courseDirName('a/b')).toBe('a%2Fb')
  expect(courseDirName('..')).toBe('%2E%2E')
  expect(courseDirName("it's (new)*!")).toBe('it%27s%20%28new%29%2A%21')
  expect(courseDirName('v1.')).toBe('v1%2E')
})
