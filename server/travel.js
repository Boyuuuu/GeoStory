import fs from 'fs/promises'
import path from 'path'
import { getPhotoPaths } from './photo.js'

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp'])

function pad(value) {
  return String(value).padStart(2, '0')
}

export function getTravelPaths(rootDir) {
  return {
    travelFile: path.join(rootDir, 'JournalData', 'travel.json'),
  }
}

export function normalizePhotoids(photoid) {
  if (photoid === null || photoid === undefined) return []
  if (Array.isArray(photoid)) return photoid.filter(Boolean)
  if (typeof photoid === 'string') return [photoid]
  return []
}

function buildId(date) {
  return (
    `${date.getFullYear()}` +
    `${pad(date.getMonth() + 1)}` +
    `${pad(date.getDate())}` +
    `${pad(date.getHours())}` +
    `${pad(date.getMinutes())}` +
    `${pad(date.getSeconds())}`
  )
}

async function readTravels(travelFile) {
  try {
    const raw = await fs.readFile(travelFile, 'utf-8')
    if (!raw.trim()) return []
    const travels = JSON.parse(raw)
    return Array.isArray(travels) ? travels : []
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }
}

async function writeTravels(travelFile, travels) {
  await fs.mkdir(path.dirname(travelFile), { recursive: true })
  await fs.writeFile(travelFile, `${JSON.stringify(travels, null, 2)}\n`, 'utf-8')
}

async function resolveUniqueTravelId(travelFile, date = new Date()) {
  const travels = await readTravels(travelFile)
  const existingIds = new Set(travels.map((travel) => travel.id))
  const baseId = buildId(date)
  let suffix = 0

  while (true) {
    const id = suffix === 0 ? baseId : `${baseId}_${suffix}`
    if (!existingIds.has(id)) {
      return id
    }
    suffix += 1
  }
}

async function readPhotoIdSet(rootDir) {
  const { photoFile } = getPhotoPaths(rootDir)

  try {
    const raw = await fs.readFile(photoFile, 'utf-8')
    if (!raw.trim()) return new Set()
    const photos = JSON.parse(raw)
    if (!Array.isArray(photos)) return new Set()
    return new Set(photos.map((photo) => photo.id).filter(Boolean))
  } catch (error) {
    if (error.code === 'ENOENT') return new Set()
    throw error
  }
}

async function pruneTravelPhotoids(rootDir, travels) {
  const validPhotoIds = await readPhotoIdSet(rootDir)
  let changed = false

  for (const travel of travels) {
    const photoIds = normalizePhotoids(travel.photoid)
    const filtered = photoIds.filter((id) => validPhotoIds.has(id))

    if (filtered.length !== photoIds.length) {
      travel.photoid = filtered
      changed = true
    }
  }

  if (changed) {
    const { travelFile } = getTravelPaths(rootDir)
    await writeTravels(travelFile, travels)
  }

  return travels
}

async function findAlbumCoverUrl(rootDir, photoId) {
  if (!photoId) return null

  const validPhotoIds = await readPhotoIdSet(rootDir)
  if (!validPhotoIds.has(photoId)) return null

  const { albumDir } = getPhotoPaths(rootDir)

  try {
    const files = await fs.readdir(albumDir)
    const match = files.find((file) => {
      if (file === 'thumbs') return false
      const ext = path.extname(file).toLowerCase()
      if (!IMAGE_EXTENSIONS.has(ext)) return false
      return path.basename(file, ext) === photoId
    })

    return match ? `/api/photos/${photoId}/full` : null
  } catch {
    return null
  }
}

async function enrichTravelWithCover(rootDir, entry) {
  const photoIds = normalizePhotoids(entry.photoid)
  const photoId = photoIds[0] ?? null
  const coverImage = await findAlbumCoverUrl(rootDir, photoId)
  return {
    ...entry,
    photoid: photoIds,
    coverImage,
  }
}

export async function findTravelByName(rootDir, name) {
  if (!name) return null
  const { travelFile } = getTravelPaths(rootDir)
  const travels = await readTravels(travelFile)
  return travels.find((travel) => travel.name === name) ?? null
}

export async function addPhotoIdToTravel(rootDir, travelName, photoId) {
  if (!travelName || !photoId) return

  const { travelFile } = getTravelPaths(rootDir)
  const travels = await readTravels(travelFile)
  const travel = travels.find((item) => item.name === travelName)

  if (!travel) {
    throw new Error('Travel not found')
  }

  const photoIds = normalizePhotoids(travel.photoid)
  if (!photoIds.includes(photoId)) {
    photoIds.push(photoId)
  }
  travel.photoid = photoIds

  await writeTravels(travelFile, travels)
}

