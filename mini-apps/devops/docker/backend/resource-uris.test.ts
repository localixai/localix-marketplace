import { expect, test } from 'bun:test'

import { parseLocalixResourceUri } from '@localixai/mini-app-sdk/backend'
import { DOCKER_CATEGORIES, DOCKER_ENTITY_PREFIXES } from './contracts'
import { dockerContainerUri } from './resource-uris'

test('a container id is left alone unless it equals a reserved word', () => {
  expect(dockerContainerUri('3f2a9c')).toBe('localix://resource/docker/3f2a9c')
})

test('a container id equal to a reserved word is encoded so it cannot read as a folder or entity', () => {
  for (const word of [...DOCKER_CATEGORIES, ...DOCKER_ENTITY_PREFIXES]) {
    const uri = dockerContainerUri(word)
    const raw = parseLocalixResourceUri(uri)?.segments
    expect(raw).toHaveLength(1)
    expect(raw?.[0]).not.toBe(word)
    expect(decodeURIComponent(raw?.[0] ?? '')).toBe(word)
  }
})
