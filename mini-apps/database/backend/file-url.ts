import { fileURLToPath } from 'node:url'

/**
 * The database file a `file://` URL names, or null when the value is not a file URL.
 *
 * `buildConnectionConfig` opens the path it returns. A regex strip was wrong here: it kept
 * percent-escapes (`my%20app.db` is not the file `my app.db`) and left a Windows `file:///C:/x.db`
 * as `/C:/x.db`. `fileURLToPath` decodes both as the platform does; a URL it rejects (a host, as in
 * `file://./app.db`) keeps the plain strip, so those relative forms resolve as they always did.
 */
export function fileUrlPath(url: string): string | null {
  const s = url.trim()
  if (!/^file:\/\//i.test(s)) return null
  try {
    return fileURLToPath(s)
  } catch {
    return s.replace(/^file:\/\//i, '')
  }
}
