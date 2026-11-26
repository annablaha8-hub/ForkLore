// Dark enough for white label text on top of them
const COLORS = [
  '#c62828', '#ad1457', '#6a1b9a', '#4527a0', '#283593', '#1565c0',
  '#00695c', '#2e7d32', '#ef6c00', '#4e342e',
]

/** A stable cursor color for a user name, so everyone sees the same color for the same person. */
export function collaboratorColor(name = '') {
  let hash = 0
  for (const character of name) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0
  }
  return COLORS[hash % COLORS.length]
}