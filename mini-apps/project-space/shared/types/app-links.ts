import { z } from 'zod'
import type { ElementTypeSpec } from '../registry/contract'

/**
 * A link the board keeps: a `localix://` address of a provider's resource (a database table, a git
 * commit, a mini app's record), with its label. Files and folders have their own types; every
 * OTHER link is this one. The element stores the link itself, never a copy of what it points at.
 * Boards made by older builds also hold links to chat sessions, messages and tool calls; they keep
 * reading as their label and token.
 *
 * `kind` is not a closed list: a kind the board does not know keeps its props and draws as a plain
 * link, rather than failing the whole element.
 */
const primitive = z.union([z.string(), z.number(), z.boolean()])

const refProps = z.object({
  kind: z.string().regex(/^[a-z][a-z-]*$/u),
  token: z.string().default(''),
  label: z.string().default(''),
  uri: z.string().min(1).optional(),
  attributes: z.record(z.string(), primitive).optional(),
  /** The mini app the link came from, kept from boards of older builds. */
  miniApp: z.string().optional(),
})

export type RefProps = z.infer<typeof refProps>

/** A name and an address: one size for every link; a person's resize is kept. */
const DEFAULT = { w: 300, h: 84 }

export const refType: ElementTypeSpec<RefProps> = {
  type: 'ref',
  version: 1,
  label: 'App link',
  description:
    'A link kept on the board: a localix:// address of a provider resource (a database table, a git commit, a mini app record), drawn as its label, its kind and the address. props: kind (resource), uri, label. It names the thing; it does not open or show it. Files, folders and code have their own types.',
  props: refProps,
  size: DEFAULT,
  minSize: { w: 180, h: 48 },
  text: (props) => [props.label, props.token || props.uri].filter(Boolean).join(' '),
}
