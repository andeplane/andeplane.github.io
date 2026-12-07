/**
 * A reader for R's `.rda` / `.RData` files (the output of `save()`), enough for tables:
 * data frames and data.tables of numbers, integers, logicals, strings and factors.
 *
 * Several statistical offices and research groups publish their data as R packages, and
 * the tables inside are `.rda` files. This reads them as data, without R and without
 * running anything from the package: the file is decompressed (bzip2 or gzip) and R's
 * XDR serialisation is decoded into plain JavaScript values.
 *
 * Format: "R Internals", section 1.8 "Serialization Formats". Not supported, because
 * tables do not need them: xz compression, closures, environments, byte code, S4 objects.
 */
import { gunzipSync } from 'node:zlib';
import bz2 from 'bz2';

/** A column of a table. Missing values (NA) are null. */
export type RColumn = (number | string | boolean | null)[];

/** A data frame as columns by name; every column has `rows` entries. */
export interface RTable {
  readonly names: readonly string[];
  readonly columns: Readonly<Record<string, RColumn>>;
  readonly rows: number;
}

interface RValue {
  readonly type: number;
  /** Vector contents, or the items of a list, or a pairlist as tag → value. */
  readonly value: unknown;
  readonly attributes: ReadonlyMap<string, RValue>;
}

const NO_ATTRIBUTES: ReadonlyMap<string, RValue> = new Map();

// SEXP types of the serialisation format.
const SYMSXP = 1;
const LISTSXP = 2;
const LANGSXP = 6;
const CHARSXP = 9;
const LGLSXP = 10;
const INTSXP = 13;
const REALSXP = 14;
const STRSXP = 16;
const VECSXP = 19;
const EXTPTRSXP = 22;
const ALTREP_SXP = 238;
const EMPTYENV_SXP = 242;
const GLOBALENV_SXP = 253;
const NILVALUE_SXP = 254;
const REFSXP = 255;

const NA_INTEGER = -2147483648;

function decompress(bytes: Uint8Array): Uint8Array {
  if (bytes[0] === 0x42 && bytes[1] === 0x5a && bytes[2] === 0x68) return bz2.decompress(bytes);
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) return gunzipSync(bytes);
  if (bytes[0] === 0xfd && bytes[1] === 0x37) throw new Error('xz-compressed R data is not supported');
  return bytes;
}

class Reader {
  private readonly view: DataView;
  private readonly bytes: Uint8Array;
  private at = 0;
  /** Symbols and other shared objects, referred back to by index. */
  private readonly refs: RValue[] = [];
  private readonly text = new TextDecoder('utf-8');

  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  private int(): number {
    const value = this.view.getInt32(this.at);
    this.at += 4;
    return value;
  }

  private double(): number {
    const value = this.view.getFloat64(this.at);
    this.at += 8;
    return value;
  }

  private length(): number {
    const n = this.int();
    if (n === -1) throw new Error('long vectors are not supported');
    return n;
  }

  private string(length: number): string {
    const value = this.text.decode(this.bytes.subarray(this.at, this.at + length));
    this.at += length;
    return value;
  }

  /** The header of a `save()` file: magic, format, versions, and (version 3) the encoding. */
  header(): void {
    const magic = this.string(5);
    if (magic !== 'RDX2\n' && magic !== 'RDX3\n') throw new Error(`not an R data file (starts with ${JSON.stringify(magic)})`);
    const format = this.string(2);
    if (format !== 'X\n') throw new Error(`only XDR serialisation is supported, not ${JSON.stringify(format)}`);
    const version = this.int();
    this.int(); // the R version that wrote the file
    this.int(); // the oldest R version that can read it
    if (version === 3) this.string(this.length());
    else if (version !== 2) throw new Error(`serialisation version ${version} is not supported`);
  }

  private attributes(): ReadonlyMap<string, RValue> {
    const list = this.item();
    return list.type === LISTSXP ? (list.value as Map<string, RValue>) : NO_ATTRIBUTES;
  }

