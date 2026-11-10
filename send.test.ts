import { describe, expect, test } from 'bun:test'
import type { Notification } from 'apns2'
import { sendMany } from './send'

// A client that refuses the tokens it's told to, the way apns2's sendMany reports them: { error } in place
function client(refuse: Record<string, unknown>) {
  const sent: string[] = []
  return {
    sent,
    async sendMany(notifications: Notification[]) {
      return notifications.map(notification => {
        sent.push(notification.deviceToken)
        const error = refuse[notification.deviceToken]
        return error ? { error } : notification
      })
    },
  }
}

describe('apns/send/many', () => {
  test('answers one result per notification, with APNs refusals', async () => {
    const apns = client({ bad: { reason: 'BadDeviceToken', statusCode: 400 }, gone: { reason: 'Unregistered', statusCode: 410 } })
    const results = await sendMany(apns, [
      { token: 'good', alert: 'hi' },
      { token: 'bad', alert: 'hi' },
      { token: 'gone', alert: 'hi' },
    ])
    expect(results).toEqual([
      { token: 'good', sent: true },
      { token: 'bad', sent: false, reason: 'BadDeviceToken', status: 400 },
      { token: 'gone', sent: false, reason: 'Unregistered', status: 410 },
    ])
  })

  test('sends a repeated token once and says so', async () => {
    const apns = client({})
    const results = await sendMany(apns, [{ token: 'a' }, { token: 'b' }, { token: 'a' }])
    expect(apns.sent).toEqual(['a', 'b'])
    expect(results).toEqual([
      { token: 'a', sent: true },
      { token: 'b', sent: true },
      { token: 'a', sent: false, reason: 'DuplicateToken' },
    ])
  })

  test('reports connection errors', async () => {
    const results = await sendMany(client({ a: new Error('socket hang up') }), [{ token: 'a' }])
    expect(results).toEqual([{ token: 'a', sent: false, reason: 'socket hang up' }])
  })

  test('answers an empty list for no notifications, and refuses a body that is not a list', async () => {
    expect(await sendMany(client({}), [])).toEqual([])
    await expect(sendMany(client({}), {} as any)).rejects.toBe('body must be a list of notifications')
  })
})
