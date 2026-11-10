import { Notification, type NotificationOptions } from 'apns2'

export interface NotificationBody extends NotificationOptions {
  token: string
}

/** What apns/send/many answers for each notification, in the order sent */
export type SendResult =
  | { token: string; sent: true }
  | { token: string; sent: false; reason: string; status?: number }

interface ManyClient {
  sendMany(notifications: Notification[]): Promise<(Notification | { error: unknown })[]>
}

function refusal(error: unknown): { reason: string; status?: number } {
  if (error && typeof error === 'object') {
    const { reason, statusCode, message } = error as { reason?: unknown; statusCode?: unknown; message?: unknown }
    const status = typeof statusCode === 'number' ? statusCode : undefined
    if (typeof reason === 'string') return { reason, status }
    if (typeof message === 'string') return { reason: message, status }
  }
  return { reason: String(error) }
}

/**
 * Sends each notification once per device token and answers one result per notification asked for: sent, or the
 * reason APNs (or the connection) refused it. A token that appears again gets reason "DuplicateToken".
 */
export async function sendMany(client: ManyClient, bodies: NotificationBody[]): Promise<SendResult[]> {
  if (!Array.isArray(bodies)) throw 'body must be a list of notifications'
  const first = new Map<string, number>()
  const notifications: Notification[] = []
  bodies.forEach((body, index) => {
    if (!first.has(body.token)) {
      first.set(body.token, index)
      notifications.push(new Notification(body.token, body))
    }
  })
  const answers = notifications.length ? await client.sendMany(notifications) : []
  const byToken = new Map<string, SendResult>()
  notifications.forEach((notification, index) => {
    const answer = answers[index]
    const token = notification.deviceToken
    byToken.set(token, answer && typeof answer === 'object' && 'error' in answer
      ? { token, sent: false, ...refusal(answer.error) }
      : { token, sent: true })
  })
  return bodies.map((body, index) =>
    first.get(body.token) === index ? byToken.get(body.token)! : { token: body.token, sent: false, reason: 'DuplicateToken' })
}
