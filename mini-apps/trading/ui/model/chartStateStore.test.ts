import { afterEach, describe, expect, test } from 'bun:test'

import { chartStateStore } from './chartStateStore'

afterEach(() => chartStateStore._clear())

/** The project the single-project cases address; the per-project cases name their own two. */
const PROJECT = 'project-a'

describe("chartStateStore — the snapshot read-back's state registry", () => {
  test("one project's chart of a market is not another project's chart of it", () => {
    // Keyed by market alone, project B's BTC overwrote project A's timeframe, and A's agent read B's.
    chartStateStore.patch('project-a', 'btc', { mounted: true, timeframe: '1h' })
    chartStateStore.patch('project-b', 'btc', { mounted: true, timeframe: '1d' })
    expect(chartStateStore.get('project-a', 'btc')?.timeframe).toBe('1h')
    expect(chartStateStore.get('project-b', 'btc')?.timeframe).toBe('1d')
  })

  test('ofProject lists only that project’s charts, by chart tab id', () => {
    chartStateStore.patch('project-a', 'btc', { mounted: true })
    chartStateStore.patch('project-b', 'eth', { mounted: true })
    chartStateStore.patch('project-ab', 'sol', { mounted: true })
    expect(chartStateStore.ofProject('project-a').map(([tabId]) => tabId)).toEqual(['btc'])
  })

  test('patch upserts and merges partials, whichever publisher writes first', () => {
    // ChartCanvas (child) publishes before TradingChartTab (parent) on mount.
    chartStateStore.patch(PROJECT, 'tab-1', { chartType: 'area' })
    chartStateStore.patch(PROJECT, 'tab-1', { mounted: true })
    chartStateStore.patch(PROJECT, 'tab-1', { timeframe: '4h' })
    expect(chartStateStore.get(PROJECT, 'tab-1')).toEqual({
      mounted: true,
      chartType: 'area',
      timeframe: '4h',
    })
  })

  test('a first write defaults mounted to false — only the tab declares itself mounted', () => {
    chartStateStore.patch(PROJECT, 'tab-1', { indicators: ['ema:200'] })
    expect(chartStateStore.get(PROJECT, 'tab-1')?.mounted).toBe(false)
  })

  test('markUnmounted keeps the last-known state, flipped to mounted:false', () => {
    chartStateStore.patch(PROJECT, 'tab-1', {
      mounted: true,
      timeframe: '1h',
      visibleRange: { from: 1, to: 2 },
      lastCandle: { time: 2, close: 10 },
    })
    chartStateStore.markUnmounted(PROJECT, 'tab-1')
    expect(chartStateStore.get(PROJECT, 'tab-1')).toEqual({
      mounted: false,
      timeframe: '1h',
      visibleRange: { from: 1, to: 2 },
      lastCandle: { time: 2, close: 10 },
    })
  })

  test('markUnmounted on an unknown tab is a no-op (never creates ghosts)', () => {
    chartStateStore.markUnmounted(PROJECT, 'tab-x')
    expect(chartStateStore.get(PROJECT, 'tab-x')).toBeUndefined()
  })

  test('the map is capped — the oldest entry is evicted, existing keys keep patching', () => {
    for (let i = 0; i < 64; i++) chartStateStore.patch(PROJECT, `tab-${i}`, { timeframe: '1h' })
    chartStateStore.patch(PROJECT, 'tab-new', { timeframe: '5m' })
    expect(chartStateStore.get(PROJECT, 'tab-0')).toBeUndefined()
    expect(chartStateStore.get(PROJECT, 'tab-new')?.timeframe).toBe('5m')
    // Patching an EXISTING key is a merge, not an insert — no eviction.
    chartStateStore.patch(PROJECT, 'tab-new', { mounted: true })
    expect(chartStateStore.get(PROJECT, 'tab-1')).toBeDefined()
  })
})
