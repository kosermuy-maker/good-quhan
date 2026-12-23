// The study embeds this one local experience in a dialog.
export function framePolicy(path) {
  return path === '/experiences/bottle-tide/index.html' ? 'SAMEORIGIN' : 'DENY'
}
