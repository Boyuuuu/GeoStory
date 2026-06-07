import fs from 'fs/promises'
import { importPhoto, listPhotosPaginated, getPhotoThumbnail, getPhotoFull, updatePhoto, deletePhotos } from './photo.js'
import { addTravelEntry, listTravels } from './travel.js'

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = ''
    req.on('data', (chunk) => {
      body += chunk
    })
    req.on('end', () => resolve(body))
    req.on('error', reject)
  })
}

function readRequestBodyBuffer(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', (chunk) => {
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(payload))
}

function decodeFilenameHeader(value) {
  if (!value) return 'image.png'

  try {
    return decodeURIComponent(String(value))
  } catch {
    return String(value)
  }
}

export function journalApiPlugin(rootDir) {
  return {
    name: 'journal-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const photoUpdateMatch = req.url?.match(/^\/api\/photos\/([^/]+)\/?$/)

        if (photoUpdateMatch && req.method === 'PATCH') {
          try {
            const [, id] = photoUpdateMatch
            const body = await readRequestBody(req)
            const payload = JSON.parse(body)
            const entry = await updatePhoto(rootDir, id, payload)
            sendJson(res, 200, entry)
          } catch (error) {
            sendJson(res, 500, { error: error.message || 'Failed to update photo' })
          }
          return
        }

        const photoFullMatch = req.url?.match(/^\/api\/photos\/([^/]+)\/full\/?$/)

        if (photoFullMatch && req.method === 'GET') {
          try {
            const [, id] = photoFullMatch
            const { filePath, mimeType } = await getPhotoFull(rootDir, id)
            const file = await fs.readFile(filePath)

            res.statusCode = 200
            res.setHeader('Content-Type', mimeType)
            res.setHeader('Cache-Control', 'public, max-age=3600')
            res.end(file)
          } catch (error) {
            sendJson(res, 404, { error: error.message || 'Photo not found' })
          }
          return
        }

        const photoThumbMatch = req.url?.match(/^\/api\/photos\/([^/]+)\/thumbnail\/?$/)

        if (photoThumbMatch && req.method === 'GET') {
          try {
            const [, id] = photoThumbMatch
            const thumbPath = await getPhotoThumbnail(rootDir, id)
            const file = await fs.readFile(thumbPath)

            res.statusCode = 200
            res.setHeader('Content-Type', 'image/jpeg')
            res.setHeader('Cache-Control', 'public, max-age=86400')
            res.end(file)
          } catch (error) {
            sendJson(res, 404, { error: error.message || 'Thumbnail not found' })
          }
          return
        }

        const photosUrl = req.url?.startsWith('/api/photos')
          ? new URL(req.url, 'http://localhost')
          : null

        if (photosUrl && photosUrl.pathname === '/api/photos') {
          if (req.method === 'GET') {
            try {
              const offset = photosUrl.searchParams.get('offset')
              const limit = photosUrl.searchParams.get('limit')
              const result = await listPhotosPaginated(rootDir, offset, limit)
              sendJson(res, 200, result)
            } catch (error) {
              sendJson(res, 500, { error: error.message || 'Failed to load photos' })
            }
            return
          }

          if (req.method === 'POST') {
            try {
              const buffer = await readRequestBodyBuffer(req)
              const originalFilename = decodeFilenameHeader(req.headers['x-filename'])
              const mimeType = req.headers['content-type'] || 'application/octet-stream'
              const entry = await importPhoto(rootDir, buffer, String(originalFilename), String(mimeType))
              sendJson(res, 200, entry)
            } catch (error) {
              sendJson(res, 500, { error: error.message || 'Failed to import photo' })
            }
            return
          }

          if (req.method === 'DELETE') {
            try {
              const body = await readRequestBody(req)
              const payload = JSON.parse(body)
              const result = await deletePhotos(rootDir, payload.ids)
              sendJson(res, 200, result)
            } catch (error) {
              sendJson(res, 500, { error: error.message || 'Failed to delete photos' })
            }
            return
          }

          sendJson(res, 405, { error: 'Method not allowed' })
          return
        }

        if (req.url === '/api/travels') {
          if (req.method === 'GET') {
            try {
              const travels = await listTravels(rootDir, { withCover: true })
              sendJson(res, 200, travels)
            } catch (error) {
              sendJson(res, 500, { error: error.message || 'Failed to load travels' })
            }
            return
          }

          if (req.method === 'POST') {
            try {
              const body = await readRequestBody(req)
              const payload = JSON.parse(body)
              const entry = await addTravelEntry(rootDir, payload)
              sendJson(res, 200, entry)
            } catch (error) {
              sendJson(res, 500, { error: error.message || 'Failed to save travel entry' })
            }
            return
          }

          sendJson(res, 405, { error: 'Method not allowed' })
          return
        }

        next()
      })
    },
  }
}
