import { lazy, Suspense } from 'react'
import { FileText } from 'lucide-react'
import { useWorkItemProjectId } from '@localixai/mini-app-sdk/ui/work-item-project'
import { EmptyHint, LoadingHint } from '@localixai/kit/empty-hint'
import type { MiniAppUiHost, WorkItemLike } from '@localixai/mini-app-sdk/ui'
import { parseResumeUri } from '../shared/resource-uri'
import { idSchema } from '../shared/schema'

const Workspace = lazy(() =>
  import('./Workspace').then((module) => ({ default: module.Workspace })),
)
function ResumeBody({ item, visible }: { item: WorkItemLike; visible: boolean }) {
  const projectId = useWorkItemProjectId()
  if (!projectId) return <EmptyHint>Open Resumes in a project to use its workspace.</EmptyHint>
  const id = idSchema.safeParse(item.payload?.resumeId)
  const section = idSchema.safeParse(item.payload?.sectionId)
  return (
    <Suspense fallback={<LoadingHint>Opening resumes…</LoadingHint>}>
      <Workspace
        active={visible}
        projectId={projectId}
        initialId={id.success ? id.data : undefined}
        initialSectionId={section.success ? section.data : undefined}
      />
    </Suspense>
  )
}
const registered = new WeakSet<MiniAppUiHost>()
export function registerUi(host: MiniAppUiHost): void {
  if (registered.has(host)) return
  registered.add(host)
  host.workItems.register({
    kind: 'resume:workspace',
    Component: ResumeBody,
    Icon: FileText,
    restorable: true,
    scope: 'project',
    agentContext: {
      description:
        'Structured resume editor over saved files in this project. Read a resume with resume get; the editor’s unsaved draft is not visible to you.',
      tools: ['resume'],
      nextSteps: [
        'Create with one resume init carrying the whole content as document; to edit an existing resume, get its ids and revision, then update.',
        'Use duplicate for an independent role variant; update only intended fields and preserve intervening changes.',
        'Read source files with existing tools. Do not invent qualifications, and re-read the revision before you update a resume the user may be editing.',
      ],
    },
  })
  host.railViewlets.register({
    kind: 'resume:workspace',
    title: 'Resumes',
    label: 'Resumes — structured editor',
    defaultArea: 'overflow',
    keywords: ['resume', 'cv', 'career', 'experience'],
    Icon: FileText,
  })
  host.anchors.register({
    id: 'resume:anchor',
    namespaces: ['resume'],
    icons: { resume: FileText },
    resolve: (uri) => {
      const target = parseResumeUri(uri)
      return target
        ? {
            kind: 'work-item',
            workKind: 'resume:workspace',
            id: `resume:${target.id}${target.sectionId ? `:${target.sectionId}` : ''}`,
            title: 'Resume',
            payload: {
              resumeId: target.id,
              ...(target.sectionId ? { sectionId: target.sectionId } : {}),
            },
          }
        : null
    },
  })
}
