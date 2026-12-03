import { describe, expect, test } from 'bun:test'
import path from 'node:path'
import type { DocExtractParams, DocumentExtractPort } from '@localixai/mini-app-sdk/backend'
import { callTool, testMiniAppContext } from '@localixai/mini-app-sdk/backend/testing'
import { createDocumentReadTool, parsePages } from './read-tool'

/** A port that records what it was asked and answers with one short text document. */
function recordingPort(fail?: string) {
  const calls: DocExtractParams[] = []
  const port: DocumentExtractPort = {
    async extract(params) {
      calls.push(params)
      if (fail) throw new Error(fail)
      return { kind: 'text', markdown: 'Quarterly report', metadata: { format: 'docx' } }
    },
  }
  return { calls, port }
}

describe('parsePages', () => {
  test('reads one page, a closed range and an open range', () => {
    expect(parsePages('3')).toEqual({ start: 3, end: 3 })
    expect(parsePages('1-5')).toEqual({ start: 1, end: 5 })
    expect(parsePages('10-')).toEqual({ start: 10 })
  })

  test('refuses what is not a 1-based range', () => {
    for (const bad of ['0', '5-2', 'all', '', '1-2-3']) expect(parsePages(bad)).toBeNull()
  })
})

describe('documents_read', () => {
  test('resolves a relative path in the project folder and renders the extraction', async () => {
    await using ctx = await testMiniAppContext({ name: 'documents' })
    const { calls, port } = recordingPort()
    const registration = { tools: [createDocumentReadTool(ctx, port)] }

    const result = await callTool(registration, 'documents_read', {
      path: 'docs/report.docx',
      pages: '2-4',
      sheet: 'Totals',
    })

    expect(result.isError).toBe(false)
    expect(result.text).toContain('[DOCX]')
    expect(result.text).toContain('Quarterly report')
    expect(calls).toEqual([
      {
        path: path.join(ctx.cwd, 'docs/report.docx'),
        pageRange: { start: 2, end: 4 },
        sheet: 'Totals',
      },
    ])
  })

  test('a bad page range is an error and extracts nothing', async () => {
    await using ctx = await testMiniAppContext({ name: 'documents' })
    const { calls, port } = recordingPort()
    const registration = { tools: [createDocumentReadTool(ctx, port)] }

    const result = await callTool(registration, 'documents_read', {
      path: '/abs/report.pdf',
      pages: 'first',
    })

    expect(result.isError).toBe(true)
    expect(calls).toHaveLength(0)
  })

  test('a failed extraction says which file and why', async () => {
    await using ctx = await testMiniAppContext({ name: 'documents' })
    const { port } = recordingPort('unsupported format')
    const registration = { tools: [createDocumentReadTool(ctx, port)] }

    const result = await callTool(registration, 'documents_read', { path: '/abs/a.bin' })

    expect(result.isError).toBe(true)
    expect(result.text).toBe('/abs/a.bin could not be read: unsupported format')
  })
})
