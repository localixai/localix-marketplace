import { lazy, Suspense } from 'react'
import { BookOpen, Library, TextQuote } from 'lucide-react'
import {
  type FileEditorProps,
  type MiniAppUiHost,
  type WorkItemLike,
} from '@localixai/mini-app-sdk/ui'
import { LoadingHint } from '@localixai/kit/empty-hint'
import { useWorkItemProjectId } from '@localixai/mini-app-sdk/ui/work-item-project'
import { isReaderReadable } from '../shared/formats'
import { parseReaderUri } from '../shared/resource-uri'
import { useReaderStatusItem } from './statusItem'

const ReaderWorkspaceLazy = lazy(() =>
  import('./ReaderWorkspace').then((module) => ({ default: module.ReaderWorkspace })),
)

// Both tab bodies read the project they belong to from the host (`useWorkItemProjectId`), never
// the opaque `item.scope` and never the project in front: the open book is remembered per project,
// so a guessed project restored another one's book. Both are project kinds — a body without a
// project has nothing to show.
function ReaderLibraryBody({ visible }: { visible: boolean }) {
  const projectId = useWorkItemProjectId()
  if (!projectId) return null
  return (
    <Suspense fallback={<LoadingHint>Opening Reader…</LoadingHint>}>
      <ReaderWorkspaceLazy key={projectId} projectId={projectId} visible={visible} />
    </Suspense>
  )
}

function ReaderBookBody({ item, visible }: { item: WorkItemLike; visible: boolean }) {
  const projectId = useWorkItemProjectId()
  if (!projectId) return null
  return (
    <Suspense fallback={<LoadingHint>Opening book…</LoadingHint>}>
      <ReaderWorkspaceLazy
        projectId={projectId}
        visible={visible}
        initialPath={typeof item.payload?.path === 'string' ? item.payload.path : undefined}
        initialMediaId={
          typeof item.payload?.mediaId === 'string' ? item.payload.mediaId : undefined
        }
        initialName={typeof item.payload?.name === 'string' ? item.payload.name : undefined}
        initialChapter={
          typeof item.payload?.chapter === 'number' ? item.payload.chapter : undefined
        }
      />
    </Suspense>
  )
}

function ReaderFileBody({ path, mediaId, name, projectId }: FileEditorProps) {
  return (
    <Suspense fallback={<LoadingHint>Opening book…</LoadingHint>}>
      <ReaderWorkspaceLazy
        projectId={projectId}
        initialPath={path || undefined}
        initialMediaId={mediaId}
        initialName={name}
      />
    </Suspense>
  )
}

function readerBookTabId(path: string): string {
  return `reader:book:${encodeURIComponent(path)}`
}

let registered = false

export function registerUi(host: MiniAppUiHost): void {
  if (registered) return
  registered = true

  host.workItems.register({
    kind: 'reader:workspace',
    Component: ReaderLibraryBody,
    Icon: Library,
    restorable: true,
    scope: 'project',
    agentContext: {
      description: 'Reader library for the project this tab belongs to.',
      tools: ['reader_research'],
      nextSteps: [
        'List the library with reader_research action=library.',
        'Use reader_research for a question that needs evidence across sources.',
      ],
    },
  })
  host.workItems.register({
    kind: 'reader:book',
    Component: ReaderBookBody,
    Icon: BookOpen,
    restorable: true,
    scope: 'project',
    siblingGroupKey: () => 'reader:books',
    agentContext: {
      description: 'Open book or document in Reader.',
      tools: ['reader_research'],
      nextSteps: [
        'Find the book with reader_research action=library, then outline it.',
        'Use reader_research when the user asks for sourced analysis.',
      ],
    },
  })
  // The open book in the titlebar — the source the next `reader_research` answer comes from.
  host.statusItems.register({
    id: 'reader:open-book',
    placement: 'titlebar',
    useItem: useReaderStatusItem,
  })
  host.railViewlets.register({
    kind: 'reader:workspace',
    title: 'Reader',
    label: 'Reader — focused local reading the agent can research',
    defaultArea: 'bar',
    keywords: ['reader', 'book', 'epub', 'library', 'reading', 'notes', 'research'],
    Icon: Library,
  })
  host.anchors.register({
    id: 'reader:resources',
    namespaces: ['reader'],
    icons: { book: BookOpen, chapter: TextQuote },
    resolve: (uri) => {
      const parsed = parseReaderUri(uri)
      if (!parsed) return null
      if (parsed.kind === 'root') {
        return {
          kind: 'work-item',
          workKind: 'reader:workspace',
          id: 'reader:workspace',
          title: 'Reader',
        }
      }
      const sourceKey = 'path' in parsed.source ? parsed.source.path : parsed.source.mediaId
      const sourceTitle =
        'path' in parsed.source
          ? (parsed.source.path.split('/').at(-1) ?? 'Book')
          : (parsed.source.name ?? 'Uploaded book')
      return {
        kind: 'work-item',
        workKind: 'reader:book',
        id: readerBookTabId(sourceKey),
        title: sourceTitle,
        payload: {
          ...parsed.source,
          ...(parsed.kind === 'chapter' ? { chapter: parsed.chapter } : {}),
        },
      }
    },
  })
  host.resourceRefIcons.register({ book: BookOpen, chapter: TextQuote })
  host.fileFormats.register({
    epub: { contentType: 'application/epub+zip', openExternally: true },
    mobi: { contentType: 'application/x-mobipocket-ebook', openExternally: true },
    azw3: { contentType: 'application/x-mobipocket-ebook', openExternally: true },
    fb2: { contentType: 'application/x-fictionbook+xml', openExternally: true },
    cbz: { contentType: 'application/vnd.comicbook+zip', openExternally: true },
  })
  host.fileEditors.register({
    id: 'reader:book',
    label: 'Reader',
    // Same table the backend parses with (`shared/formats`) — the editor must never
    // claim a file the reader cannot open.
    match: (path) => isReaderReadable(path),
    Component: ReaderFileBody,
    acceptsMedia: true,
  })
}
