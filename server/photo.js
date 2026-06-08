import fs from 'fs/promises'
import path from 'path'
import { randomUUID } from 'crypto'
import sharp from 'sharp'
import {
  batchSyncPhotoTravelLinks,
  findTravelByName,
  removePhotoIdsFromTravels,
  syncPhotoTravelLink,
  validateFromTravel,
} from './travel.js'
import {
  batchSyncPhotoRoleLinks,
  normalizeRoleList,
  removePhotoIdsFromRoles,
  validateRoles,
} from './role.js'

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
    if (!Array.isArray(photos)) return []

    let changed = false
    const normalized = photos.map((photo) => {
      const role = normalizeRoleList(photo.role)
      if (!Array.isArray(photo.role)) {
        changed = true
        return { ...photo, role }
      }
      return photo
    })

    if (changed) {
      await writePhotos(photoFile, normalized)
    }

    return normalized
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }
}

export function normalizeRoles(role) {
  return normalizeRoleList(role)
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

export async function listPhotosPaginated(rootDir, offset = 0, limit = 20, filter = null) {
  const photos = await listPhotos(rootDir)
  const filtered = filterPhotos(photos, filter)
  const safeOffset = Math.max(0, Number(offset) || 0)
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20))
  const items = filtered.slice(safeOffset, safeOffset + safeLimit)

  return {
    items,
    total: filtered.length,
    offset: safeOffset,
    limit: safeLimit,
    hasMore: safeOffset + safeLimit < filtered.length,
  }
}

function filterPhotos(photos, filter) {
  const normalized = normalizeCombinedPhotoFilter(filter)
  let result = photos

  if (normalized.travel === 'uncategorized') {
    result = result.filter((photo) => !photo.fromtravel)
  } else if (normalized.travel !== 'all') {
    result = result.filter((photo) => photo.fromtravel === normalized.travel)
  }

  const roleNames = normalized.roleNames
  const roleUncategorized = normalized.roleUncategorized

  if (roleUncategorized || roleNames.length > 0) {
    result = result.filter((photo) => {
      const roles = normalizeRoles(photo.role)
      if (roleUncategorized && roles.length === 0) {
        return true
      }
      if (roleNames.length > 0 && roleNames.some((name) => roles.includes(name))) {
        return true
      }
      return false
    })
  }

  return result
}

function normalizeCombinedPhotoFilter(filter) {
  if (!filter) {
    return { travel: 'all', roleNames: [], roleUncategorized: false }
  }

  if (filter.type) {
    const base = { travel: 'all', roleNames: [], roleUncategorized: false }
    if (filter.type === 'uncategorized') {
      base.travel = 'uncategorized'
    } else if (filter.type === 'travel' && filter.name) {
      base.travel = filter.name
    } else if (filter.type === 'role-uncategorized') {
      base.roleUncategorized = true
    } else if (filter.type === 'role' && filter.name) {
      base.roleNames = [filter.name]
    }
    return base
  }

  return {
    travel: filter.travel ?? 'all',
    roleNames: Array.isArray(filter.roleNames) ? filter.roleNames.filter(Boolean) : [],
    roleUncategorized: !!filter.roleUncategorized,
  }
}

