/**
 * A course's folder name under the project's `courses/` directory: its id, percent-encoded as one
 * path segment so `/`, `..` or a trailing dot in an author's id cannot leave the folder.
 *
 * The encoding is the one the SDK's resource-segment encoder used when the courses were first
 * written (RFC 3986-strict, trailing dots encoded), so folders made before stay where they are.
 */
const pctEncode = (character: string): string =>
  `%${character.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`

export function courseDirName(courseId: string): string {
  return encodeURIComponent(courseId)
    .replace(/[!'()*]/g, pctEncode)
    .replace(/\.+$/, (run) => pctEncode('.').repeat(run.length))
}
