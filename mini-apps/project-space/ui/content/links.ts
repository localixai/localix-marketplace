import type { TextLinks } from '@localixai/kit/context-links'
import type { RefProps } from '../../shared/types/app-links'

/** One link the host's grammar reads out of text (`@file:…`, `@folder:…`, `localix://…`). */
export type TextLink = TextLinks['links'][number]

/**
 * What a link BECOMES on the board — the one decision for a pasted or dropped link, read by the
 * host's grammar (`@localixai/kit/context-links`).
 *
 * A link to a file or a folder is the board's file or folder card, which reads the file; any other
 * link (a `localix://` address of a provider's resource) is an app link card that keeps it.
 */
export type LinkContent =
  | { kind: 'path'; path: string; isDir: boolean }
  | { kind: 'element'; type: string; props: Record<string, unknown> }

export function contentOfLink(link: TextLink): LinkContent {
  const { target } = link
  const path = target.attributes?.path
  if (target.kind === 'file' && path)
    return { kind: 'path', path: path.replace(/\/+$/u, '') || path, isDir: path.endsWith('/') }
  const props: RefProps = {
    kind: target.kind,
    token: target.token,
    label: target.label,
    ...(target.uri ? { uri: target.uri } : {}),
  }
  return { kind: 'element', type: 'ref', props }
}
