/**
 * URI activation for `localix://resource/docker/…`: which tab (or which workspace
 * area) a Docker resource reference opens.
 */
import { parseLocalixResourceUri } from '@localixai/mini-app-sdk/ui'
import { localixResourceUri } from '@localixai/mini-app-sdk/navigation'
import { RESERVED_DOCKER } from '../../backend/resource-uris'
import { saveDevOpsArea } from '../../../ui/model/devopsView'

const DOCKER_AREA_RESOURCE: Record<string, 'images' | 'volumes' | 'networks'> = {
  image: 'images',
  images: 'images',
  volume: 'volumes',
  volumes: 'volumes',
  network: 'networks',
  networks: 'networks',
}

export function resolveDockerAnchor(id: string) {
  const parsed = parseLocalixResourceUri(id)
  if (parsed?.provider !== 'docker') return null
  // Reserved words (categories, entity prefixes) are matched on the RAW segments: a container id
  // that equals one is percent-encoded by `dockerContainerUri`, so decoding first would turn it
  // into a folder. Only the values taken from the URI are decoded.
  const raw = parsed.segments
  const seg = raw.map((segment) => decodeURIComponent(segment))
  if (raw[0] && !RESERVED_DOCKER.has(raw[0])) {
    return {
      kind: 'work-item' as const,
      workKind: 'devops:docker-container',
      id: `devops:docker-container:${seg[0]}`,
      title: seg[0],
      payload: { containerId: seg[0], name: seg[0] },
    }
  }
  if ((raw[0] === 'image' || raw[0] === 'volume' || raw[0] === 'network') && seg[1]) {
    const resourceKind = raw[0]
    const uri = localixResourceUri('docker', [resourceKind, seg[1]])
    return {
      kind: 'work-item' as const,
      workKind: 'devops:docker-resource',
      id: `devops:docker-resource:${uri}`,
      title: seg[1],
      payload: { resourceKind, resourceIdentity: seg[1], uri },
    }
  }
  saveDevOpsArea('containers')
  return {
    kind: 'work-item' as const,
    workKind: 'devops:workspace',
    id: 'devops:workspace',
    title: 'DevOps Workspace',
    payload: {
      area: 'containers',
      dockerResource: DOCKER_AREA_RESOURCE[raw[0] ?? ''] ?? 'containers',
    },
  }
}
