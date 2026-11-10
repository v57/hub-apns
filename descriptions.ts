/**
 * What a path says about itself in `hub/api/list` (protocol.md section 15): passed in the settings of `post` and
 * `stream`, next to `access`. hub-service before descriptions ignores these fields.
 */
export interface Described {
  title?: string
  description: string
  inputSchema?: Record<string, unknown>
  outputSchema?: Record<string, unknown>
  annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean; idempotentHint?: boolean; openWorldHint?: boolean }
}
// Typed, not `satisfies`: schema literals would widen to `type: string`, which ApiSettings' JSONSchema doesn't take
export type Descriptions = { post: Record<string, Described>; stream: Record<string, Described> }

const notification = {
  type: 'object',
  description: 'One notification, as apns2 takes it',
  properties: {
    token: { type: 'string', description: 'Device token from the app, hex' },
    type: { type: 'string', description: 'apns-push-type', enum: ['alert', 'background', 'voip', 'complication', 'fileprovider', 'mdm', 'location', 'liveactivity', 'pushtotalk'] },
    alert: {
      description: 'Alert text, or a title, subtitle and body',
      anyOf: [
        { type: 'string' },
        { type: 'object', properties: { title: { type: 'string' }, subtitle: { type: 'string' }, body: { type: 'string' } }, required: ['title', 'body'] },
      ],
    },
    badge: { type: 'integer', minimum: 0, description: 'App icon badge count' },
    expiration: { type: ['integer', 'string'], description: 'When APNs stops trying: Unix seconds or a date' },
    sound: { type: ['string', 'object'], description: 'Sound name, or a critical alert sound' },
    category: { type: 'string' },
    data: { type: 'object', description: 'Custom keys the app reads' },
    contentAvailable: { type: 'boolean', description: 'Wakes the app in the background' },
    priority: { type: 'integer', enum: [1, 5, 10] },
    topic: { type: 'string', description: 'Bundle id; the key\'s defaultTopic when absent' },
    collapseId: { type: 'string' },
    threadId: { type: 'string' },
    aps: { type: 'object', description: 'Extra aps keys' },
    mutableContent: { type: 'boolean', description: 'Lets a notification service extension change it' },
  },
  required: ['token'],
}
const target = {
  type: 'string',
  description: 'Key name from keys.json and environment: "<name>/prod" or "<name>/dev" (sandbox)',
  pattern: '^.+/(prod|dev)$',
}

export const descriptions: Descriptions = {
  post: {
    'apns/send': {
      title: 'Send a push notification',
      description:
        'Sends one push notification through Apple Push Notification service with the signing key named in `service`. Fails with "notification service not found" when there is no such key. Needs a grant of apns/send.',
      inputSchema: { type: 'object', properties: { service: target, body: notification }, required: ['service', 'body'] },
      annotations: { openWorldHint: true },
    },
    'apns/send/many': {
      title: 'Send push notifications',
      description:
        'Sends several push notifications with one signing key and answers one result per notification, in order: sent, or the reason APNs refused it (e.g. BadDeviceToken, Unregistered). A device token that appears twice gets the first notification only, and DuplicateToken for the others. Fails with "notification service not found" when there is no such key. Needs a grant of apns/send/many.',
      inputSchema: { type: 'object', properties: { service: target, body: { type: 'array', items: notification } }, required: ['service', 'body'] },
      outputSchema: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            token: { type: 'string', description: 'The device token' },
            sent: { type: 'boolean', description: 'APNs accepted the notification' },
            reason: { type: 'string', description: 'Why it wasn\'t sent: APNs\' reason, a connection error, or DuplicateToken' },
            status: { type: 'integer', description: 'APNs\' HTTP status, when it answered' },
          },
          required: ['token', 'sent'],
        },
      },
      annotations: { openWorldHint: true },
    },
  },
  stream: {},
}
