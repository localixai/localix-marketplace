/**
 * The `localix://resource/docker` link of a container. A bare container id shares its position
 * with the category folders and entity prefixes (`containers`, `image`, …), so an id that equals
 * one of those words has its first byte percent-encoded: the anchor
 * (`ui/register/anchor.ts`) matches the reserved words on the raw segment and decodes only values.
 * Pure, so the backend search provider and the UI take the same builder.
 */
import { localixResourceUri } from '@localixai/mini-app-sdk/navigation'
import { DOCKER_CATEGORIES, DOCKER_ENTITY_PREFIXES } from './contracts'

export const RESERVED_DOCKER: ReadonlySet<string> = new Set<string>([
  ...DOCKER_CATEGORIES,
  ...DOCKER_ENTITY_PREFIXES,
])

export function dockerContainerUri(id: string): string {
  const uri = localixResourceUri('docker', [id])
  if (!RESERVED_DOCKER.has(id)) return uri
  const first = id.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')
  return `${uri.slice(0, uri.length - id.length)}%${first}${id.slice(1)}`
}
