/** Szinkron-interfész. Az alap megvalósítás szándékosan nem csinál semmit. */
export class SyncAdapter {
  async push(_changes) { return { accepted: [], conflicts: [] }; }
  async pull(_workspaceId, _cursor = null) { return { changes: [], cursor: null }; }
}

/** Import-interfész (Planning Center export, ChordPro, JSON, PDF). */
export class ImportAdapter {
  /** @param {File} file @returns {boolean} */
  canHandle(_file) { throw new Error('canHandle nincs megvalósítva'); }
  /** Csak elemez, nem ment. @returns {Promise<{songs:[], chartVersions:[], setLists:[], setListItems:[], blobs:[], warnings:[]}>} */
  async parse(_file) { throw new Error('parse nincs megvalósítva'); }
}
