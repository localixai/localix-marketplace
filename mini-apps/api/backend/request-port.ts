import type { CollectionRequest, CollectionStore } from './collection/store'

/**
 * The two reads the search provider needs over saved requests. Nothing here can mutate or send.
 *
 * `userId` stays in the signature even though the collection is keyed by PROJECT, not by user: the
 * search contract passes it on every call, and a port that quietly dropped it would be one refactor
 * away from reading someone else's tree. The caller hands over a store scoped to the right project.
 */
export interface ResourceRequestPort {
  list(userId: string, scope?: { projectId?: string | null }): Promise<CollectionRequest[]>
  get(
    userId: string,
    name: string,
    scope?: { projectId?: string | null },
  ): Promise<CollectionRequest | null>
}

/** Project-aware port used by the process-global backend providers. */
export function scopedRequestPort(
  resolve: (userId: string, projectId?: string) => Promise<CollectionStore | null>,
): ResourceRequestPort {
  return {
    async list(userId, scope) {
      return (await resolve(userId, scope?.projectId ?? undefined))?.list() ?? []
    },
    async get(userId, name, scope) {
      return (await resolve(userId, scope?.projectId ?? undefined))?.get(name) ?? null
    },
  }
}
