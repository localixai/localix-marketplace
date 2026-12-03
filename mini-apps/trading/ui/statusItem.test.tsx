/**
 * The trading titlebar lists only ITS project's charts: the chart-state store's entries for the
 * item's own project, never another project's markets.
 */

import { afterEach, expect, test } from 'bun:test'
import '@localixai/kit/testing/host-runtime'
import { renderToStaticMarkup } from 'react-dom/server'
import type { StatusItemState } from '@localixai/mini-app-sdk/ui'

import { chartStateStore } from './model/chartStateStore'
import { useTradingStatusItem } from './statusItem'

afterEach(() => chartStateStore._clear())

function itemFor(projectId: string | null): StatusItemState | null {
  let seen: StatusItemState | null = null
  const capture = (item: StatusItemState | null) => {
    seen = item
  }
  function Harness({ onItem }: { onItem: (item: StatusItemState | null) => void }) {
    onItem(useTradingStatusItem(projectId))
    return null
  }
  renderToStaticMarkup(<Harness onItem={capture} />)
  return seen
}

const market = (symbol: string) => ({ connectionId: 'public:hyperliquid', symbol })

test("a project's titlebar lists its own charts and never another project's", () => {
  chartStateStore.patch('project-a', 'btc', { mounted: true, market: market('BTC') })
  chartStateStore.patch('project-b', 'eth', { mounted: true, market: market('ETH') })
  // A closed chart of this project is last-known state, not an open chart.
  chartStateStore.patch('project-a', 'sol', { mounted: false, market: market('SOL') })

  expect(itemFor('project-a')?.text).toBe('BTC')
  const labels = JSON.stringify(itemFor('project-a')?.menu)
  expect(labels).toContain('"BTC"')
  expect(labels).not.toContain('"ETH"')
  expect(labels).not.toContain('"SOL"')
})

test('a project with no chart of its own, or no project at all, has no item', () => {
  chartStateStore.patch('project-b', 'eth', { mounted: true, market: market('ETH') })
  expect(itemFor('project-a')).toBeNull()
  expect(itemFor(null)).toBeNull()
})
