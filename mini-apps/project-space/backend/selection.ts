/**
 * What the person has selected on each project's open board, as the tab tells it (`POST
 * /selection`), so `space_read` with `selected` answers "these three" without ids typed out. It is
 * kept in memory only: a selection belongs to the screen, never to the board file.
 */
const selections = new Map<string, readonly string[]>()

export const selectionHub = {
  /** The tab's current selection for a project; an empty one forgets it. */
  set(projectId: string, ids: readonly string[]): void {
    if (!projectId) return
    if (ids.length) selections.set(projectId, [...ids])
    else selections.delete(projectId)
  },
  get(projectId: string | undefined): readonly string[] {
    return (projectId && selections.get(projectId)) || []
  },
}