export async function removePhotoIdFromTravel(rootDir, travelName, photoId) {
  if (!travelName || !photoId) return

  const { travelFile } = getTravelPaths(rootDir)
  const travels = await readTravels(travelFile)
  const travel = travels.find((item) => item.name === travelName)

  if (!travel) return

  travel.photoid = normalizePhotoids(travel.photoid).filter((id) => id !== photoId)
  await writeTravels(travelFile, travels)
}

export async function syncPhotoTravelLink(rootDir, photoId, oldTravelName, newTravelName) {
  await batchSyncPhotoTravelLinks(rootDir, [{ photoId, oldTravelName, newTravelName }])
}

export async function batchSyncPhotoTravelLinks(rootDir, links) {
  if (!Array.isArray(links) || links.length === 0) return

  const { travelFile } = getTravelPaths(rootDir)
  const travels = await readTravels(travelFile)

  for (const link of links) {
    const photoId = link.photoId
    const previous = link.oldTravelName || null
    const next = link.newTravelName || null

    if (!photoId) continue

    if (previous === next) {
      if (next) {
        const travel = travels.find((item) => item.name === next)
        if (!travel) {
          throw new Error('Travel not found')
        }
        const photoIds = normalizePhotoids(travel.photoid)
        if (!photoIds.includes(photoId)) {
          photoIds.push(photoId)
        }
        travel.photoid = photoIds
      }
      continue
    }

    if (previous) {
      const oldTravel = travels.find((item) => item.name === previous)
      if (oldTravel) {
        oldTravel.photoid = normalizePhotoids(oldTravel.photoid).filter((id) => id !== photoId)
      }
    }

    if (next) {
      const newTravel = travels.find((item) => item.name === next)
      if (!newTravel) {
        throw new Error('Travel not found')
      }
      const photoIds = normalizePhotoids(newTravel.photoid)
      if (!photoIds.includes(photoId)) {
        photoIds.push(photoId)
      }
      newTravel.photoid = photoIds
    }
  }

  await writeTravels(travelFile, travels)
}

export async function removePhotoIdsFromTravels(rootDir, photoIds) {
  if (!Array.isArray(photoIds) || photoIds.length === 0) return

  const idSet = new Set(photoIds)
  const { travelFile } = getTravelPaths(rootDir)
  const travels = await readTravels(travelFile)
  let changed = false

  for (const travel of travels) {
    const photoIdsForTravel = normalizePhotoids(travel.photoid)
    const filtered = photoIdsForTravel.filter((id) => !idSet.has(id))

    if (filtered.length !== photoIdsForTravel.length) {
      travel.photoid = filtered
      changed = true
    }
  }

  if (changed) {
    await writeTravels(travelFile, travels)
  }
}

export async function listTravels(rootDir, { withCover = false } = {}) {
  const { travelFile } = getTravelPaths(rootDir)
  let travels = await readTravels(travelFile)
  travels = await pruneTravelPhotoids(rootDir, travels)

  const normalized = travels.map((travel) => ({
    ...travel,
    photoid: normalizePhotoids(travel.photoid),
  }))

  if (!withCover) {
    return normalized
  }

  return Promise.all(normalized.map((travel) => enrichTravelWithCover(rootDir, travel)))
}

export async function listTravelNames(rootDir) {
  const travels = await listTravels(rootDir)
  return travels.map((travel) => travel.name).filter(Boolean)
}

export async function validateFromTravel(rootDir, fromtravel) {
  if (fromtravel === null || fromtravel === undefined || fromtravel === '') {
    return null
  }

  const names = await listTravelNames(rootDir)
  if (!names.includes(fromtravel)) {
    throw new Error('From Travel must be selected from travel records')
  }

  return fromtravel
}

export async function addTravelEntry(rootDir, payload) {
  const name = payload.name?.trim()
  if (!name) {
    throw new Error('Name is required')
  }

  const longitude = Number(payload.longitude)
  const latitude = Number(payload.latitude)
  if (Number.isNaN(longitude) || Number.isNaN(latitude)) {
    throw new Error('Invalid coordinates')
  }

  if (!payload.time) {
    throw new Error('Time is required')
  }

  const { travelFile } = getTravelPaths(rootDir)
  const id = await resolveUniqueTravelId(travelFile)
  const entry = {
    id,
    name,
    lon: longitude,
    lat: latitude,
    time: payload.time,
    notes: payload.remark?.trim() ?? '',
    photoid: [],
  }

  const travels = await readTravels(travelFile)
  travels.push(entry)
  await writeTravels(travelFile, travels)

  return enrichTravelWithCover(rootDir, entry)
}
