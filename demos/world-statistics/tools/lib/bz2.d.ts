/** `bz2` ships no types: a pure-JavaScript bzip2 decompressor. */
declare module 'bz2' {
  const bz2: { decompress(bytes: Uint8Array, test?: boolean): Uint8Array };
  export default bz2;
}
