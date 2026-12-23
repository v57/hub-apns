import { expect, test } from 'bun:test'
import { readKeys } from './keys'

const key = { name: 'app', signingKey: 'secret', team: 'T', keyId: 'K', defaultTopic: 'com.app' }

test('reads complete keys', () => {
  expect(readKeys([key])).toEqual({ keys: [key], problems: [] })
})

test('leaves out a key with missing fields and names them, never their values', () => {
  const { keys, problems } = readKeys([key, { name: 'old', key: 'secret', teamId: 'T', keyId: 'K', topic: 'com.old' }, {}])
  expect(keys).toEqual([key])
  expect(problems).toEqual([
    'keys.json: key "old" is left out, it has no signingKey, team, defaultTopic',
    'keys.json: key number 3 is left out, it has no name, signingKey, team, keyId, defaultTopic',
  ])
})

test('refuses a file that is not a list', () => {
  expect(readKeys({}).problems).toEqual(['keys.json must be a list of keys'])
})