  item(): RValue {
    const flags = this.int();
    const type = flags & 0xff;
    const hasAttributes = (flags & 0x200) !== 0;
    const plain = (value: unknown): RValue => ({ type, value, attributes: hasAttributes ? this.attributes() : NO_ATTRIBUTES });

    switch (type) {
      case NILVALUE_SXP:
      case EMPTYENV_SXP:
      case GLOBALENV_SXP:
        return { type, value: null, attributes: NO_ATTRIBUTES };
      case REFSXP: {
        const index = flags >> 8 || this.int();
        const found = this.refs[index - 1];
        if (!found) throw new Error(`reference ${index} points at nothing`);
        return found;
      }
      case SYMSXP: {
        const name = this.item();
        const symbol: RValue = { type, value: name.value, attributes: NO_ATTRIBUTES };
        this.refs.push(symbol);
        return symbol;
      }
      case LISTSXP:
      case LANGSXP: {
        // A pairlist: (attributes) (tag) value, then the rest of the list. Read as a
        // loop, not by recursion, and kept as tag → value.
        const entries = new Map<string, RValue>();
        let attributes: ReadonlyMap<string, RValue> = NO_ATTRIBUTES;
        let nodeFlags = flags;
        let unnamed = 0;
        for (;;) {
          if ((nodeFlags & 0x200) !== 0) attributes = this.attributes();
          const tag = (nodeFlags & 0x400) !== 0 ? String(this.item().value) : `#${unnamed++}`;
          entries.set(tag, this.item());
          nodeFlags = this.int();
          const nodeType = nodeFlags & 0xff;
          if (nodeType === NILVALUE_SXP) break;
          if (nodeType !== LISTSXP && nodeType !== LANGSXP) throw new Error(`a pairlist continues with type ${nodeType}`);
        }
        return { type: LISTSXP, value: entries, attributes };
      }
      case CHARSXP: {
        const length = this.int();
        return { type, value: length === -1 ? null : this.string(length), attributes: NO_ATTRIBUTES };
      }
      case LGLSXP:
      case INTSXP: {
        const n = this.length();
        const out: (number | boolean | null)[] = new Array(n);
        for (let i = 0; i < n; i++) {
          const value = this.int();
          out[i] = value === NA_INTEGER ? null : type === LGLSXP ? value !== 0 : value;
        }
        return plain(out);
      }
      case REALSXP: {
        const n = this.length();
        const out: (number | null)[] = new Array(n);
        for (let i = 0; i < n; i++) {
          const value = this.double();
          // NA_real_ is a NaN with a payload; NaN itself is not a number either.
          out[i] = Number.isNaN(value) ? null : value;
        }
        return plain(out);
      }
      case STRSXP: {
        const n = this.length();
        const out: (string | null)[] = new Array(n);
        for (let i = 0; i < n; i++) out[i] = this.item().value as string | null;
        return plain(out);
      }
      case VECSXP: {
        const n = this.length();
        const out: RValue[] = new Array(n);
        for (let i = 0; i < n; i++) out[i] = this.item();
        return plain(out);
      }
      case EXTPTRSXP: {
        // data.table keeps a pointer to itself; it carries no data.
        const pointer: RValue = { type, value: null, attributes: NO_ATTRIBUTES };
        this.refs.push(pointer);
        this.item();
        this.item();
        if (hasAttributes) this.attributes();
        return pointer;
      }
      case ALTREP_SXP: {
        // A vector stored compactly: its class, the state to rebuild it from, attributes.
        const info = this.item();
        const state = this.item();
        const attributes = this.attributes();
        const className = String([...(info.value as Map<string, RValue>).values()][0]?.value ?? '');
        return expandCompact(className, state, attributes);
      }
      default:
        throw new Error(`R object type ${type} is not supported by this reader`);
    }
  }
}

