import { expect, test } from 'bun:test'

import type {
  MiniAppUiHost,
  UiAnchorContribution,
  WorkItemKindContribution,
} from '@localixai/mini-app-sdk/ui'
import { dockerContainerUri } from '../backend/resource-uris'
import { registerDockerContributions } from './register'

test('live Docker tabs stay transient and open from their resource links', () => {
  const workItems: WorkItemKindContribution[] = []
  const anchors: UiAnchorContribution[] = []
  const fileIconNames: string[] = []
  const noop = { register: () => {} }
  const host = {
    workItems: { register: (item: WorkItemKindContribution) => workItems.push(item) },
    railSections: noop,
    railViewlets: noop,
    search: noop,
    anchors: {
      register: (anchor: UiAnchorContribution) => {
        anchors.push(anchor)
        return true
      },
    },
    resourceRefIcons: noop,
    fileIcons: { register: (name: string) => fileIconNames.push(name) },
    fileEditors: noop,
    fileFormats: noop,
  } as unknown as MiniAppUiHost

  registerDockerContributions(host)

  expect(fileIconNames).toEqual(['dockerfile'])

  const container = workItems.find((item) => item.kind === 'devops:docker-container')
  expect(container?.restorable).toBe(false)
  // A project kind: its Exec shells into the terminal of the project it belongs to.
  expect(container?.scope).toBeUndefined()

  const resource = workItems.find((item) => item.kind === 'devops:docker-resource')
  expect(resource?.restorable).toBe(false)
  expect(resource?.scope).toBe('global')

  expect(anchors[0]?.resolve('localix://resource/docker/image/sha256%3Aabc')).toMatchObject({
    kind: 'work-item',
    workKind: 'devops:docker-resource',
    id: 'devops:docker-resource:localix://resource/docker/image/sha256%3Aabc',
    title: 'sha256:abc',
    payload: {
      resourceKind: 'image',
      resourceIdentity: 'sha256:abc',
      uri: 'localix://resource/docker/image/sha256%3Aabc',
    },
  })

  expect(anchors[0]?.resolve('localix://resource/docker/images')).toMatchObject({
    kind: 'work-item',
    workKind: 'devops:workspace',
    id: 'devops:workspace',
    payload: { area: 'containers', dockerResource: 'images' },
  })

  // A container whose id equals a reserved word is percent-encoded in its link (`%69mages`), so
  // only the raw segment tells it from the category folder: it must open the container's tab.
  expect(anchors[0]?.resolve('localix://resource/docker/%69mages')).toMatchObject({
    workKind: 'devops:docker-container',
    payload: { containerId: 'images' },
  })
  expect(anchors[0]?.resolve('localix://resource/docker/%69mage')).toMatchObject({
    workKind: 'devops:docker-container',
    payload: { containerId: 'image' },
  })
  expect(anchors[0]?.resolve(dockerContainerUri('volumes'))).toMatchObject({
    workKind: 'devops:docker-container',
    payload: { containerId: 'volumes' },
  })
  // An entity whose NAME is a marker stays a value: `volume/network` is the volume "network".
  expect(anchors[0]?.resolve('localix://resource/docker/volume/network')).toMatchObject({
    workKind: 'devops:docker-resource',
    payload: { resourceKind: 'volume', resourceIdentity: 'network' },
  })
})
