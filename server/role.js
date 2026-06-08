import fs from 'fs/promises'
import path from 'path'
import { normalizePhotoids } from './travel.js'

export function normalizeRoleList(role) {
  if (role === null || role === undefined) return []
  if (Array.isArray(role)) return role.filter(Boolean)
  if (typeof role === 'string') return [role]
  return []
}

function pad(value) {
  return String(value).padStart(2, '0')
}

export function getRolePaths(rootDir) {
  return {
    roleFile: path.join(rootDir, 'JournalData', 'roledata.json'),
  }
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

async function readRoles(roleFile) {
  try {
    const raw = await fs.readFile(roleFile, 'utf-8')
    if (!raw.trim()) return []
    const roles = JSON.parse(raw)
    if (!Array.isArray(roles)) return []

    let changed = false
    const normalized = roles.map((role) => {
      const photoid = normalizePhotoids(role.photoid)
      if (!Array.isArray(role.photoid)) {
        changed = true
        return { ...role, photoid }
      }
      return role
    })

    if (changed) {
      await writeRoles(roleFile, normalized)
    }

    return normalized
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }
}

async function writeRoles(roleFile, roles) {
  await fs.mkdir(path.dirname(roleFile), { recursive: true })
  await fs.writeFile(roleFile, `${JSON.stringify(roles, null, 2)}\n`, 'utf-8')
}

async function resolveUniqueRoleId(roleFile, date = new Date()) {
  const roles = await readRoles(roleFile)
  const existingIds = new Set(roles.map((role) => role.id))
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

export async function listRoles(rootDir) {
  const { roleFile } = getRolePaths(rootDir)
  return readRoles(roleFile)
}

export async function addRoleEntry(rootDir, payload) {
  const name = payload.name?.trim()
  if (!name) {
    throw new Error('Name is required')
  }

  const { roleFile } = getRolePaths(rootDir)
  const id = await resolveUniqueRoleId(roleFile)
  const entry = {
    id,
    name,
    notes: payload.remark?.trim() ?? '',
    photoid: [],
  }

  const roles = await readRoles(roleFile)
  roles.push(entry)
  await writeRoles(roleFile, roles)

  return entry
}

export async function findRoleByName(rootDir, name) {
  if (!name) return null
  const { roleFile } = getRolePaths(rootDir)
  const roles = await readRoles(roleFile)
  return roles.find((role) => role.name === name) ?? null
}

export async function listRoleNames(rootDir) {
  const roles = await listRoles(rootDir)
  return roles.map((role) => role.name).filter(Boolean)
}

export async function validateRoles(rootDir, roleInput) {
  const names = normalizeRoleList(roleInput)
  if (names.length === 0) {
    return []
  }

  const existingNames = await listRoleNames(rootDir)
  for (const name of names) {
    if (!existingNames.includes(name)) {
      throw new Error('Role must be selected from role records')
    }
  }

  return names
}

export async function syncPhotoRoleLink(rootDir, photoId, oldRoleNames, newRoleNames) {
  await batchSyncPhotoRoleLinks(rootDir, [{ photoId, oldRoleNames, newRoleNames }])
}

export async function batchSyncPhotoRoleLinks(rootDir, links) {
  if (!Array.isArray(links) || links.length === 0) return

  const { roleFile } = getRolePaths(rootDir)
  const roles = await readRoles(roleFile)

  for (const link of links) {
    const photoId = link.photoId
    const oldNames = normalizeRoleList(link.oldRoleNames)
    const newNames = normalizeRoleList(link.newRoleNames)

    if (!photoId) continue

    const newSet = new Set(newNames)

    for (const name of oldNames) {
      if (newSet.has(name)) continue

      const role = roles.find((item) => item.name === name)
      if (role) {
        role.photoid = normalizePhotoids(role.photoid).filter((id) => id !== photoId)
      }
    }

    for (const name of newNames) {
      const role = roles.find((item) => item.name === name)
      if (!role) {
        throw new Error('Role not found')
      }

      const photoIds = normalizePhotoids(role.photoid)
      if (!photoIds.includes(photoId)) {
        photoIds.push(photoId)
      }
      role.photoid = photoIds
    }
  }

  await writeRoles(roleFile, roles)
}

export async function removePhotoIdsFromRoles(rootDir, photoIds) {
  if (!Array.isArray(photoIds) || photoIds.length === 0) return

  const idSet = new Set(photoIds)
  const { roleFile } = getRolePaths(rootDir)
  const roles = await readRoles(roleFile)
  let changed = false

  for (const role of roles) {
    const rolePhotoIds = normalizePhotoids(role.photoid)
    const filtered = rolePhotoIds.filter((id) => !idSet.has(id))

    if (filtered.length !== rolePhotoIds.length) {
      role.photoid = filtered
      changed = true
    }
  }

  if (changed) {
    await writeRoles(roleFile, roles)
  }
}
