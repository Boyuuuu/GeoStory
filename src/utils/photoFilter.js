export function createDefaultPhotoFilter() {
  return {
    travel: 'all',
    roleNames: [],
    roleUncategorized: false,
  }
}

export function normalizePhotoFilter(filter) {
  if (!filter) {
    return createDefaultPhotoFilter()
  }

  if (filter.type) {
    const base = createDefaultPhotoFilter()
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

export function photoFilterKey(filter) {
  const normalized = normalizePhotoFilter(filter)
  const roles = [...normalized.roleNames].sort().join(',')
  return `${normalized.travel}|${normalized.roleUncategorized}|${roles}`
}

export function photoMatchesFilter(photo, filter) {
  if (!photo) return false

  const normalized = normalizePhotoFilter(filter)

  if (normalized.travel === 'uncategorized' && photo.fromtravel) {
    return false
  }
  if (normalized.travel !== 'all' && normalized.travel !== 'uncategorized') {
    if (photo.fromtravel !== normalized.travel) {
      return false
    }
  }

  const roles = Array.isArray(photo.role) ? photo.role.filter(Boolean) : []
  const hasRoleFilter = normalized.roleUncategorized || normalized.roleNames.length > 0

  if (!hasRoleFilter) {
    return true
  }

  if (normalized.roleUncategorized && roles.length === 0) {
    return true
  }

  if (normalized.roleNames.some((name) => roles.includes(name))) {
    return true
  }

  return false
}

export function formatPhotoFilterSummary(filter) {
  const normalized = normalizePhotoFilter(filter)
  const parts = []

  if (normalized.travel === 'all') {
    parts.push('Travel: All')
  } else if (normalized.travel === 'uncategorized') {
    parts.push('Travel: Uncategorized')
  } else {
    parts.push(`Travel: ${normalized.travel}`)
  }

  const roleParts = []
  if (normalized.roleUncategorized) {
    roleParts.push('Uncategorized')
  }
  roleParts.push(...normalized.roleNames)

  if (roleParts.length === 0) {
    parts.push('Role: All')
  } else {
    parts.push(`Role: ${roleParts.join(', ')}`)
  }

  return parts.join(' · ')
}

export function buildPhotoFilterSearchParams(filter, offset, limit) {
  const normalized = normalizePhotoFilter(filter)
  const params = new URLSearchParams({
    offset: String(offset),
    limit: String(limit),
  })

  if (normalized.travel === 'uncategorized') {
    params.set('travelFilter', 'uncategorized')
  } else if (normalized.travel !== 'all') {
    params.set('travelFilter', 'travel')
    params.set('fromtravel', normalized.travel)
  }

  if (normalized.roleUncategorized) {
    params.set('roleUncategorized', '1')
  }

  if (normalized.roleNames.length > 0) {
    params.set('roles', normalized.roleNames.join(','))
  }

  return params
}
