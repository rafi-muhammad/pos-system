/**
 * Downloads licensed menu photos from Openverse for the demo catalog and
 * writes them to server/assets/product-photos/<productId>.jpg together with
 * attribution data. Run from the server folder:
 *
 *   node scripts/fetch-product-photos.mjs
 *   node scripts/fetch-product-photos.mjs --force --only=p01,p02
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const here = path.dirname(fileURLToPath(import.meta.url))
const assetsDir = path.resolve(here, '../assets/product-photos')

const catalog = [
  ['p01', 'Kopi Susu Gula Aren', 'kopi susu', 0, 'Kopi Susu Sakarek'],
  ['p02', 'Americano', 'americano', 0],
  ['p03', 'Cappuccino', 'cappuccino', 1],
  ['p04', 'Caffè Latte', 'caffe latte', 0],
  ['p05', 'Espresso', 'espresso shot', 0],
  ['p06', 'Kopi Tubruk', 'kopi tubruk', 1],
  ['p07', 'Matcha Latte', 'matcha latte', 0],
  ['p08', 'Chocolate Ice', 'iced chocolate', 2],
  ['p09', 'Red Velvet Latte', 'beetroot latte', 0],
  ['p10', 'Nasi Goreng Spesial', 'nasi goreng', 0],
  ['p11', 'Ayam Bakar Madu', 'ayam bakar', 0],
  ['p12', 'Ayam Geprek Sambal Ijo', 'ayam geprek', 1],
  ['p13', 'Nasi Ayam Sambal Matah', 'ayam sambal', 0],
  ['p14', 'Beef Steak Lokal', 'beef steak', 3, 'beef steak'],
  ['p15', 'Rendang Daging', 'rendang', 2],
  ['p16', 'Mie Goreng Jawa', 'mie goreng', 0],
  ['p17', 'Bakso Urat Spesial', 'bakso urat', 1],
  ['p18', 'Mie Ayam Pangsit', 'mie ayam pangsit', 1],
  ['p19', 'Kentang Goreng', 'french fries', 0],
  ['p20', 'Pisang Goreng Keju', 'pisang goreng', 0],
  ['p21', 'Tahu Crispy', 'tahu crispy', 2, 'tahu goreng crispy'],
  ['p22', 'Roti Bakar Cokelat', 'roti bakar cokelat', 0],
  ['p23', 'Onion Ring', 'onion rings', 0],
  ['p24', 'Es Krim Vanila', 'vanilla ice cream', 0],
  ['p25', 'Brownies Fudge', 'brownies', 3],
  ['p26', 'Pancake Madu', 'stack of pancakes', 0],
  ['p27', 'Es Teh Manis', 'es teh', 4, 'es teh'],
  ['p28', 'Lemon Tea', 'lemon tea', 0],
  ['p29', 'Jus Alpukat', 'avocado juice', 0],
  ['p30', 'Es Jeruk', 'es jeruk', 2],
  ['p31', 'Paket Nasi + Es Teh', 'nasi ayam', 2],
  ['p32', 'Paket Kopi + Croissant', 'coffee croissant', 0],
  ['p33', 'Paket Hemat Keluarga', 'nasi campur', 3],
]

/**
 * A few chosen photos are pinned to exact Wikimedia Commons files so re-running
 * the script reproduces the catalog. Openverse indexes the same files but its
 * search API occasionally returns 5xx for these queries.
 */
const commonsOverrides = {
  p01: 'File:Coffee in Florence (5771160779).jpg',
  p18: 'File:Mi ayam jamur.JPG',
  p22: 'File:Roti Bakar Rasa Durian dan Coklat.jpg',
  p33: 'File:Nasi campur, Ubud, Indonesia.jpg',
}

const args = process.argv.slice(2)
const force = args.includes('--force')
const onlyArg = args.find((arg) => arg.startsWith('--only='))
const only = onlyArg
  ? new Set(onlyArg.slice('--only='.length).split(',').filter(Boolean))
  : null

function eligible(image) {
  return (
    typeof image.url === 'string' &&
    Number(image.width) >= 600 &&
    Number(image.height) >= 400 &&
    Number(image.width) / Number(image.height) >= 1.1
  )
}

async function search(query, pick, match) {
  const url = new URL('https://api.openverse.org/v1/images/')
  url.searchParams.set('q', query)
  url.searchParams.set('license_type', 'commercial,modification')
  url.searchParams.set('page_size', '20')
  url.searchParams.set('aspect_ratio', 'wide')

  const response = await fetch(url, {
    headers: { 'User-Agent': 'WarungNusantaraPOS/0.1 (demo seed photos)' },
  })
  if (!response.ok) {
    throw new Error(`Openverse ${response.status} untuk "${query}"`)
  }
  const payload = await response.json()
  const results = (payload.results ?? []).filter(eligible)
  if (match) {
    const needle = match.toLowerCase()
    const exact = results.find(
      (image) => (image.title ?? '').toLowerCase() === needle,
    )
    const partial = results.find((image) =>
      (image.title ?? '').toLowerCase().includes(needle),
    )
    const chosen = exact ?? partial
    if (chosen) return chosen
  }
  const image = results[pick] ?? results[0]
  if (!image) throw new Error(`Tidak ada foto memadai untuk "${query}"`)
  return image
}

