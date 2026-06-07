const IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/bmp',
])

const BATCH_SIZE = 20

function isImageFile(file) {
  return IMAGE_TYPES.has(file.type) || /\.(png|jpe?g|gif|webp|bmp)$/i.test(file.name)
}

export function getPhotoThumbnailUrl(id) {
  return `/api/photos/${id}/thumbnail`
}

export function getPhotoFullUrl(id) {
  return `/api/photos/${id}/full`
}

export async function importPhoto(file) {
  const response = await fetch('/api/photos', {
    method: 'POST',
    headers: {
      'Content-Type': file.type || 'application/octet-stream',
      'X-Filename': encodeURIComponent(file.name),
    },
    body: file,
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.error || 'Failed to import photo')
  }

  return data
}

export async function importPhotos(files) {
  const imageFiles = [...files].filter(isImageFile)
  if (imageFiles.length === 0) {
    throw new Error('No supported image files found')
  }

  const results = []
  for (const file of imageFiles) {
    results.push(await importPhoto(file))
  }
  return results
}

export async function fetchPhotosBatch(offset = 0, limit = BATCH_SIZE) {
  const params = new URLSearchParams({
    offset: String(offset),
    limit: String(limit),
  })

  const response = await fetch(`/api/photos?${params}`)
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.error || 'Failed to load photos')
  }

  return data
}

export async function deletePhotos(ids) {
  const response = await fetch('/api/photos', {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ ids }),
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.error || 'Failed to delete photos')
  }

  return data
}

export async function updatePhoto(id, payload) {
  const response = await fetch(`/api/photos/${id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.error || 'Failed to update photo')
  }

  return data
}

export { isImageFile, BATCH_SIZE }
