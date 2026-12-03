import { useRef, type HTMLAttributes, type ReactNode } from 'react'

import { isRowSelectClick, type PointerPoint } from '@localixai/mini-app-sdk/ui/utilities'
import { cn } from '@localixai/mini-app-sdk/ui/classes'

/**
 * A resource row whose spare surface opens its details.
 *
 * Child buttons keep their own actions: a click that lands on one never opens the row, and a
 * pointer that moved between press and release (selecting text) is not a click either.
 */
export function OpenableRow({
  onOpen,
  children,
  className,
  ...props
}: {
  onOpen?: () => void
  children: ReactNode
  className?: string
} & Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'className' | 'onClick' | 'onPointerDown'>) {
  const pointerDownRef = useRef<PointerPoint | null>(null)
  return (
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the click on the row's spare surface is a mouse shortcut; the name button and the action buttons inside are the keyboard path
    <div
      {...props}
      role={props.role ?? 'listitem'}
      className={cn('select-none', onOpen && 'cursor-pointer', className)}
      onPointerDown={(event) => {
        pointerDownRef.current = { x: event.clientX, y: event.clientY }
      }}
      onClick={(event) => {
        const down = pointerDownRef.current
        pointerDownRef.current = null
        // Buttons and links inside the row own their actions. Clicking whitespace
        // or metadata opens the same details as the primary name control.
        if ((event.target as HTMLElement).closest('button, input, a, [role="menuitem"]')) return
        if (isRowSelectClick(down, { x: event.clientX, y: event.clientY }, false)) onOpen?.()
      }}
    >
      {children}
    </div>
  )
}
