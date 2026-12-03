/**
 * The `localix://resource/k8s` link grammar: a search hit or a pod row names a cluster object
 * with one of these, and the UI anchor (`ui/register/anchor.ts`) opens its tab. Pure and
 * import-free, so the browser bundle can take it.
 *
 *   localix://resource/k8s/<ctx>/<ns>/<pod>
 *   localix://resource/k8s/<ctx>/<ns>/<deployment|service>/<name>
 *   localix://resource/k8s/<ctx>/node/<name>
 */

/** The URI provider this mini app owns. */
export const PROVIDER = 'k8s'

/** The kind-segment literals a namespaced workload URI carries. */
export const WORKLOAD_KINDS = ['deployment', 'service'] as const
export type WorkloadKind = (typeof WORKLOAD_KINDS)[number]
export const isWorkloadKind = (s: string | undefined): s is WorkloadKind =>
  s === 'deployment' || s === 'service'

const pctEncode = (character: string): string =>
  `%${character.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`

/**
 * One path segment, RFC 3986-strict: whitespace, separators and trailing dots are encoded, so a
 * name cannot split into two segments or read as `.`/`..`.
 */
export const encodeSegment = (segment: string): string =>
  encodeURIComponent(segment)
    .replace(/[!'()*]/g, pctEncode)
    .replace(/\.+$/, (run) => pctEncode('.').repeat(run.length))

/**
 * Dynamic Kubernetes names share a positional grammar with marker segments.
 * Percent-encode the first byte when a real namespace/pod equals a marker, so
 * `namespace "node"` cannot alias the Nodes folder and `pod "deployment"`
 * cannot alias a deployment route. The anchor compares the raw marker first, then
 * decodes dynamic segments.
 */
const encodeDynamicSegment = (value: string, reserved: readonly string[] = []): string => {
  const encoded = encodeSegment(value)
  if (!reserved.includes(encoded)) return encoded
  const first = encoded.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')
  return `%${first}${encoded.slice(1)}`
}

export const ctxUri = (ctx: string) => `localix://resource/${PROVIDER}/${encodeSegment(ctx)}`
export const nsUri = (ctx: string, ns: string) =>
  `${ctxUri(ctx)}/${encodeDynamicSegment(ns, ['node'])}`
export const podUri = (ctx: string, ns: string, pod: string) =>
  `${nsUri(ctx, ns)}/${encodeDynamicSegment(pod, WORKLOAD_KINDS)}`
export const nodesUri = (ctx: string) => `${ctxUri(ctx)}/node`
export const nodeUri = (ctx: string, name: string) => `${nodesUri(ctx)}/${encodeSegment(name)}`
export const workloadUri = (ctx: string, ns: string, kind: WorkloadKind, name: string) =>
  `${nsUri(ctx, ns)}/${kind}/${encodeSegment(name)}`
