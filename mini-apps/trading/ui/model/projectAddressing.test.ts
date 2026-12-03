/**
 * A chart opens in the project it acts for; the technicals page reads no project and opens
 * app-level.
 */

import { expect, test } from 'bun:test'
import '@localixai/kit/testing/host-runtime'
import { registerInspectorHandler, type InspectorRequest } from '@localixai/kit/testing'

import { openTradingChartTab, openTradingTechnicalsTab } from './openTab'

const ref = { connectionId: 'public:hyperliquid', symbol: 'BTC/USDC:USDC' }

test('a chart opens in the named project; the technicals page opens app-level', () => {
  const requests: InspectorRequest[] = []
  const unregister = registerInspectorHandler((request) => requests.push(request))
  try {
    openTradingChartTab('project-a', ref)
    openTradingTechnicalsTab(ref)
  } finally {
    unregister()
  }
  expect(requests).toMatchObject([
    { kind: 'work-item', workKind: 'trading:chart', scope: 'project-a' },
    { kind: 'work-item', workKind: 'trading:technicals', scope: null },
  ])
})
