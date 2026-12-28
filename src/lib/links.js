const page = (path) => `${location.origin}${location.pathname}#${path}`

export const joinLink = (slug) => page(`/d/${slug}/join`)
export const roomLink = (slug) => page(`/d/${slug}`)
export const adminLink = (secret) => page(`/admin/${secret}`)
export const captainLink = (secret) => page(`/c/${secret}`)
