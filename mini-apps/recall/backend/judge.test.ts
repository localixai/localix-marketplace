import { describe, expect, test } from 'bun:test'
import { fakeSemantic, requestRoute } from '@localixai/mini-app-sdk/backend/testing'
import { registerRecall } from './index'
import { meaningHits } from './judge'
import { addReady, callTool, recallApp, route } from './test-support'

/** Similar cards, placement and typed answers: by meaning or exact text, else the person decides. */

describe('judgments', () => {
  // The fake index matches a document that holds every word of the query.
  test('similar cards: exact text without the model, meaning once it is ready', async () => {
    const semantic = fakeSemantic()
    await using ctx = await recallApp({ host: { semantic } })
    await addReady(ctx.app, [{ front: 'the capital of France', back: 'Paris' }])

    const exact = await route(ctx.app, 'similar', { body: { front: 'The capital of France!' } })
    expect(exact.by).toBe('exact')
    expect(exact.similar).toEqual([expect.objectContaining({ exact: true, score: 1 })])

    semantic.ready = true
    const meaning = await route(ctx.app, 'similar', { body: { front: 'France capital' } })
    expect(meaning.by).toBe('meaning')
    expect(meaning.similar[0]).toMatchObject({ exact: false, front: 'the capital of France' })
  })

  // An agent's tool runs in a load with no `host`; newer hosts give it the index as `ctx.semantic`.
  test("the agent's tools search by meaning from their own load, which has no host", async () => {
    const semantic = fakeSemantic()
    await using boot = await recallApp({ host: { semantic } })
    await addReady(boot.app, [{ front: 'the capital of France', back: 'Paris' }, { front: 'Mitochondria?', back: 'powerhouse' }])
    semantic.ready = true
    const tools = registerRecall(Object.assign(Object.create(boot), { host: undefined, semantic }), { clock: boot.clock })

    const found = await callTool(tools, 'recall_find_cards', { query: 'France capital', mode: 'meaning' })
    expect(found.text).toContain('the capital of France')
    expect(found.text).not.toContain('matched by words instead')
  })

  // The index ranks every note against a query; only those that stand out (z >= gate) match. The
  // list used to show all of them, so a search for planets listed Spanish words third.
  test('a meaning search lists only the notes that stand out from the rest', async () => {
    const semantic = fakeSemantic()
    await using ctx = await recallApp({ host: { semantic } })
    const [planet, word] = await addReady(ctx.app, [{ front: 'Largest planet', back: 'Jupiter' }, { front: 'quizás', back: 'maybe' }])
    semantic.ready = true
    Object.assign(semantic, {
      query: async () => [
        { key: planet, chunk: 0, excerpt: '', z: 3.1, gate: 2.2, cosine: 0.7, scope: null },
        { key: word, chunk: 0, excerpt: '', z: 0.4, gate: 2.2, cosine: 0.2, scope: null },
      ],
    })
    const page = await route(ctx.app, 'library', { query: { q: 'planets and stars', mode: 'meaning' } })
    expect(page.rows.map((row: { note: { id: string } }) => row.note.id)).toEqual([planet])
    expect(page.total).toBe(1)
  })

  test('an Inbox card is placed where its nearest cards are, by meaning', async () => {
    const semantic = fakeSemantic()
    await using ctx = await recallApp({ host: { semantic } })
    await addReady(
      ctx.app,
      [
        { front: 'mitochondria cell organelle', back: 'energy', tags: ['cells'] },
        { front: 'ribosome cell organelle', back: 'proteins', tags: ['cells'] },
      ],
      'Biology',
    )
    await addReady(ctx.app, [{ front: 'treaty of versailles', back: '1919' }], 'History')
    const inbox = await route(ctx.app, 'noteCreate', { body: { front: 'cell organelle', back: 'organelle' } })
    semantic.ready = true

    const { suggestions } = await route(ctx.app, 'placement', { body: { ids: [inbox.note.id] } })
    expect(suggestions).toEqual([
      { noteId: inbox.note.id, deck: expect.objectContaining({ name: 'Biology' }), tags: ['cells'], by: 'meaning' },
    ])
  })

  test('without a clear neighbour a note stays in the Inbox', async () => {
    await using ctx = await recallApp()
    await route(ctx.app, 'deckCreate', { body: { name: 'Geography', description: 'Places' } })
    await route(ctx.app, 'noteCreate', { body: { front: 'Longest river?', back: 'Nile' } })
    const { suggestions } = await route(ctx.app, 'placement', { body: {} })
    expect(suggestions[0]).toMatchObject({ deck: null, by: 'none' })
  })

  test('typed answers: an exact match is Good, an empty one Again, anything else the person grades', async () => {
    await using ctx = await recallApp()
    await addReady(ctx.app, [{ kind: 'typed', front: 'Spell: necessary', back: 'Necessary' }])
    const cardId = (await route(ctx.app, 'studyNext')).card.card.id
    expect(await route(ctx.app, 'studyCheck', { body: { cardId, answer: ' necessary! ' } })).toEqual({
      verdict: 'correct',
      rating: 3,
      by: 'exact',
      expected: 'Necessary',
    })
    const close = await requestRoute(ctx.app, 'POST', '/study/check', { cardId, answer: 'neccesary' })
    expect(close.json).toMatchObject({ verdict: 'unsure', rating: null, by: 'none' })
    const empty = await requestRoute(ctx.app, 'POST', '/study/check', { cardId, answer: '  ' })
    expect(empty.json).toMatchObject({ verdict: 'wrong', rating: 1, by: 'exact' })
  })
})

describe('meaningHits', () => {
  const m = (excerpt: string, z: number) => ({ key: excerpt, chunk: 0, excerpt, z, gate: 2.37, cosine: 0.6, scope: null })
  // z values measured on EmbeddingGemma with a 61-note collection: a topic query lifts several
  // related notes to about 2 and none past the gate, while a short note ("quizás") rides near every
  // query at about 1.8.
  test('a topic query keeps the notes that share its words and drops the noise', () => {
    const hits = meaningHits('planets and stars', [
      m('Hottest planet Venus', 2.35),
      m('The Sun is about 150 million km', 1.96),
      m('quizás maybe', 1.83),
      m('Closest star to the Sun Proxima Centauri', 1.73),
      m('Planet with the most prominent rings Saturn', 1.43),
    ])
    expect(hits).toEqual(['Hottest planet Venus', 'Closest star to the Sun Proxima Centauri', 'Planet with the most prominent rings Saturn'])
  })

  test('a note that stands out by meaning matches without sharing a word, and leads', () => {
    const hits = meaningHits('mitochondria energy', [m('Powerhouse of the cell? The mitochondrion', 3.07), m('quizás maybe', 1.6)])
    expect(hits).toEqual(['Powerhouse of the cell? The mitochondrion'])
  })
})
