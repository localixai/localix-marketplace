import { expect, test } from 'bun:test'

import { recordingMiniAppUiHost } from '@localixai/mini-app-sdk/ui/testing'
import type {
  RailSectionContribution,
  RailViewletContribution,
  SearchDomainContribution,
  StatusItemContribution,
  UiAnchorContribution,
  WorkItemKindContribution,
} from '@localixai/mini-app-sdk/ui'
import { registerUi } from './register'

/**
 * Registration goes through the SDK's recording host, not a hand-built literal.
 *
 * The literal this replaced named every seam the mini app used and cast past the rest, so the day
 * the contract grew one more, `registerUi` died on `undefined.register` — inside the test whose
 * job is to prove registration works. The completeness check belongs in the package that owns the
 * contract, and does.
 */
test('registers Database as a root workspace and routes resource anchors into Explorer', () => {
  const { host, registrations } = recordingMiniAppUiHost()

  registerUi(host)

  const workItems = registrations.workItems as WorkItemKindContribution[]
  const railSections = registrations.railSections as RailSectionContribution[]
  const railViewlets = registrations.railViewlets as RailViewletContribution[]
  const searchDomains = registrations.search as SearchDomainContribution[]
  const anchor = (registrations.anchors as UiAnchorContribution[])[0]

  expect(railSections).toEqual([])
  expect(railViewlets.map((viewlet) => viewlet.kind)).toEqual(['database:workspace'])
  expect(railViewlets[0]?.title).toBe('Database')
  expect(railViewlets[0]?.defaultArea).toBe('overflow')
  expect(railViewlets[0]?.Mount).toBeDefined()
  expect(searchDomains).toMatchObject([
    {
      id: 'database:search',
      scope: { prefix: 'db', aliases: ['sql'], icon: 'database' },
    },
  ])
  expect(searchDomains[0]?.icons?.database).toBeDefined()
  expect(workItems.map((item) => item.kind).sort()).toEqual([
    'database:connection',
    'database:console',
    'database:diagram',
    'database:table',
    'database:workspace',
  ])
  // Every kind belongs to a project: the explorer opens consoles and tables into its own project.
  // A 'global' kind would have to guess which project that is.
  expect(workItems.every((item) => item.scope !== 'global')).toBe(true)
  expect(workItems.every((item) => item.restorable === true)).toBe(true)
  // Connection, table and diagram tabs are tinted like their connection's console.
  for (const kind of ['database:connection', 'database:table', 'database:diagram']) {
    const contribution = workItems.find((item) => item.kind === kind)
    const tab = (resourceUri: string) => ({
      kind,
      id: `${kind}:x`,
      title: 'users',
      payload: { resourceUri, color: 'blue' },
    })
    expect(contribution?.iconTint?.(tab('localix://resource/db/primary'))).toBe(
      workItems
        .find((item) => item.kind === 'database:console')
        ?.iconTint?.(tab('localix://resource/db/primary')),
    )
  }

  expect(anchor?.resolve('localix://resource/db/primary/_/public/users')).toEqual({
    kind: 'work-item',
    workKind: 'database:workspace',
    id: 'database:workspace',
    title: 'Database',
    payload: { area: 'explorer', resourceUri: 'localix://resource/db/primary/_/public/users' },
  })
  expect(anchor?.resolve('localix://resource/trade/primary')).toBeNull()

  // Asserted here rather than in a second test: `registerUi` is once-only, so a second call
  // records nothing and a second case would prove only that.
  const items = registrations.statusItems as StatusItemContribution[]
  expect(items.map(({ id, placement }) => ({ id, placement }))).toEqual([
    { id: 'database:connection', placement: 'titlebar' },
  ])
})
