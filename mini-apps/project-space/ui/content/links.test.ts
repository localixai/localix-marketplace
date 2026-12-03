import { describe, expect, test } from 'bun:test'
import { linksInText } from '@localixai/kit/context-links'
import { emptySpace } from '../../shared/format/document'
import { spaceTypes } from '../../shared/types'
import { dropEffectFor } from '../board/useBoardIO'
import { incomingFromPaste, opsFor } from './pipeline'
import { contentOfLink } from './links'

const pasted = (text: string) =>
  ({
    files: [],
    getData: (type: string) => (type === 'text/plain' ? text : ''),
  }) as unknown as DataTransfer

const linkOf = (text: string) => linksInText(text).links[0]!

describe('what an app link becomes on the board', () => {
  test('a file or a folder is the board card that reads it', () => {
    expect(contentOfLink(linkOf('@file:src/a.ts'))).toEqual({
      kind: 'path',
      path: 'src/a.ts',
      isDir: false,
    })
    expect(contentOfLink(linkOf('@folder:src/lib'))).toMatchObject({
      path: 'src/lib',
      isDir: true,
    })
  })

  test('a provider resource is an app link card that keeps its URI', () => {
    const content = contentOfLink(linkOf('localix://resource/database/c1/users'))
    expect(content).toMatchObject({
      type: 'ref',
      props: { kind: 'resource', uri: 'localix://resource/database/c1/users' },
    })
    const props = content.kind === 'element' ? content.props : {}
    expect(spaceTypes.read('ref', props, 1).status).toBe('ok')
  })

  test('a kind an older board kept still reads, as a plain link', () => {
    const kept = { kind: 'session', token: '@session:LOCALIX-42', label: 'Fix the login flow' }
    expect(spaceTypes.read('ref', kept, 1).status).toBe('ok')
  })
})

describe('app links written as text', () => {
  test('a paste of nothing but links is those things; words around them make a note', async () => {
    const links = incomingFromPaste(pasted('@file:src/a.ts localix://resource/git/abc'))
    expect(links.map((item) => (item.kind === 'link' ? item.link.target.kind : item.kind))).toEqual(
      ['file', 'resource'],
    )
    const ops = await opsFor(links, { x: 0, y: 0 }, 'p', emptySpace())
    expect(ops.map((op) => op.op === 'create' && op.type)).toEqual(['file', 'ref'])
    expect(incomingFromPaste(pasted('look at localix://resource/git/abc'))).toEqual([
      { kind: 'text', text: 'look at localix://resource/git/abc' },
    ])
  })

  test('a pasted @file: link is the file card, as a dragged file row is', async () => {
    const ops = await opsFor(
      incomingFromPaste(pasted('@file:src/a.ts')),
      { x: 0, y: 0 },
      'p',
      emptySpace(),
    )
    expect(ops[0]).toMatchObject({ op: 'create', type: 'file', props: { path: 'src/a.ts' } })
  })
})

describe('a drop from a source that only allows moving', () => {
  test('is taken with an effect the source allows', () => {
    expect(dropEffectFor('copy')).toBe('copy')
    expect(dropEffectFor('uninitialized')).toBe('copy')
    expect(dropEffectFor('copyMove')).toBe('copy')
    // An editor tab arms its link on its own reorder gesture.
    expect(dropEffectFor('move')).toBe('move')
    expect(dropEffectFor('link')).toBe('link')
  })
})
