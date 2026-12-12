/**
 * Rebuilds a statement table from the positioned text items of a PDF. Pure: no pdf.js here, so tests feed
 * hand-made items. Coordinates are PDF points with y measured from the top of the page (bigger y = lower).
 */

export type PdfTextItem = { str: string; x: number; y: number; width: number; page: number };

export type TableColumn = {
  key: string;
  /** Text of the header item that starts this column, compared without case. Unmatched items on the header line join the column to their left. */
  header: string;
};

export type TableLayout = {
  columns: TableColumn[];
  /** The column whose text starts a new row, usually the date. */
  anchor: string;
  anchorPattern: RegExp;
  /** A line whose text matches ends the table until the header appears again. */
  stopPatterns?: RegExp[];
  /** Lines to drop inside the table, such as page footers. */
  ignorePatterns?: RegExp[];
  /** Items whose y differ by at most this are one line. */
  lineTolerance?: number;
  /**
   * Where a row's other lines sit relative to its anchor line. "below": every line continues the row above it,
   * across a page break too (a reference or description that wraps under the date). "around": a description
   * printed above and below its date; the lines between two anchors on one page are split at the widest vertical
   * gap, because the space between rows is larger than the space between the lines of one row. Default "around".
   */
  wrap?: "around" | "below";
};

export type TableLine = { page: number; y: number; items: PdfTextItem[]; text: string };

export type TableRow = {
  page: number;
  y: number;
  /** Per column key, the text of each line of the row in top-to-bottom order. */
  cells: Record<string, string[]>;
};

export type TableResult = { headerFound: boolean; rows: TableRow[] };

type Extent = { key: string; left: number; right: number };

function cleanText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export function groupLines(items: PdfTextItem[], tolerance = 2.5): TableLine[] {
  const sorted = items
    .filter((item) => item.str.trim() !== "")
    .slice()
    .sort((a, b) => a.page - b.page || a.y - b.y || a.x - b.x);
  const lines: TableLine[] = [];
  for (const item of sorted) {
    const last = lines[lines.length - 1];
    if (last && last.page === item.page && Math.abs(item.y - last.y) <= tolerance) {
      last.items.push(item);
    } else {
      lines.push({ page: item.page, y: item.y, items: [item], text: "" });
    }
  }
  for (const line of lines) {
    line.items.sort((a, b) => a.x - b.x);
    line.text = cleanText(line.items.map((item) => item.str).join(" "));
  }
  return lines;
}

function headerExtents(line: TableLine, columns: TableColumn[]): Extent[] | null {
  const extents: Extent[] = [];
  let current: Extent | null = null;
  let next = 0;
  for (const item of line.items) {
    const text = cleanText(item.str).toLowerCase();
    const column = columns[next];
    if (column && text === column.header.toLowerCase()) {
      current = { key: column.key, left: item.x, right: item.x + item.width };
      extents.push(current);
      next += 1;
    } else if (current) {
      current.right = Math.max(current.right, item.x + item.width);
    }
  }
  return next === columns.length ? extents : null;
}

export function isHeaderLine(line: TableLine, columns: TableColumn[]): boolean {
  return headerExtents(line, columns) !== null;
}

/** The column whose header overlaps the item most; with no overlap, the nearest one. Works for left- and right-aligned columns. */
function columnFor(item: PdfTextItem, extents: Extent[]): string {
  const left = item.x;
  const right = item.x + item.width;
  let best = extents[0];
  let bestOverlap = -Infinity;
  let bestDistance = Infinity;
  for (const extent of extents) {
    const overlap = Math.min(right, extent.right) - Math.max(left, extent.left);
    if (overlap > 0) {
      if (overlap > bestOverlap) {
        best = extent;
        bestOverlap = overlap;
      }
    } else if (bestOverlap <= 0) {
      const distance = -overlap;
      if (distance < bestDistance) {
        best = extent;
        bestDistance = distance;
        bestOverlap = 0;
      }
    }
  }
  return best.key;
}

/** Average width of one character over some items, for gap thresholds that scale with the font. */
function charWidth(items: PdfTextItem[]): number {
  const chars = items.reduce((sum, item) => sum + item.str.length, 0);
  const width = items.reduce((sum, item) => sum + item.width, 0);
  return chars > 0 && width > 0 ? width / chars : 4;
}

/**
 * pdf.js can emit one printed value as several items ("02" + "MAR", "2026-04-02" + "09:15 AM"). Items next to
 * each other on the line (gap under about two spaces, that is 1.5 average characters) are joined, and the longest
 * such run whose text matches the anchor pattern becomes one anchor item. A gap under a quarter character joins
 * without a space, for a value cut mid-word. A single item that matches on its own still works as before.
 */
function mergeAnchorItems(items: PdfTextItem[], pattern: RegExp): { item: PdfTextItem; anchor: boolean }[] {
  const result: { item: PdfTextItem; anchor: boolean }[] = [];
  let index = 0;
  while (index < items.length) {
    let end = index;
    while (end + 1 < items.length) {
      const left = items[end];
      const right = items[end + 1];
      const gap = right.x - (left.x + left.width);
      if (gap > 1.5 * charWidth([left, right])) break;
      end += 1;
    }
    let matched: { item: PdfTextItem; anchor: boolean } | null = null;
    for (let last = end; last >= index && !matched; last -= 1) {
      let text = items[index].str;
      for (let k = index + 1; k <= last; k += 1) {
        const left = items[k - 1];
        const gap = items[k].x - (left.x + left.width);
        text += gap < 0.25 * charWidth([left, items[k]]) ? items[k].str : ` ${items[k].str}`;
      }
      if (pattern.test(cleanText(text))) {
        const first = items[index];
        const lastItem = items[last];
        matched = { item: { ...first, str: cleanText(text), width: lastItem.x + lastItem.width - first.x }, anchor: true };
        index = last + 1;
      }
    }
    if (matched) {
      result.push(matched);
    } else {
      result.push({ item: items[index], anchor: false });
      index += 1;
    }
  }
  return result;
}

