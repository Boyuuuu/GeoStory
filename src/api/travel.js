export async function fetchTravels() {
  const response = await fetch('/api/travels')
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.error || 'Failed to load travels')
  }
  return data
}

export async function createTravel(payload) {
  const response = await fetch('/api/travels', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.error || 'Failed to save travel entry')
  }

  return data
}
