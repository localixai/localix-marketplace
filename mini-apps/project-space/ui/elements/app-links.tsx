import { Link2 } from 'lucide-react'
import { localixUriNamespace } from '@localixai/mini-app-sdk/ui'
import { useZoomBelow } from '@localixai/kit/canvas'
import type { RefProps } from '../../shared/types/app-links'
import { CARD_TITLE_PX } from './CardTitle'
import { defineView, type ElementViewProps } from './contract'

/**
 * An app link on the board: its name, what KIND of thing it is (for a resource, the provider that
 * owns it) and, below, the token or `localix://` address it keeps. The board stores the link, not
 * a copy of what it points at; links an older board kept (a chat session, a tool call) still read
 * as their name and token.
 */
const FAR = 0.45

const KIND_NAMES: Record<string, string> = {
  session: 'Session',
  message: 'Message',
  call: 'Tool call',
  terminal: 'Terminal',
  project: 'Project',
  resource: 'Resource',
  file: 'File',
}

/** "Resource", or for a resource the provider that owns it: "database", "git", "vault". */
function kindName(props: RefProps): string {
  if (props.kind === 'resource' && props.uri) return localixUriNamespace(props.uri) ?? 'Resource'
  return KIND_NAMES[props.kind] ?? props.kind
}

function AppLinkView({ props }: ElementViewProps<RefProps>) {
  const far = useZoomBelow(FAR)
  const name = props.label || props.token || props.uri || kindName(props)
  const address = props.uri ?? props.token
  return (
    <div className="flex h-full w-full flex-col">
      <div
        className="flex shrink-0 items-center gap-2 border-b border-border-soft px-3"
        style={{ height: CARD_TITLE_PX }}
      >
        <Link2 className="size-3.5 shrink-0 text-text-soft" />
        <span
          className="min-w-0 flex-1 truncate text-xs font-semibold text-foreground"
          title={name}
        >
          {name}
        </span>
        <span className="shrink-0 rounded-sm bg-foreground/[0.06] px-1.5 text-3xs text-text-faint">
          {kindName(props)}
        </span>
      </div>
      {!far && address && (
        <p className="truncate px-3 py-2 font-mono text-3xs text-text-faint" title={address}>
          {address}
        </p>
      )}
    </div>
  )
}

export const appLinkViews = [
  defineView<RefProps>({ type: 'ref', View: AppLinkView, Icon: Link2, chrome: 'card' }),
]
