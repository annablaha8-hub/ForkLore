import { XmlElement, XmlText } from 'yjs'

/** Text each fake document starts with, keyed by document name. Tests fill it in. */
export const seeds = {}

/** Stands in for HocuspocusProvider: already synced, with the "server's" text in the doc. */
export class HocuspocusProvider {
  constructor({ document, name }) {
    this.synced = true
    if (seeds[name]) {
      const paragraph = new XmlElement('paragraph')
      paragraph.insert(0, [new XmlText(seeds[name])])
      document.getXmlFragment('default').insert(0, [paragraph])
    }
  }

  on() {}

  off() {}

  destroy() {}
}