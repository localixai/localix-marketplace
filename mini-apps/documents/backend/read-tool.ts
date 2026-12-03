/**
 * `documents_read` — the agent's one way into a document's content.
 *
 * The agent is the person's own coding agent, reached through Localix's tool server: its `Read`
 * tool sees a .docx, .xlsx or .pptx as binary. This tool runs the file through the same
 * extraction port the viewers use (`document.extract`, content-addressed and cached) and answers
 * with the bounded, model-facing text the SDK renders, so a long document pages instead of
 * flooding the context.
 */
import path from 'node:path'
import {
  renderDocumentForModel,
  type DocumentExtractPort,
  type MiniAppContext,
} from '@localixai/mini-app-sdk/backend'

/** `"3"`, `"1-5"` or `"10-"`: a 1-based page or slide range; null when it is not one. */
export function parsePages(pages: string): { start: number; end?: number } | null {
  const match = /^\s*(\d+)\s*(?:-\s*(\d*)\s*)?$/.exec(pages)
  if (!match) return null
  const start = Number(match[1])
  if (start < 1) return null
  if (match[2] === undefined) return { start, end: start }
  if (match[2] === '') return { start }
  const end = Number(match[2])
  return end >= start ? { start, end } : null
}

export function createDocumentReadTool(
  ctx: Pick<MiniAppContext, 'z' | 'defineTool'> & { cwd?: string },
  port: DocumentExtractPort,
) {
  const z = ctx.z
  return ctx.defineTool({
    name: 'documents_read',
    label: 'Read a document',
    description:
      'Read the text of a PDF, Word (DOCX, DOC, ODT), PowerPoint (PPTX) or Excel (XLSX, XLS, XLSM, XLSB) file: Markdown for text and slides, a table for a sheet. PDFs without a text layer have no text to give. Plain text and CSV files need no extraction: read them with your own Read tool.',
    inputSchema: z.object({
      path: z
        .string()
        .trim()
        .min(1)
        .max(4096)
        .describe('The file: absolute, or relative to the project folder.'),
      pages: z
        .string()
        .trim()
        .max(32)
        .optional()
        .describe('Pages or slides to read: "3", "1-5" or "10-". The whole document when omitted.'),
      sheet: z
        .union([z.string().trim().min(1).max(200), z.number().int().min(0)])
        .optional()
        .describe("A workbook's sheet, by name or 0-based index. The first sheet when omitted."),
      byte_offset: z
        .number()
        .int()
        .min(0)
        .optional()
        .describe('Where to continue a long result, as the previous answer said.'),
    }),
    mutates: false,
    behaviorHints: { readOnlyHint: true, idempotentHint: true },
    async execute(_toolCallId, input) {
      const pageRange = input.pages ? parsePages(input.pages) : undefined
      if (pageRange === null)
        return {
          content: `"${input.pages}" is not a page range: use "3", "1-5" or "10-".`,
          isError: true,
        }
      const file = path.isAbsolute(input.path)
        ? input.path
        : path.resolve(ctx.cwd ?? process.cwd(), input.path)
      try {
        const doc = await port.extract({
          path: file,
          ...(pageRange ? { pageRange } : {}),
          ...(input.sheet !== undefined ? { sheet: input.sheet } : {}),
          ...(input.byte_offset ? { offset: input.byte_offset } : {}),
        })
        return { content: renderDocumentForModel(doc, input.byte_offset ?? 0) }
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error)
        return { content: `${file} could not be read: ${reason}`, isError: true }
      }
    },
  })
}
