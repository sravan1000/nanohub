/**
 * GLOBAL-039 — trigger a download through a DOM-attached anchor. Firefox
 * silently ignores clicks on anchors that were never attached to the
 * document (ENG-002 — the notebook export attaches for this reason), so
 * every presentation-level download goes attach → click → remove.
 * URL creation/revocation stays with the caller: text downloads revoke
 * on a delay; useVideos owns its cached render URLs and revokes them on
 * replace/unmount.
 */
export function triggerAnchorDownload(url: string, filename: string): void {
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
}
