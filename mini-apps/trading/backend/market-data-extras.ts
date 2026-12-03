/**
 * The two `market_data` reads beyond one market's quote: the Technicals page's rating (with the
 * house lenses and the timeframe ladder) and the recent trade tape. Both are what a person sees on
 * the Technicals tab and the tape beside the chart; the agent reads them here, on request
 * (`technicals: true`, `trades: true`), since it does not see the screen.
 *
 * The rating is the SAME engine the page renders (`ui/model/technicalRatings`) and the lenses the
 * same `backend/analysis` functions `manage_chart` detect uses, so the person's eyes and the
 * agent read identical votes. A read that fails says why; it never reads as "nothing there".
 */
import type { Candle } from './contracts'
import type { MarketDataConnection, MarketDataMarket, MarketDataPort } from './market-data-port'
import { errText } from './market-data-render'
import { computeTechnicalRatings, renderTechnicalRatingsText } from '../ui/model/technicalRatings'
import { classifyRegime, trendFit } from './analysis/pattern-detect'
import { hvPercentile, renderHvPercentile } from './analysis/hv-percentile'
import { detectLiquidityPools, renderLiquidityPools } from './analysis/liquidity-pools'
import { ichimokuSignal, renderIchimokuSignal } from './analysis/ichimoku-signal'
import { detectHarmonicPattern, renderHarmonicPattern } from './analysis/harmonic-patterns'
import { detectStructureBreak } from './analysis/structure-breaks'
import { sessionVwap } from './analysis/vwap-analysis'
import { valueAreaPosition, volumeProfile } from './analysis/volume-profile'
import { sizeColumn } from './size-unit'
import { toolNumber } from './tool-number'
import { TECHNICALS_TIMEFRAMES } from './timeframes'

/** Enough bars to warm the 200-period moving averages the rating votes on. */
const TECHNICALS_BARS = 260
/** Prints of the trade tape shown. */
const TRADE_PRINTS = 20

/** The house lenses (regime / structure / VWAP / value area / volatility / events). */
function houseLenses(candles: Candle[], timeframe: string): string[] {
  const lines: string[] = []
  const price = candles.at(-1)?.close
  const regime = classifyRegime(candles, trendFit(candles))
  if (regime) lines.push(`- regime: ${regime.kind}`)
  const brk = detectStructureBreak(candles)
  if (brk) {
    lines.push(
      `- structure: ${brk.direction} ${brk.type} (${brk.type === 'BOS' ? 'continuation' : 'character change'})`,
    )
  }
  const vwap = sessionVwap(candles)
  if (vwap) {
    lines.push(
      `- session VWAP: ${toolNumber(vwap.vwap)} (price ${vwap.distancePct >= 0 ? '+' : ''}${vwap.distancePct.toFixed(2)}%)`,
    )
  }
  const vp = volumeProfile(candles)
  if (vp && price !== undefined) {
    lines.push(`- value area: ${valueAreaPosition(vp, price)} (POC ${toolNumber(vp.poc)})`)
  }
  const hv = hvPercentile(candles, timeframe)
  if (hv) lines.push(...renderHvPercentile(hv))
  lines.push(...renderLiquidityPools(detectLiquidityPools(candles)))
  const ichimoku = ichimokuSignal(candles)
  if (ichimoku) lines.push(...renderIchimokuSignal(ichimoku))
  const harmonic = detectHarmonicPattern(candles)
  if (harmonic) lines.push(...renderHarmonicPattern(harmonic))
  return lines
}

/** Each rung's summary verdict; the base timeframe reuses the headline's candles. */
async function ladderLine(
  port: MarketDataPort,
  id: string,
  symbol: string,
  base: { timeframe: string; candles: Candle[] },
): Promise<string | null> {
  const rungs = await Promise.all(
    TECHNICALS_TIMEFRAMES.map(async (tf) => {
      try {
        const candles =
          tf === base.timeframe ? base.candles : await port.ohlcv(id, symbol, tf, TECHNICALS_BARS)
        const verdict = computeTechnicalRatings(candles)?.summary.verdict
        return verdict ? `${tf} ${verdict.replace('_', ' ').toUpperCase()}` : null
      } catch {
        return null
      }
    }),
  )
  const present = rungs.filter((r): r is string => r !== null)
  if (present.length < 2) return null
  return `- timeframe ladder (summary verdict per rung): ${present.join(' · ')}`
}

/** The Technicals page's rating for one market, as the agent's lines. */
export async function technicalsLines(
  port: MarketDataPort,
  target: Pick<MarketDataConnection, 'id'>,
  symbol: string,
  timeframe: string,
): Promise<string[]> {
  let candles: Candle[]
  try {
    candles = await port.ohlcv(target.id, symbol, timeframe, TECHNICALS_BARS)
  } catch (err) {
    return [`- technicals: unavailable (${errText(err)}).`]
  }
  const ratings = candles.length ? computeTechnicalRatings(candles) : null
  if (!ratings) return [`- technicals: not enough ${timeframe} candles to rate ${symbol}.`]
  const lenses = houseLenses(candles, timeframe)
  const ladder = await ladderLine(port, target.id, symbol, { timeframe, candles })
  if (ladder) lenses.push(ladder)
  return [
    '',
    renderTechnicalRatingsText(symbol, timeframe, ratings),
    ...(lenses.length ? ['', 'Beyond the classics (house lenses):', ...lenses] : []),
  ]
}

/** The recent trade tape. A venue with no public tape says so; that is not "nobody traded". */
export async function tradesLines(
  port: MarketDataPort,
  target: Pick<MarketDataConnection, 'id'>,
  symbol: string,
  market: MarketDataMarket | undefined,
): Promise<string[]> {
  if (!port.trades) return ['- trades: this connection offers no trade tape.']
  try {
    const trades = (await port.trades(target.id, symbol, TRADE_PRINTS)).slice(-TRADE_PRINTS)
    if (trades.length === 0) return [`- trades: none reported for ${symbol} in the recent window.`]
    const stamp = (ms: number) => new Date(ms).toISOString().slice(11, 19)
    return [
      `  last ${trades.length} trades (time UTC | side | price | ${sizeColumn('amount', market)}):`,
      ...trades.map(
        (t) =>
          `  ${t.timestamp === undefined ? '—' : stamp(t.timestamp)} | ${t.side} | ${t.price} | ${t.amount}`,
      ),
    ]
  } catch (err) {
    return [`- trades: unavailable (${errText(err)}).`]
  }
}
