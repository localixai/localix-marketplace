import { expect, test } from 'bun:test'
import { recordingMiniAppUiHost } from '@localixai/mini-app-sdk/ui/testing'

import { GAME_KIND, GAME_URI } from '../shared/resource'
import { registerUi } from './register'

test('registers one board per project, its launcher and the anchor its tool opens — once per host', () => {
  const { host, registrations } = recordingMiniAppUiHost()
  registerUi(host)
  registerUi(host)

  expect(registrations.workItems).toHaveLength(1)
  expect(registrations.workItems[0]).toMatchObject({
    kind: GAME_KIND,
    restorable: true,
    scope: 'project',
  })
  expect(registrations.railViewlets[0]).toMatchObject({ kind: GAME_KIND, title: '2048' })

  const second = recordingMiniAppUiHost()
  registerUi(second.host)
  expect(second.registrations.workItems).toHaveLength(1)
})

// The steps the agent read beside the board told it to pause whenever it stopped.
test('what the agent is told beside the board asks for play, never for a pause', () => {
  const { host, registrations } = recordingMiniAppUiHost()
  registerUi(host)
  const context = JSON.stringify(registrations.workItems[0])
  expect(context).toContain('until the game ends')
  expect(context).not.toMatch(/pause/iu)
})

test('the board URI opens the board; any other URI is left to other anchors', () => {
  const { host, registrations } = recordingMiniAppUiHost()
  registerUi(host)
  const anchor = registrations.anchors[0] as { resolve: (uri: string) => unknown }

  expect(anchor.resolve(GAME_URI)).toMatchObject({ kind: 'work-item', workKind: GAME_KIND })
  expect(anchor.resolve('localix://resource/game-2048/other')).toBeNull()
  expect(anchor.resolve('localix://resource/tic-tac-toe/game')).toBeNull()
})
