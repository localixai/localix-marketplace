import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { defineAgentTool, type AgentToolExecutionContext } from '@localixai/mini-app-sdk/backend'
import type { MiniAppContext } from '@localixai/mini-app-sdk/backend'
import { z } from 'zod'

import { createApiTool } from './api-tool'
import type { ApiWorkspaceFrame } from './collection-command'
import { createActiveEnvironmentStore } from './collection/active-environment'
import { createFileEnvironmentStore } from './collection/environments'
import { createCollectionStore } from './collection/store'
import { createFileEnvironmentService } from './environments/file-service'
import type { EnvironmentService } from './environments/service'
import { followApiWorkspace } from './workspace-stream'

let root: string

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'localix-api-tool-scope-'))
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('agent saves and workbench reads one project collection', () => {
  test('save resolves the executing project before choosing the request file', async () => {
    const bootStore = createCollectionStore(path.join(root, 'boot', '.localix', 'api'))
    const projectRoot = path.join(root, 'LOCALIX-849')
    const projectStore = createCollectionStore(path.join(projectRoot, '.localix', 'api'))
    const environments = {} as EnvironmentService
    const seenProjects: Array<string | undefined> = []
    const ctx = {
      cwd: path.join(root, 'boot'),
      stateDir: path.join(root, 'state'),
      z,
      defineTool: defineAgentTool,
      config: {},
      helpers: {
        configNumber: (_value: unknown, fallback: number) => fallback,
        configBoolean: (_value: unknown, fallback: boolean) => fallback,
        errorResult: (message: string) => ({ content: message, isError: true }),
      },
      ui: { offer: (details: unknown) => details },
    } as unknown as MiniAppContext
    const tool = createApiTool({
      ctx,
      store: bootStore,
      environments,
      resolveSecret: async () => null,
      userId: 'u',
      resolveScope: async (projectId) => {
        seenProjects.push(projectId)
        return { store: projectStore, environments }
      },
    })
    const frames: ApiWorkspaceFrame[] = []
    const stop = followApiWorkspace('u', (frame) => frames.push(frame))
    const execution: AgentToolExecutionContext = { project: { id: 'LOCALIX-849' } }

    const result = await tool.execute(
      'call-1',
      {
        action: 'save',
        name: 'agent-created',
        method: 'GET',
        url: 'https://httpbin.org/get',
      },
      undefined,
      undefined,
      execution,
    )

    expect(seenProjects).toEqual(['LOCALIX-849'])
    expect(result.content).toContain('Saved only — no HTTP call was made')
    expect((await projectStore.list()).map((request) => request.name)).toEqual(['agent-created'])
    expect(await bootStore.list()).toEqual([])
    expect(
      await Bun.file(path.join(projectRoot, '.localix/api/agent-created.request.json')).exists(),
    ).toBe(true)
    stop()
    expect(frames).toEqual([
      {
        projectId: 'LOCALIX-849',
        command: { type: 'collection_changed', target: 'request', action: 'save' },
      },
    ])
  })

  test('a unified api_client environment save vaults a literal before it reaches disk', async () => {
    const bootStore = createCollectionStore(path.join(root, 'boot', '.localix', 'api'))
    const projectRoot = path.join(root, 'LOCALIX-849')
    const collectionRoot = path.join(projectRoot, '.localix', 'api')
    const projectStore = createCollectionStore(collectionRoot)
    const secrets = new Map<string, string>()
    const projectEnvironments = createFileEnvironmentService(
      createFileEnvironmentStore(collectionRoot),
      createActiveEnvironmentStore(path.join(root, 'state')),
      collectionRoot,
      {
        storeSecret: async (_userId, key, value) => {
          if (secrets.has(key)) return false
          secrets.set(key, value)
          return true
        },
        resolveSecret: async (_userId, key) => secrets.get(key) ?? null,
      },
    )
    const ctx = {
      cwd: path.join(root, 'boot'),
      stateDir: path.join(root, 'state'),
      z,
      defineTool: defineAgentTool,
      config: {},
      helpers: {
        configNumber: (_value: unknown, fallback: number) => fallback,
        configBoolean: (_value: unknown, fallback: boolean) => fallback,
        errorResult: (message: string) => ({ content: message, isError: true }),
      },
      ui: { offer: (details: unknown) => details },
    } as unknown as MiniAppContext
    const tool = createApiTool({
      ctx,
      store: bootStore,
      environments: projectEnvironments,
      resolveSecret: async () => null,
      userId: 'u',
      resolveScope: async () => ({ store: projectStore, environments: projectEnvironments }),
    })
    const frames: ApiWorkspaceFrame[] = []
    const stop = followApiWorkspace('u', (frame) => frames.push(frame))
    const execution: AgentToolExecutionContext = { project: { id: 'LOCALIX-849' } }

    const result = await tool.execute(
      'call-2',
      {
        action: 'save',
        target: 'environment',
        name: 'staging',
        variables: [{ name: 'token', value: 'literal-secret', secret: true }],
      },
      undefined,
      undefined,
      execution,
    )

    expect(result.isError).toBeUndefined()
    const text = await Bun.file(path.join(collectionRoot, 'environments/staging.json')).text()
    expect(text).not.toContain('literal-secret')
    expect(text).toContain('${secret:REST_ENV_STAGING_TOKEN}')
    expect(secrets.get('REST_ENV_STAGING_TOKEN')).toBe('literal-secret')
    stop()
    expect(frames).toEqual([
      {
        projectId: 'LOCALIX-849',
        command: { type: 'collection_changed', target: 'environment', action: 'save' },
      },
    ])
  })
})
