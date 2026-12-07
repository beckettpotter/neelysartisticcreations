declare module 'heic-convert' {
  interface Options {
    buffer: Buffer | ArrayBuffer | Uint8Array
    format: 'JPEG' | 'PNG'
    quality?: number
  }
  function convert(options: Options): Promise<ArrayBuffer | Buffer>
  export default convert
}