export function parsePhotoFilter(searchParams) {
  const legacyFilterType = searchParams.get('filter')
  const fromtravel = searchParams.get('fromtravel')
  const fromrole = searchParams.get('fromrole')

  if (legacyFilterType && legacyFilterType !== 'all') {
    if (legacyFilterType === 'uncategorized') {
      return { travel: 'uncategorized', roleNames: [], roleUncategorized: false }
    }
    if (legacyFilterType === 'travel' && fromtravel) {
      return { travel: fromtravel, roleNames: [], roleUncategorized: false }
    }
    if (legacyFilterType === 'role-uncategorized') {
      return { travel: 'all', roleNames: [], roleUncategorized: true }
    }
    if (legacyFilterType === 'role' && fromrole) {
      return { travel: 'all', roleNames: [fromrole], roleUncategorized: false }
    }
  }

  const travelFilter = searchParams.get('travelFilter')
  const roles = searchParams.get('roles')
  const roleUncategorized = searchParams.get('roleUncategorized') === '1'

  let travel = 'all'
  if (travelFilter === 'uncategorized') {
    travel = 'uncategorized'
  } else if (travelFilter === 'travel' && fromtravel) {
    travel = fromtravel
  }

  return {
    travel,
    roleNames: roles ? roles.split(',').map((item) => item.trim()).filter(Boolean) : [],
    roleUncategorized,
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

function applyTravelFields(fromtravel, travel, fields) {
  if (!fromtravel || !travel) {
    return fields
  }

  return {
    ...fields,
    lon: travel.lon,
    lat: travel.lat,
    traveltime: travel.time,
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
  const previousRoles = normalizeRoles(photos[index].role)
  const fromtravel = await validateFromTravel(rootDir, payload.fromtravel)
  let role = previousRoles
  if (payload.role !== undefined) {
    role = await validateRoles(rootDir, payload.role)
  }
  const travel = fromtravel ? await findTravelByName(rootDir, fromtravel) : null
  let traveltime =
    payload.traveltime === null || payload.traveltime === undefined || payload.traveltime === ''
      ? null
      : String(payload.traveltime)

  const travelFields = applyTravelFields(fromtravel, travel, { lon, lat, traveltime })

  photos[index] = {
    ...photos[index],
    photoname,
    lon: travelFields.lon,
    lat: travelFields.lat,
    fromtravel,
    traveltime: travelFields.traveltime,
    role,
    notes: payload.notes?.trim() ? payload.notes.trim() : null,
  }

  await writePhotos(photoFile, photos)
  await syncPhotoTravelLink(rootDir, id, previousFromTravel, fromtravel)
  if (payload.role !== undefined) {
    await batchSyncPhotoRoleLinks(rootDir, [
      { photoId: id, oldRoleNames: previousRoles, newRoleNames: role },
    ])
  }
  return photos[index]
}

export async function batchUpdatePhotosFromTravel(rootDir, ids, fromtravelRaw) {
  if (!Array.isArray(ids) || ids.length === 0) {
    throw new Error('No photos selected')
  }

  const fromtravel = await validateFromTravel(rootDir, fromtravelRaw)
  const travel = fromtravel ? await findTravelByName(rootDir, fromtravel) : null

  const { photoFile } = getPhotoPaths(rootDir)
  const photos = await readPhotos(photoFile)
  const idSet = new Set(ids)
  const syncTasks = []

  for (let index = 0; index < photos.length; index += 1) {
    const photo = photos[index]
    if (!idSet.has(photo.id)) continue

    const previousFromTravel = photo.fromtravel ?? null
    const travelFields = applyTravelFields(fromtravel, travel, {
      lon: photo.lon,
      lat: photo.lat,
      traveltime: photo.traveltime,
    })

    photos[index] = {
      ...photo,
      fromtravel,
      lon: travelFields.lon,
      lat: travelFields.lat,
      traveltime: travelFields.traveltime,
    }
    syncTasks.push({ id: photo.id, previousFromTravel })
  }

  if (syncTasks.length === 0) {
    throw new Error('No matching photos found')
  }

  await writePhotos(photoFile, photos)

  await batchSyncPhotoTravelLinks(
    rootDir,
    syncTasks.map(({ id, previousFromTravel }) => ({
      photoId: id,
      oldTravelName: previousFromTravel,
      newTravelName: fromtravel,
    })),
  )

  const updated = photos.filter((photo) => idSet.has(photo.id))

  return {
    updated,
    count: updated.length,
  }
}

export async function batchUpdatePhotosFromRole(rootDir, ids, roleRaw) {
  if (!Array.isArray(ids) || ids.length === 0) {
    throw new Error('No photos selected')
  }

  const role = await validateRoles(rootDir, roleRaw)

  const { photoFile } = getPhotoPaths(rootDir)
  const photos = await readPhotos(photoFile)
  const idSet = new Set(ids)
  const syncTasks = []

  for (let index = 0; index < photos.length; index += 1) {
    const photo = photos[index]
    if (!idSet.has(photo.id)) continue

    const previousRoles = normalizeRoles(photo.role)
    photos[index] = {
      ...photo,
      role,
    }
    syncTasks.push({ id: photo.id, previousRoles })
  }

  if (syncTasks.length === 0) {
    throw new Error('No matching photos found')
  }

  await writePhotos(photoFile, photos)

  await batchSyncPhotoRoleLinks(
    rootDir,
    syncTasks.map(({ id, previousRoles }) => ({
      photoId: id,
      oldRoleNames: previousRoles,
      newRoleNames: role,
    })),
  )

  const updated = photos.filter((photo) => idSet.has(photo.id))

  return {
    updated,
    count: updated.length,
  }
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
  await removePhotoIdsFromRoles(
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
    role: [],
    filepath: path.join('JournalData', 'Album', filename).replace(/\\/g, '/'),
    notes: null,
  }

  const photos = await readPhotos(photoFile)
  photos.push(entry)
  await writePhotos(photoFile, photos)

  return entry
}
