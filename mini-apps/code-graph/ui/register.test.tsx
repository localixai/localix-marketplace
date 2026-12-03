import { expect, test } from 'bun:test'
import { recordingMiniAppUiHost } from '@localixai/mini-app-sdk/ui/testing'
import { GRAPH_KIND, GRAPH_URI } from '../shared/resource'
import { registerUi } from './register'

test('registers one map per project, its launcher and its anchor — once per host', () => {
  const { host, registrations } = recordingMiniAppUiHost()
  registerUi(host)
  registerUi(host)
  expect(registrations.workItems).toHaveLength(1)
  expect(registrations.workItems[0]).toMatchObject({
    kind: GRAPH_KIND,
    restorable: true,
    scope: 'project',
  })
  expect(registrations.railViewlets[0]).toMatchObject({ kind: GRAPH_KIND, title: 'Code Graph' })
})

test('the map URI opens the map; any other URI is not the anchor’s', () => {
  const { host, registrations } = recordingMiniAppUiHost()
  registerUi(host)
  const anchor = registrations.anchors[0] as { resolve: (uri: string) => unknown }
  expect(anchor.resolve(GRAPH_URI)).toMatchObject({ kind: 'work-item', workKind: GRAPH_KIND })
  expect(anchor.resolve(`${GRAPH_URI}/p7`)).toBeNull()
  expect(anchor.resolve('localix://resource/code-graph/other')).toBeNull()
})
