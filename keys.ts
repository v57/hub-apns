/** One entry of keys.json */
export interface Key {
  name: string
  signingKey: string
  team: string
  keyId: string
  defaultTopic: string
}

const fields = ['name', 'signingKey', 'team', 'keyId', 'defaultTopic'] as const

/**
 * The entries of keys.json that can send, and what is wrong with the others. A key with a missing field used to get a
 * target too, so its callers saw a signing error for every notification instead of "notification service not found".
 */
export function readKeys(json: unknown): { keys: Key[]; problems: string[] } {
  if (!Array.isArray(json)) return { keys: [], problems: ['keys.json must be a list of keys'] }
  const keys: Key[] = []
  const problems: string[] = []
  json.forEach((key, index) => {
    const missing = fields.filter(field => typeof key?.[field] !== 'string' || !key[field])
    if (missing.length) {
      const name = typeof key?.name === 'string' && key.name ? `"${key.name}"` : `number ${index + 1}`
      problems.push(`keys.json: key ${name} is left out, it has no ${missing.join(', ')}`)
    } else {
      keys.push(key)
    }
  })
  return { keys, problems }
}
