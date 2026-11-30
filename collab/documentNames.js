// Parses a document name to identify whether it is a node or live document
// and extracts the corresponding story ID and node ID (if applicable).
export function parseDocumentName(name) {
  let match = /^story-(\d+)-node-(\d+)$/.exec(name)
  if (match) return { kind: 'node', storyId: match[1], nodeId: match[2] }

  match = /^story-(\d+)-live$/.exec(name)
  return match && { kind: 'live', storyId: match[1] }
}