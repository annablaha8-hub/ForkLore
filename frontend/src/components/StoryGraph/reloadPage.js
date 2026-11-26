/**
 * Reloads the browser page. Kept in its own module so tests can replace it, because jsdom does
 * not allow `window.location.reload` to be stubbed. If there are unsaved chapter edits, the
 * browser asks for confirmation first (see the `beforeunload` guard in StoryGraphPage).
 */
export function reloadPage() {
  window.location.reload()
}