/**
 * Only an anchor (an item, or adjacent items joined, matching the anchor pattern) can land in the anchor column.
 * A header centred over a wide column (a description) can sit far from that column's left edge, nearer the date
 * header than its own.
 */
function splitLine(line: TableLine, extents: Extent[], layout: TableLayout): Record<string, string> {
  const parts: Record<string, string[]> = {};
  const others = extents.filter((extent) => extent.key !== layout.anchor);
  for (const { item, anchor } of mergeAnchorItems(line.items, layout.anchorPattern)) {
    const key = anchor || others.length === 0 ? columnFor(item, extents) : columnFor(item, others);
    (parts[key] ??= []).push(item.str);
  }
  const result: Record<string, string> = {};
  for (const [key, texts] of Object.entries(parts)) result[key] = cleanText(texts.join(" "));
  return result;
}

type BodyLine = { page: number; y: number; cells: Record<string, string> };

/**
 * Finds the header (repeated on each page or not), keeps the lines below it until a stop line, starts a row at
 * each anchor match, and joins the other lines to a row by the layout's `wrap` rule: a description printed above
 * or below its date, or one that wraps onto the next line or the next page.
 */
export function rebuildTable(items: PdfTextItem[], layout: TableLayout): TableResult {
  const lines = groupLines(items, layout.lineTolerance ?? 2.5);
  let headerFound = false;
  let extents: Extent[] | null = null;
  let active = false;
  let page = -1;
  const body: BodyLine[] = [];
  const pagesWithHeader = new Set(lines.filter((line) => headerExtents(line, layout.columns)).map((line) => line.page));
  let beforeHeader = false;

  for (const line of lines) {
    if (line.page !== page) {
      page = line.page;
      // A table that was running carries on over the page break even if the header is not repeated.
      // When the header is repeated, the page heading above it is not part of the table.
      if (!active) extents = null;
      beforeHeader = pagesWithHeader.has(page);
    }
    const header = headerExtents(line, layout.columns);
    if (beforeHeader && !header) continue;
    if (header) beforeHeader = false;
    if (header) {
      extents = header;
      active = true;
      headerFound = true;
      continue;
    }
    if (!active || !extents) continue;
    if (layout.stopPatterns?.some((pattern) => pattern.test(line.text))) {
      active = false;
      extents = null;
      continue;
    }
    if (layout.ignorePatterns?.some((pattern) => pattern.test(line.text))) continue;
    body.push({ page: line.page, y: line.y, cells: splitLine(line, extents, layout) });
  }

  type Row = TableRow & { parts: BodyLine[] };
  const rows: Row[] = [];
  // between[i]: the body lines after anchor i - 1 and before anchor i (between[0]: before the first anchor).
  const between: BodyLine[][] = [[]];
  for (const line of body) {
    const anchorText = line.cells[layout.anchor];
    if (anchorText && layout.anchorPattern.test(anchorText)) {
      rows.push({ page: line.page, y: line.y, cells: {}, parts: [line] });
      between.push([]);
    } else {
      between[between.length - 1].push(line);
    }
  }

  const below = layout.wrap === "below";
  between.forEach((lines, slot) => {
    const above = rows[slot - 1] ?? null;
    const next = rows[slot] ?? null;
    if (below || !next) {
      // "below": a line continues the row above it, and lines before the first anchor belong to no row.
      // After the last anchor, lines continue it.
      for (const line of lines) {
        if (above) above.parts.push(line);
        else if (!below && next && next.page === line.page) next.parts.push(line);
      }
      return;
    }
    if (!above) {
      for (const line of lines) if (line.page === next.page) next.parts.push(line);
      return;
    }
    // Lines on the anchor-below's page and before it go to that row, split from the row above at the widest
    // gap when both rows share the page; ties go to the row below (a description printed above its date).
    const samePage = lines.filter((line) => line.page === next.page);
    for (const line of lines) if (line.page !== next.page) above.parts.push(line);
    if (above.page !== next.page) {
      for (const line of samePage) next.parts.push(line);
      return;
    }
    const ys = [above.y, ...samePage.map((line) => line.y), next.y];
    let cut = 0;
    let widest = -Infinity;
    for (let index = 0; index < ys.length - 1; index += 1) {
      const gap = ys[index + 1] - ys[index];
      if (gap > widest) {
        widest = gap;
        cut = index;
      }
    }
    samePage.forEach((line, index) => (index < cut ? above : next).parts.push(line));
  });

  return {
    headerFound,
    rows: rows.map(({ parts, page: rowPage, y }) => {
      const cells: Record<string, string[]> = {};
      const ordered = parts.slice().sort((a, b) => a.page - b.page || a.y - b.y);
      for (const part of ordered) {
        for (const [key, text] of Object.entries(part.cells)) {
          if (text) (cells[key] ??= []).push(text);
        }
      }
      return { page: rowPage, y, cells };
    }),
  };
}

/** Every line of the document, for finding a statement period or a title outside the table. */
export function documentLines(items: PdfTextItem[]): string[] {
  return groupLines(items).map((line) => line.text);
}