/** Turn R's compact vector representations back into ordinary vectors. */
function expandCompact(className: string, state: RValue, attributes: ReadonlyMap<string, RValue>): RValue {
  switch (className) {
    case 'compact_intseq':
    case 'compact_realseq': {
      const [n, start, step] = state.value as number[];
      const out = Array.from({ length: n! }, (_, i) => start! + i * step!);
      return { type: className === 'compact_intseq' ? INTSXP : REALSXP, value: out, attributes };
    }
    case 'wrap_real':
    case 'wrap_integer':
    case 'wrap_logical':
    case 'wrap_string': {
      const inner = (state.value as RValue[])[0]!;
      return { type: inner.type, value: inner.value, attributes: attributes.size > 0 ? attributes : inner.attributes };
    }
    case 'deferred_string': {
      // Numbers that were converted to strings lazily: (the numbers, a flag).
      const numbers = [...(state.value as Map<string, RValue>).values()][0]!;
      return { type: STRSXP, value: (numbers.value as (number | null)[]).map((n) => (n === null ? null : String(n))), attributes };
    }
    default:
      throw new Error(`compact R vector class "${className}" is not supported by this reader`);
  }
}

function classOf(value: RValue): readonly string[] {
  return (value.attributes.get('class')?.value as string[] | undefined) ?? [];
}

function asTable(value: RValue, name: string): RTable {
  if (value.type !== VECSXP || !classOf(value).includes('data.frame')) {
    throw new Error(`"${name}" is not a data frame`);
  }
  const names = (value.attributes.get('names')?.value as string[] | undefined) ?? [];
  const items = value.value as RValue[];
  const columns: Record<string, RColumn> = {};
  let rows = 0;
  items.forEach((item, i) => {
    const columnName = names[i] ?? `V${i + 1}`;
    let column = item.value as RColumn;
    if (!Array.isArray(column)) throw new Error(`column "${columnName}" of "${name}" is not a vector`);
    // A factor stores integer codes plus its levels: give back the labels.
    const levels = item.attributes.get('levels')?.value as string[] | undefined;
    if (levels && classOf(item).includes('factor')) {
      column = column.map((code) => (typeof code === 'number' ? (levels[code - 1] ?? null) : null));
    }
    columns[columnName] = column;
    rows = Math.max(rows, column.length);
  });
  for (const [columnName, column] of Object.entries(columns)) {
    if (column.length !== rows) throw new Error(`column "${columnName}" of "${name}" has ${column.length} of ${rows} rows`);
  }
  return { names, columns, rows };
}

/** The tables saved in an `.rda` file, by the name each was saved under. */
export function readRData(bytes: Uint8Array): Map<string, RTable> {
  const reader = new Reader(decompress(bytes));
  reader.header();
  const top = reader.item();
  if (top.type !== LISTSXP) throw new Error('the file does not hold a list of saved objects');
  const out = new Map<string, RTable>();
  for (const [name, value] of top.value as Map<string, RValue>) {
    if (classOf(value).includes('data.frame')) out.set(name, asTable(value, name));
  }
  return out;
}

/** The one table of an `.rda` file that holds a single object, or the one called `name`. */
export function readRTable(bytes: Uint8Array, name?: string): RTable {
  const tables = readRData(bytes);
  if (name) {
    const table = tables.get(name);
    if (!table) throw new Error(`no table "${name}" in the file (it has: ${[...tables.keys()].join(', ') || 'none'})`);
    return table;
  }
  if (tables.size !== 1) throw new Error(`the file has ${tables.size} tables (${[...tables.keys()].join(', ')}); name one`);
  return [...tables.values()][0]!;
}

/** A numeric column, checked: every entry is a number or missing. */
export function numbers(table: RTable, column: string): (number | null)[] {
  const values = table.columns[column];
  if (!values) throw new Error(`no column "${column}" (the table has: ${table.names.join(', ')})`);
  return values.map((value, row) => {
    if (value === null || typeof value === 'number') return value;
    throw new Error(`column "${column}", row ${row + 1}: ${JSON.stringify(value)} is not a number`);
  });
}
