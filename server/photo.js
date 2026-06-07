import fs from 'fs/promises'
import path from 'path'
import { randomUUID } from 'crypto'
import sharp from 'sharp'
import {
  removePhotoIdsFromTravels,
  syncPhotoTravelLink,
  validateFromTravel,
} from './travel.js'

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp'])
const THUMB_SIZE = 120
const THUMB_QUALITY = 62

const MIME_TO_EXT = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'image/bmp': '.bmp',
}

export function getPhotoPaths(rootDir) {
  const journalDir = path.join(rootDir, 'JournalData')
  const albumDir = path.join(journalDir, 'Album')
  return {
    albumDir,
    thumbDir: path.join(albumDir, 'thumbs'),
    photoFile: path.join(journalDir, 'photo.json'),
  }
}

function resolveExtension(originalFilename, mimeType) {
  const ext = path.extname(originalFilename || '').toLowerCase()
  if (IMAGE_EXTENSIONS.has(ext)) {
    return ext
  }

  const mimeExt = MIME_TO_EXT[mimeType?.toLowerCase()]
  if (mimeExt) {
    return mimeExt
  }

  return null
}

function resolveSourcePath(rootDir, photo) {
  return path.join(rootDir, photo.filepath.replace(/\//g, path.sep))
}

function getThumbPath(thumbDir, id) {
  return path.join(thumbDir, `${id}.jpg`)
}

async function writePhotos(photoFile, photos) {
  await fs.mkdir(path.dirname(photoFile), { recursive: true })
  await fs.writeFile(photoFile, `${JSON.stringify(photos, null, 2)}\n`, 'utf-8')
}

async function readPhotos(photoFile) {
  try {
    const raw = await fs.readFile(photoFile, 'utf-8')
    if (!raw.trim()) return []
    const photos = JSON.parse(raw)
    return Array.isArray(photos) ? photos : []
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }
}

async function findPhotoById(rootDir, id) {
  const { photoFile } = getPhotoPaths(rootDir)
  const photos = await readPhotos(photoFile)
  return photos.find((photo) => photo.id === id) ?? null
}

export async function ensurePhotoThumbnail(rootDir, photo) {
  const { thumbDir } = getPhotoPaths(rootDir)
  const thumbPath = getThumbPath(thumbDir, photo.id)

  try {
    await fs.access(thumbPath)
    return thumbPath
  } catch {
    await fs.mkdir(thumbDir, { recursive: true })
  }

  const sourcePath = resolveSourcePath(rootDir, photo)
  await sharp(sourcePath)
    .rotate()
    .resize(THUMB_SIZE, THUMB_SIZE, {
      fit: 'cover',
      withoutEnlargement: true,
    })
    .jpeg({ quality: THUMB_QUALITY, mozjpeg: true })
    .toFile(thumbPath)

  return thumbPath
}

async function createThumbnailFromBuffer(rootDir, id, buffer) {
  const { thumbDir } = getPhotoPaths(rootDir)
  await fs.mkdir(thumbDir, { recursive: true })
  const thumbPath = getThumbPath(thumbDir, id)

  await sharp(buffer)
    .rotate()
    .resize(THUMB_SIZE, THUMB_SIZE, {
      fit: 'cover',
      withoutEnlargement: true,
    })
    .jpeg({ quality: THUMB_QUALITY, mozjpeg: true })
    .toFile(thumbPath)

  return thumbPath
}

export async function listPhotos(rootDir) {
  const { photoFile } = getPhotoPaths(rootDir)
  const photos = await readPhotos(photoFile)
  return [...photos].sort(
    (a, b) => new Date(b.importtime).getTime() - new Date(a.importtime).getTime(),
  )
}

export async function listPhotosPaginated(rootDir, offset = 0, limit = 20) {
  const photos = await listPhotos(rootDir)
  const safeOffset = Math.max(0, Number(offset) || 0)
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20))
  const items = photos.slice(safeOffset, safeOffset + safeLimit)

  return {
    items,
    total: photos.length,
    offset: safeOffset,
    limit: safeLimit,
    hasMore: safeOffset + safeLimit < photos.length,
  }
}

export async function getPhotoThumbnail(rootDir, id) {
  const photo = await findPhotoById(rootDir, id)
  if (!photo) {
    throw new Error('Photo not found')
  }

  return ensurePhotoThumbnail(rootDir, photo)
}

