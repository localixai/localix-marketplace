import { z } from 'zod'
import { miniAppApiFetch, unwrapMiniAppResponse } from '@localixai/mini-app-sdk/ui/transport'
import { resumeSchema, resumeSummarySchema, type ResumeDocument } from '../shared/schema'
import { revisionRecordSchema } from '../shared/file-contract'
import type { ResumeOperation } from '../shared/operations'

async function request(
  projectId: string,
  path: string,
  method = 'GET',
  body?: unknown,
  signal?: AbortSignal,
) {
  const response = await miniAppApiFetch(
    `/rpc/resume${path}?${new URLSearchParams({ projectId })}`,
    {
      method,
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(10_000)])
        : AbortSignal.timeout(10_000),
      ...(body === undefined
        ? {}
        : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    },
  )
  return unwrapMiniAppResponse<unknown>(response)
}
export const resumeApi = {
  list: async (projectId: string, signal?: AbortSignal) =>
    z
      .strictObject({ resumes: z.array(resumeSummarySchema) })
      .parse(await request(projectId, '', 'GET', undefined, signal)).resumes,
  get: async (projectId: string, id: string, signal?: AbortSignal) =>
    resumeSchema.parse(await request(projectId, `/${id}`, 'GET', undefined, signal)),
  create: async (projectId: string, document: ResumeDocument) =>
    resumeSchema.parse(await request(projectId, '', 'POST', { document })),
  update: async (projectId: string, id: string, revision: string, operations: ResumeOperation[]) =>
    resumeSchema.parse(await request(projectId, `/${id}`, 'PATCH', { revision, operations })),
  duplicate: async (projectId: string, id: string, title: string) =>
    resumeSchema.parse(await request(projectId, `/${id}/duplicate`, 'POST', { title })),
  history: async (projectId: string, id: string) =>
    z
      .array(revisionRecordSchema.omit({ document: true }))
      .parse(await request(projectId, `/${id}/history`)),
  revision: async (projectId: string, id: string, revision: string) =>
    revisionRecordSchema.parse(await request(projectId, `/${id}/history/${revision}`)),
  restore: async (projectId: string, id: string, revision: string, target: string) =>
    resumeSchema.parse(await request(projectId, `/${id}/restore`, 'POST', { revision, target })),
  remove: async (projectId: string, id: string, revision: string) => {
    await request(projectId, `/${id}`, 'DELETE', { revision })
  },
}