async function fromCommons(title) {
  const url = new URL('https://commons.wikimedia.org/w/api.php')
  url.searchParams.set('action', 'query')
  url.searchParams.set('titles', title)
  url.searchParams.set('prop', 'imageinfo')
  url.searchParams.set('iiprop', 'url|extmetadata')
  url.searchParams.set('format', 'json')

  const response = await fetch(url, {
    headers: { 'User-Agent': 'WarungNusantaraPOS/0.1 (demo seed photos)' },
  })
  if (!response.ok) {
    throw new Error(`Commons ${response.status} untuk "${title}"`)
  }
  const payload = await response.json()
  const page = Object.values(payload.query?.pages ?? {})[0]
  const info = page?.imageinfo?.[0]
  if (!info) throw new Error(`Foto Commons "${title}" tidak ditemukan`)

  const meta = info.extmetadata ?? {}
  const strip = (value = '') => value.replace(/<[^>]*>/g, '').trim()
  return {
    title: page.title.replace(/^File:/, '').replace(/\.[^.]+$/, ''),
    creator: strip(meta.Artist?.value) || 'Tanpa nama',
    creator_url: info.descriptionurl,
    license: meta.LicenseShortName?.value ?? '',
    license_url: meta.LicenseUrl?.value ?? '',
    foreign_landing_url: info.descriptionurl,
    provider: 'wikimedia',
    url: info.url,
  }
}

async function download(image) {
  let lastError
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(image.url, {
        redirect: 'follow',
        headers: { 'User-Agent': 'WarungNusantaraPOS/0.1 (demo seed photos)' },
      })
      if (response.status === 429) {
        lastError = new Error(`Unduh gagal 429: ${image.url}`)
        await new Promise((resolve) => setTimeout(resolve, attempt * 5000))
        continue
      }
      if (!response.ok) throw new Error(`Unduh gagal ${response.status}: ${image.url}`)
      const buffer = Buffer.from(await response.arrayBuffer())
      if (buffer.byteLength > 15 * 1024 * 1024) {
        throw new Error(`Foto terlalu besar: ${image.url}`)
      }
      return buffer
    } catch (error) {
      lastError = error
      await new Promise((resolve) => setTimeout(resolve, attempt * 3000))
    }
  }
  throw lastError
}

await fs.mkdir(assetsDir, { recursive: true })
const credits = []
let failed = 0

for (const [id, name, query, pick, match] of catalog) {
  if (only && !only.has(id)) continue
  const destination = path.join(assetsDir, `${id}.jpg`)
  if (!force) {
    try {
      await fs.access(destination)
      console.log(`⌁ ${id} ${name} — sudah ada, dilewati`)
      continue
    } catch {
      // belum ada
    }
  }

  try {
    const image = commonsOverrides[id]
      ? await fromCommons(commonsOverrides[id])
      : await search(query, pick, match)
    const buffer = await download(image)
    await sharp(buffer, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 82, mozjpeg: true })
      .toFile(destination)

    credits.push({
      productId: id,
      productName: name,
      query,
      title: image.title ?? '',
      creator: image.creator ?? 'Tanpa nama',
      creatorUrl: image.creator_url ?? '',
      license: image.license?.toUpperCase() ?? '',
      licenseUrl: image.license_url ?? '',
      sourceUrl: image.foreign_landing_url ?? image.url,
      provider: image.provider ?? image.source ?? '',
    })
    console.log(`✓ ${id} ${name} ← ${image.title || image.url}`)
  } catch (error) {
    failed += 1
    console.error(`✗ ${id} ${name}: ${error.message}`)
  }

  await new Promise((resolve) => setTimeout(resolve, 650))
}

// Keep attribution for images that were skipped too.
let previous = []
try {
  previous = JSON.parse(
    await fs.readFile(path.join(assetsDir, 'credits.json'), 'utf8'),
  )
} catch {
  previous = []
}
const merged = new Map(previous.map((entry) => [entry.productId, entry]))
for (const entry of credits) merged.set(entry.productId, entry)
const ordered = catalog
  .map(([id]) => merged.get(id))
  .filter(Boolean)

await fs.writeFile(
  path.join(assetsDir, 'credits.json'),
  `${JSON.stringify(ordered, null, 2)}\n`,
)

const markdown = [
  '# Kredit foto menu',
  '',
  'Foto contoh di folder ini diunduh dari [Openverse](https://openverse.org) dan',
  '[Wikimedia Commons](https://commons.wikimedia.org), lalu disebarkan ulang di',
  'bawah lisensi Creative Commons yang mengizinkan penggunaan komersial serta',
  'modifikasi. Atribusi berikut disertakan sesuai lisensi.',
  '',
  '| Produk | Judul | Kreator | Lisensi | Sumber |',
  '| --- | --- | --- | --- | --- |',
  ...ordered.map(
    (entry) =>
      `| ${entry.productName} | ${entry.title.replaceAll('|', '\\|')} | ${
        entry.creator || 'Tanpa nama'
      } | [${entry.license}](${entry.licenseUrl}) | [${entry.provider}](${entry.sourceUrl}) |`,
  ),
  '',
]
await fs.writeFile(path.join(assetsDir, 'CREDITS.md'), markdown.join('\n'))

console.log(`Selesai. ${credits.length} foto baru, ${failed} gagal.`)
if (failed > 0) process.exitCode = 1
