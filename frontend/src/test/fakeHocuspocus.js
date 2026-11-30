import { Awareness } from 'y-protocols/awareness'
import { XmlElement, XmlText } from 'yjs'

/** Text each fake document starts with, keyed by document name. Tests fill it in. */
export const seeds = {}

/** Names of documents opened by the fake provider. */
export const openedDocuments = []

export const providers = []

/** Stands in for HocuspocusProvider: already synced, with the "server's" text in the doc. */
export class HocuspocusProvider {
  constructor({ document, name, onStateless }) {
    openedDocuments.push(name)

    this.name = name
    this.synced = true
    this.awareness = new Awareness(document)
    this.onStateless = onStateless
    providers.push(this)
    if (seeds[name]) {
      const paragraph = new XmlElement('paragraph')
      paragraph.insert(0, [new XmlText(seeds[name])])
      document.getXmlFragment('default').insert(0, [paragraph])
    }
  }

  emitStateless(payload) { this.onStateless?.({ payload: JSON.stringify(payload) }) }
    // on/off/destroy unchanged

  on() {}

  off() {}

  destroy() {
    this.awareness.destroy()
  }
}