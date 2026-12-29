// @ts-check
/** Tracks the revision, lines and problems of open documents. Keeps numbers only, not the text. */

/**
 * @typedef {{ error: number, warning: number, info: number, hint: number }} Problems
 * @typedef {{ revision: number, lines: number, problems: Problems | null }} TrackedDocument
 */

/** @param {string} text */
function countBreaks(text) {
  let count = 0;
  for (let at = text.indexOf("\n"); at >= 0; at = text.indexOf("\n", at + 1)) count++;
  return count;
}

export class DocumentTracker {
  constructor() {
    /** @type {Map<number, TrackedDocument>} */
    this.documents = new Map();
  }

  /** @param {any} params winc/documentOpened */
  open({ document, revision, text }) {
    this.documents.set(document, { revision, lines: countBreaks(text) + 1, problems: null });
  }

  /** @param {any} params winc/documentChanged */
  change({ document, revision, text, changes }) {
    const tracked = this.documents.get(document);
    if (!tracked) return;
    tracked.revision = revision;
    if (typeof text === "string") tracked.lines = countBreaks(text) + 1;
    for (const { start, end, text: inserted } of changes ?? []) {
      tracked.lines += countBreaks(inserted) - (end.line - start.line);
    }
  }

  /** @param {any} params winc/documentClosed */
  close({ document }) {
    this.documents.delete(document);
  }

  /** @param {number | null} document */
  get(document) {
    return document === null ? undefined : this.documents.get(document);
  }

  /**
   * Total problems of all open documents, or null when no language server has reported any.
   * @returns {Problems | null}
   */
  problems() {
    /** @type {Problems | null} */
    let total = null;
    for (const { problems } of this.documents.values()) {
      if (!problems) continue;
      total ??= { error: 0, warning: 0, info: 0, hint: 0 };
      total.error += problems.error;
      total.warning += problems.warning;
      total.info += problems.info;
      total.hint += problems.hint;
    }
    return total;
  }
}

/**
 * Counts the problems in a response to the LSP request textDocument/diagnostic.
 * @param {any} report
 * @returns {Problems | null}
 */
export function countProblems(report) {
  if (!Array.isArray(report?.items)) return null;
  const counts = { error: 0, warning: 0, info: 0, hint: 0 };
  for (const { severity } of report.items) {
    if (severity === 2) counts.warning++;
    else if (severity === 3) counts.info++;
    else if (severity === 4) counts.hint++;
    else counts.error++;
  }
  return counts;
}
