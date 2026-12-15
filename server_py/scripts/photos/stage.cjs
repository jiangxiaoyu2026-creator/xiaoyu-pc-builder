// Prepare a bounded, static bundle on the build runner, never on the public API.
// The only inputs are reviewed URLs in the committed manifest. Never accept user URLs.
const sharp = require('sharp')
const fs = require('node:fs/promises')
const path = require('node:path')
const crypto = require('node:crypto')
const rows = require('./catalog-images.json')
const out = path.join(__dirname, 'staged')
const limit = 12 * 1024 * 1024
const cache = new Map()

async function thumbnail(source) {
  const url = new URL(source)
  if (url.protocol !== 'https:' || url.username || url.password || url.port) throw Error('source')
  const res = await fetch(url, {
    redirect: 'error', signal: AbortSignal.timeout(13500),
    headers: {Accept:'image/webp,image/png,image/jpeg,image/avif', 'User-Agent':'Mozilla/5.0 (compatible; DIYXX-Catalog/1.0)'}
  })
  if (!res.ok || Number(res.headers.get('content-length')) > limit) {
    await res.body?.cancel()
    throw Error('HTTP ' + res.status)
  }
  const chunks = []
  let size = 0
  for await (const chunk of res.body) {
    size += chunk.length
    if (size > limit) throw Error('oversize')
    chunks.push(chunk)
  }
  const raw = Buffer.concat(chunks)
  const img = sharp(raw, {limitInputPixels: 32000000, failOn:'error'})
  const {width, height, format, pages} = await img.metadata()
  if (!['heif','webp','jpeg','png'].includes(format) || pages > 1 ||
      Math.max(width,height)<156 || Math.min(width,height)<72 ||
      Math.max(width,height)/Math.min(width,height)>4.8) throw Error('dimensions or format')
  const small = await img.clone().resize(96,96,{fit:'fill'}).flatten({background:'#fff'}).png().toBuffer()
  const sample = await sharp(small).stats()
  if (sample.channels.slice(0,3).every(c=>c.stdev<4)) throw Error('blank')
  // Re-encode to a single safe raster format, without any third-party metadata.
  const data = await img.rotate().resize(960,960,{fit:'inside',withoutEnlargement:true}).webp({quality:91}).toBuffer()
  if (data.length < 512) throw Error('empty')
  return {data, source, digest:crypto.createHash('sha256').update(data).digest('hex')}
}

async function get(row) {
  for (const src of row.urls) {
    if (!cache.has(src)) cache.set(src, thumbnail(src))
    try { return await cache.get(src) }
    catch (err) { console.log('Unavailable', row.id.slice(0,8), new URL(src).hostname, err.message) }
  }
}

async function catalogTile(data, label) {
  if (!label) return data
  // Same-series/installed examples must carry their own caption on every client.
  if (!/^[\u4e00-\u9fff A-Za-z0-9·-]{2,22}$/.test(label)) throw Error('invalid reference caption')
  const footer = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="880" height="80">
    <rect width="880" height="80" fill="#e9eff5"/>
    <text x="440" y="55" font-family="sans-serif" font-size="40" fill="#283e53" text-anchor="middle">${label}</text>
    </svg>`)
  const body = await sharp(data).resize(880,800,{fit:'contain',background:'#fff'}).flatten({background:'#fff'}).png().toBuffer()
  return sharp({create:{width:880,height:880,channels:3,background:'#fff'}}).composite([
    {input:body,left:0,top:0},{input:footer,left:0,top:800}
  ]).webp({quality:91}).toBuffer()
}

async function run() {
  await fs.mkdir(out,{recursive:true})
  if (new Set(rows.map(x=>x.id)).size!==rows.length) throw Error('duplicate product id')
  const pending = [...rows], matched = new Map(), assets = new Map()
  async function worker() {
    while (pending.length) {
      const row = pending.shift()
      if(!/^[0-9a-f-]{36}$/.test(row.id)) throw Error('product id')
      const img = await get(row)
      if (!img) continue
      if (!assets.has(img.digest)) assets.set(img.digest, new Set())
      assets.get(img.digest).add(img.source.replace('asus.com.cn/', 'asus.com/'))
      matched.set(row,img)
    }
  }
  await Promise.all(Array.from({length:5},worker))
  const done=[]
  for(const [row,img] of matched) {
    // Unrelated URLs resolving to identical bytes may be a hotlink warning page.
    if (assets.get(img.digest).size>1) {
      console.log('Review duplicate bytes', row.id.slice(0,8))
      continue
    }
    const tile = await catalogTile(img.data,row.reference)
    await fs.writeFile(path.join(out,row.id+'.webp'),tile)
    done.push(row.id)
  }
  console.log('Ready:',done.length,'of',rows.length)
  console.log('Skipped:',rows.filter(x=>!done.includes(x.id)).map(x=>x.id.slice(0,8)).join(' '))
}
run().catch(e=>{console.error(e);process.exitCode=1})
