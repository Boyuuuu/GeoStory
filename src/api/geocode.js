function formatPhotonLabel(properties) {
  const parts = [properties.name, properties.city, properties.state, properties.country].filter(Boolean)
  return [...new Set(parts)].join(', ')
}

export async function searchLocations(query) {
  const trimmed = query.trim()
  if (!trimmed) return []

  const response = await fetch(
    `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}&limit=6&lang=en`,
  )

  if (!response.ok) {
    throw new Error('Location search failed')
  }

  const data = await response.json()
  if (!Array.isArray(data.features)) return []

  return data.features.map((feature) => ({
    label: formatPhotonLabel(feature.properties),
    longitude: feature.geometry.coordinates[0],
    latitude: feature.geometry.coordinates[1],
  }))
}
