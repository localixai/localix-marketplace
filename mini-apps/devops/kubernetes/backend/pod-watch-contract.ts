/**
 * The live pod watch on the realtime socket: a subscribe acquires a per-(context, namespace)
 * informer whose frames arrive under {@link POD_WATCH_FRAME_TAG}.
 *
 * The tag was `w`, which Studio reserves for its own workspace frames (with `r`, `n`, `c`, `x`
 * and the store feed's `d`): the host refuses a contribution that claims one. `h` is this mini
 * app's own, distinct from its other streams (`k`, `l`, `o`, `f`).
 *
 * A leaf with no runtime imports, so the browser bundle can take the constants.
 */
export const POD_WATCH_FRAME_TAG = 'h'
export const POD_WATCH_SUBSCRIBE = 'devops:k8s.watch.subscribe'
export const POD_WATCH_UNSUBSCRIBE = 'devops:k8s.watch.unsubscribe'
