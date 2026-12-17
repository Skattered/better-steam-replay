export async function lookup(file) {
  const response = await fetch('assets/' + file + '.json.gz')
  if (!response.ok) throw Error('Catalog unavailable')
  // Some static hosts add Content-Encoding for compressed files.
  const blob = await response.blob()
  const compressed = new Uint8Array(await blob.slice(0, 1).arrayBuffer())[0] === 31
  const stream = compressed ? blob.stream().pipeThrough(new DecompressionStream('gzip')) : blob.stream()
  return new Response(stream).json()
}