export function getPhotoMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase()
  const mimeTypes = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.bmp': 'image/bmp',
  }
  return mimeTypes[ext] || 'application/octet-stream'
}

export async function getPhotoFull(rootDir, id) {
  const photo = await findPhotoById(rootDir, id)
  if (!photo) {
    throw new Error('Photo not found')
  }

  const filePath = resolveSourcePath(rootDir, photo)
  return {
    photo,
    filePath,
    mimeType: getPhotoMimeType(filePath),
  }
}

async function removeFileIfExists(filePath) {
  try {
    await fs.unlink(filePath)
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

export async function updatePhoto(rootDir, id, payload) {
  const { photoFile } = getPhotoPaths(rootDir)
  const photos = await readPhotos(photoFile)
  const index = photos.findIndex((photo) => photo.id === id)

  if (index === -1) {
    throw new Error('Photo not found')
  }

  const photoname = payload.photoname?.trim()
  if (!photoname) {
    throw new Error('Photo name is required')
  }

  let lon = null
  let lat = null

  if (payload.lon !== null && payload.lon !== undefined && payload.lon !== '') {
    lon = Number(payload.lon)
    if (Number.isNaN(lon) || lon < -180 || lon > 180) {
      throw new Error('Longitude must be between -180 and 180')
    }
  }

  if (payload.lat !== null && payload.lat !== undefined && payload.lat !== '') {
    lat = Number(payload.lat)
    if (Number.isNaN(lat) || lat < -90 || lat > 90) {
      throw new Error('Latitude must be between -90 and 90')
    }
  }

  const previousFromTravel = photos[index].fromtravel ?? null
  const fromtravel = await validateFromTravel(rootDir, payload.fromtravel)
  const traveltime =
    payload.traveltime === null || payload.traveltime === undefined || payload.traveltime === ''
      ? null
      : String(payload.traveltime)

  photos[index] = {
    ...photos[index],
    photoname,
    lon,
    lat,
    fromtravel,
    traveltime,
    notes: payload.notes?.trim() ? payload.notes.trim() : null,
  }

  await writePhotos(photoFile, photos)
  await syncPhotoTravelLink(rootDir, id, previousFromTravel, fromtravel)
  return photos[index]
}

export async function deletePhotos(rootDir, ids) {
  if (!Array.isArray(ids) || ids.length === 0) {
    throw new Error('No photos selected')
  }

  const { photoFile, thumbDir } = getPhotoPaths(rootDir)
  const photos = await readPhotos(photoFile)
  const idSet = new Set(ids)
  const toDelete = photos.filter((photo) => idSet.has(photo.id))

  if (toDelete.length === 0) {
    throw new Error('No matching photos found')
  }

  for (const photo of toDelete) {
    await removeFileIfExists(resolveSourcePath(rootDir, photo))
    await removeFileIfExists(getThumbPath(thumbDir, photo.id))
  }

  const remaining = photos.filter((photo) => !idSet.has(photo.id))
  await writePhotos(photoFile, remaining)
  await removePhotoIdsFromTravels(
    rootDir,
    toDelete.map((photo) => photo.id),
  )

  return {
    deletedIds: toDelete.map((photo) => photo.id),
    count: toDelete.length,
  }
}

export async function importPhoto(rootDir, buffer, originalFilename, mimeType) {
  const extension = resolveExtension(originalFilename, mimeType)
  if (!extension) {
    throw new Error('Unsupported image type')
  }

  const { albumDir, photoFile } = getPhotoPaths(rootDir)
  await fs.mkdir(albumDir, { recursive: true })

  const id = randomUUID()
  const filename = `${id}${extension}`
  const absolutePath = path.join(albumDir, filename)
  await fs.writeFile(absolutePath, buffer)
  await createThumbnailFromBuffer(rootDir, id, buffer)

  const entry = {
    id,
    photoname: id,
    lon: null,
    lat: null,
    importtime: new Date().toISOString(),
    fromtravel: null,
    traveltime: null,
    filepath: path.join('JournalData', 'Album', filename).replace(/\\/g, '/'),
    notes: null,
  }

  const photos = await readPhotos(photoFile)
  photos.push(entry)
  await writePhotos(photoFile, photos)

  return entry
}
