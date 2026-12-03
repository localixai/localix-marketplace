import { expect, test } from 'bun:test'
import {
  awaitGraphReportSince,
  awaitGraphView,
  clearAgentView,
  readAgentView,
  readGraphView,
  reportGraphView,
  requestGraphReport,
  showInView,
  subscribeAgentView,
  type AgentViewEvent,
} from './agent-view'

test('an open tab is pushed each request; a late tab gets a fresh one, never an expired move', () => {
  const root = '/fixture/command-delivery'
  showInView(root, 'project', { highlight: [], requestedAt: Date.now() - 20_000 })
  const late: AgentViewEvent[] = []
  const offLate = subscribeAgentView(root, 'project', (event) => late.push(event))
  // Expired: replaying it would move a camera the person has moved since.
  expect(late).toEqual([])
  const command = showInView(root, 'project', { highlight: [], requestedAt: Date.now() })
  expect(late).toEqual([{ kind: 'agent', agent: command }])
  const other: AgentViewEvent[] = []
  const offOther = subscribeAgentView(root, 'other-project', (event) => other.push(event))
  const opened: AgentViewEvent[] = []
  const offOpened = subscribeAgentView(root, 'project', (event) => opened.push(event))
  expect(opened).toEqual([{ kind: 'agent', agent: command }])
  offLate()
  showInView(root, 'project', { highlight: [], requestedAt: Date.now() })
  expect(late).toHaveLength(1)
  expect(opened).toHaveLength(2)
  expect(other).toEqual([])
  offOpened()
  offOther()
  clearAgentView(root, 'project')
})

test('a report is asked of the open tab and answered by the next report it sends', async () => {
  const root = '/fixture/report-request'
  // Nobody listening: the caller is told so instead of waiting out a timeout.
  expect(requestGraphReport(root, 'project')).toBe(false)
  const asks: AgentViewEvent[] = []
  const off = subscribeAgentView(root, 'project', (event) => asks.push(event))
  const since = Date.now()
  expect(requestGraphReport(root, 'project')).toBe(true)
  expect(asks.map((event) => event.kind)).toEqual(['report'])
  const answer = awaitGraphReportSince(root, 'project', since, 200)
  const report = {
    revision: 0,
    scope: 'dir:',
    trail: [],
    selected: null,
    viewport: { x: 0, y: 0, zoom: 1 },
    size: { width: 800, height: 600 },
    visible: ['file:a.ts'],
  }
  reportGraphView(root, 'project', report)
  expect(await answer).toEqual(report)
  expect(readGraphView(root, 'project')).toEqual(report)
  off()
  expect(requestGraphReport(root, 'project')).toBe(false)
  // The last tab closing forgets its camera: nothing per project outlives the tab that made it.
  expect(readGraphView(root, 'project')).toBeUndefined()
})

test('commands and reports belong to a project id as well as a root', async () => {
  const root = '/fixture/project-isolation'
  const request = showInView(root, 'project-a', { scope: 'dir:src', highlight: ['file:src/a.ts'] })
  expect(readAgentView(root, 'project-a')).toEqual(request)
  expect(readAgentView(root, 'project-b')).toBeUndefined()
  const report = {
    revision: request.revision,
    scope: 'dir:src',
    trail: [],
    selected: null,
    viewport: { x: 0, y: 0, zoom: 1 },
    size: { width: 800, height: 600 },
    visible: ['file:src/a.ts'],
  }
  const pending = awaitGraphView(root, 'project-a', request.revision, 50)
  reportGraphView(root, 'project-b', report)
  expect(readGraphView(root, 'project-a')).toBeUndefined()
  reportGraphView(root, 'project-a', report)
  expect(await pending).toEqual(report)
  clearAgentView(root, 'project-b')
  expect(readAgentView(root, 'project-a')).toEqual(request)
  clearAgentView(root, 'project-a')
})

test('only the matching request confirms a camera move; older reports never overwrite it', async () => {
  const root = '/fixture/report-order'
  const report = {
    revision: 10,
    scope: 'dir:src',
    trail: [],
    selected: null,
    viewport: { x: 0, y: 0, zoom: 1 },
    size: { width: 800, height: 600 },
    visible: [],
  }
  reportGraphView(root, 'project', report)
  reportGraphView(root, 'project', { ...report, revision: 9 })
  expect(readGraphView(root, 'project')?.revision).toBe(10)
  expect(await awaitGraphView(root, 'project', 11, 5)).toBeNull()
})
