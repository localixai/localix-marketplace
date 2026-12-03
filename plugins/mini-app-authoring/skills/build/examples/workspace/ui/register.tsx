import type { MiniAppUiHost } from '@localixai/mini-app-sdk/ui'
import { HttpFileTab } from './HttpFileTab'
import { RequestsBadge } from './RequestsBadge'
import { saveRequestsAction } from './saveAction'

const registeredHosts = new WeakSet<MiniAppUiHost>()

/**
 * This mini app has no screen of its own: it lives IN Localix's surfaces. So `registerUi` is not
 * `screenUi` but the host's registrations, composed by hand. Each one names a place the host lays
 * out; the host names no mini app. The agent sees none of them: it reaches the app through its
 * tools alone (backend/tools.ts).
 *
 * It runs once per host however often it is called (the host may call it again on a reload),
 * hence the WeakSet. Everything registered disappears when the mini app is disabled.
 */
export function registerUi(host: MiniAppUiHost): void {
  if (registeredHosts.has(host)) return
  registeredHosts.add(host)

  // A file family: the editor for `*.http`. The Store offers this app for such a file because
  // mini-app.json declares it in `fileAssociations`.
  host.fileEditors.register({
    id: 'example-workspace:http-editor',
    label: 'HTTP requests',
    match: (path) => path.toLowerCase().endsWith('.http'),
    Component: HttpFileTab,
  })

  // A badge after the project's breadcrumb, with the live count and a Run for each request.
  host.projectSurfaces.register({ surface: 'breadcrumb.trailing', Component: RequestsBadge })

  // A button on a code block the host shows. `actions` is optional on older hosts.
  host.actions?.register(saveRequestsAction)
}
