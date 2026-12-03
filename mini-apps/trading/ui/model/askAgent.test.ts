import { describe, expect, test } from 'bun:test'

import { buildTechnicalAnalysisPrefill, type AnalysisRequest } from './askAgent'

const ref = { connectionId: 'public:hyperliquid', symbol: 'BTC/USDC:USDC' }

describe('buildTechnicalAnalysisPrefill', () => {
  const base: AnalysisRequest = {
    timeframe: '1h',
    style: 'intraday',
    strategy: 'trend',
    bias: 'auto',
    risk: 'balanced',
    activeIndicators: ['ema:20', 'rsi:14'],
  }

  test('names the market, its connection and the timeframe the agent reads it on', () => {
    const p = buildTechnicalAnalysisPrefill(ref, base)
    expect(p.text.split('\n')[0]).toBe(
      'Market: BTC/USDC:USDC on connection public:hyperliquid (read it with market_data; the chart is manage_chart\'s).',
    )
    expect(p.text).toContain('BTC/USDC:USDC on the 1h timeframe')
  })

  test('drives the agent through detect → regime → composite signal', () => {
    const p = buildTechnicalAnalysisPrefill(ref, base)
    // detect is step 1 and is auto-drawn.
    expect(p.text).toContain('manage_chart action="detect" with auto_draw FIRST')
    expect(p.text).toContain('REGIME')
    // The narrative must reconcile with the composite vote, not ignore it.
    expect(p.text).toContain('composite')
    // The plan anchors to confluence zones (the strongest levels).
    expect(p.text).toContain('CONFLUENCE')
  })

  test('carries the hard risk numbers for the chosen profile', () => {
    const p = buildTechnicalAnalysisPrefill(ref, { ...base, risk: 'conservative' })
    expect(p.text).toContain('0.5%')
    expect(p.text).toContain('1:3')
  })

  test('enforces anti-fabrication discipline and forbids order placement', () => {
    const p = buildTechnicalAnalysisPrefill(ref, base)
    expect(p.text).toContain('cite the specific number behind every claim')
    expect(p.text).toContain('state the bear case')
    expect(p.text).toContain('do NOT place, modify, or cancel any orders')
  })

  test('bias-aware adds a personalize step referencing trade_history; off omits it', () => {
    const off = buildTechnicalAnalysisPrefill(ref, base)
    expect(off.text).not.toContain('trade_history')
    const on = buildTechnicalAnalysisPrefill(ref, { ...base, biasAware: true })
    expect(on.text).toContain('trade_history')
    expect(on.text).toContain('disposition effect')
  })

  test('an explicit bias is checked against the data, not assumed', () => {
    const long = buildTechnicalAnalysisPrefill(ref, { ...base, bias: 'long' })
    expect(long.text).toContain('LONG bias against the data')
    const auto = buildTechnicalAnalysisPrefill(ref, base)
    expect(auto.text).toContain('no directional bias')
  })
})
