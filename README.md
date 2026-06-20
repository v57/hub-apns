<h1>
  <img alt="Containerization logo" src="./icon.png" width="70" valign="middle">
  &nbsp;Apple Push Notifications
</h1>

> Made for [Hub](https://hub.v57.dev)

Apple Push Notifications service allows you to easily add push notifications flow without adding a all dependencies to your server, so it can stay lightweight. 

Run from multiple machines or multiple processes for better performance and uptime

Use Hub Launcher to easily scale it up, increasing number of running processes. As Bun/js/ts is a single core process

## Storing keys

Place keys for your apps under `keys.json` in format `Key[]`
```ts
interface Key { 
  name: string
  defaultTopic: string
  team: string
  keyId: string
  signingKey: string
}

```

## Send single push notification

```ts
const request: SendRequest
await service.send('apns/send', request)
```
## Send multiple push notifications
```ts
const request: SendRequest[]
await service.send('apns/send/many', request)
```
## Types

```ts
interface SendRequest {
  service: string
  body: Notification
}
interface SendManyRequest {
  service: string
  body: Notification[]
}
interface Notificaion {
  token: string
  type?: PushType
  alert?: string | { title: string, subtitle?: string, body: string }
  badge?: number
  expiration?: number | Date
  sound?: string | CriticalAlertSoundPayload
  category?: string
  data?: Record<string, unknown>
  contentAvailable?: boolean
  priority?: Priority
  topic?: string
  collapseId?: string
  threadId?: string
  aps?: Record<string, unknown>
  mutableContent?: boolean
}

```
