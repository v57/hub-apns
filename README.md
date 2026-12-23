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
const request: SendManyRequest
const results: { token: string; sent: boolean; reason?: string; status?: number }[] = await service.send('apns/send/many', request)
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

## Service reference

### What it does

hub-apns sends push notifications to Apple devices through Apple Push Notification service (APNs). It keeps the APNs
signing keys of your apps, so your servers and other services call `apns/send` on the hub instead of holding the keys
and an HTTP/2 client themselves. Each key in `keys.json` gives two targets: `<name>/prod` (APNs production) and
`<name>/dev` (the APNs sandbox, for development builds). The service is stateless: run several copies on one or more
machines and the hub splits the calls between them.

### Installing it on a Hub

**From the launcher.** The launcher's app catalogue ([hub-store](https://github.com/v57/hub-store) `apps.json`) lists
it as **Apple Push Notifications** (`v57/apns`, repository `v57/hub-apns`). An owner installs it in the Hub app:
**Launcher**, **Get More**, then **Get** (see the Hub app guide's
[Launcher](https://github.com/v57/hub-app/blob/main/docs/Launcher.md) page). The launcher on the hub's machine clones
the repository into its `apps/` folder (`~/Hub/Launcher/apps/hub-apns` when it was started with the
[`hub`](https://github.com/v57/hub) CLI), runs `bun install --production --frozen-lockfile` and starts it with `bun .`.
**Instances** in the app's details runs more copies.

**By hand**, on any machine that reaches the hub:

```sh
git clone https://github.com/v57/hub-apns.git && cd hub-apns
bun install
HUB=ws://127.0.0.1:1997 bun .
```

Configuration:

| Name | Kind | What |
| --- | --- | --- |
| `HUB` | environment | The hub's address. A bare number is a port on this machine. Default `1997`. |
| `keys.json` | file in the working directory | The APNs keys, `Key[]` as in [Storing keys](#storing-keys). Secret. Read once at start: restart the service after changing it. |
| `auth` | file in the working directory | The service's own key, created on the first run. Keep it: the hub approves the service by this key. |

Each key needs `name` (your label), `team` (the Team ID), `keyId` (the key's ID), `signingKey` (the text of the `.p8`
key file from your Apple developer account) and `defaultTopic` (the app's bundle id, used when a notification has no
`topic`). `keys.json` is a file, not an environment value, so the launcher's **Environment values** and **Secret
keys** can't supply it: put it in the app's folder on the hub's machine. Without it the service still starts, logs
`keys.json file not found`, and every send fails with `notification service not found`. `keys.json` and `auth` are
gitignored. The hub-service SDK reads a few more variables (device key, instance name); see the
[hub-service README](https://github.com/v57/hub-service).

**Hosting approval.** When the service connects, it asks the hub to post `apns/send` and `apns/send/many`. The hub
routes no calls to it until an owner allows that: the Hub app lists the paths as **Needs approval** on **Services**
and the request on **Requests**, where **Allow** approves exactly those paths for the service's key. The owner call
behind it is `hub/host/update { key, allow: [paths] }`. A service whose key is an owner's needs no approval.

### APIs

The descriptions come from `descriptions.ts`, which the service sends to the hub; `hub/api/list` returns them (the Hub
protocol, `Docs/Devices/protocol.md` section 15 in the Hub workspace).

| Path | Kind | Title | Takes | Returns |
| --- | --- | --- | --- | --- |
| `apns/send` | post | Send a push notification | `{ service, body: Notification }` | nothing |
| `apns/send/many` | post | Send push notifications | `{ service, body: Notification[] }` | one `{ token, sent, reason?, status? }` per notification, in order |

- `service` is a target, `"<name>/prod"` or `"<name>/dev"`, where `<name>` is a key's `name` in `keys.json`.
- `Notification` is what the `apns2` package takes: `token` (the device token, hex; required) plus optional `type`
  (`alert`, `background`, `voip`, `liveactivity`, ...), `alert` (text, or `{ title, subtitle?, body }`), `badge`,
  `sound`, `category`, `data` (custom keys), `contentAvailable`, `mutableContent`, `priority` (1, 5 or 10), `topic`,
  `collapseId`, `threadId`, `expiration` and `aps` (extra `aps` keys). See [Types](#types).
- `apns/send/many` sends the first notification only when a device token appears twice (the others answer
  `sent: false, reason: "DuplicateToken"`), and answers `[]` for an empty list.
- Both fail with `notification service not found` when no key has that target, also when the key misses a field (the
  service logs which one at start). For `apns/send`, a refusal from APNs
  (for example a bad device token) comes back as the call's error. `apns/send/many` answers each refusal in that
  notification's result (one without an answer for 10 seconds is a failure too): `sent: false` with APNs' `reason` (`BadDeviceToken`, `Unregistered`, ...) and HTTP `status`,
  or the connection error's message. Drop tokens that answer `Unregistered`.

### Permissions

Both paths are guarded by a permission of their own path (`access.ts`): before the handler runs, the service asks the
hub with `hub/grant/check` whether the caller holds a grant of `apns/send` (or `apns/send/many`).

| Caller | `apns/send`, `apns/send/many` |
| --- | --- |
| Anonymous (no key) | refused, `unauthorized` |
| A key or device without a grant | refused, `forbidden` |
| An owner of the hub | allowed |
| A caller an owner granted the path (or a prefix of it) | allowed |

This holds on every hub. On a `default-deny` hub (every new hub starts in it) the hub also refuses ungranted callers
before the call reaches the service; on an older `default-allow` hub the service's own check is what stops them. The
Hub app shows the permission as **Send notifications**.

To let a backend server send pushes, an owner adds a grant (Hub protocol section 6):

```
hub/grant/add { "subject": { "key": "<the server's public key>" }, "object": { "prefix": "apns/" } }
```

`subject` may also be `{ "device": "<device id>" }`, `{ "group": "<group>" }` or `{ "everyone": true }`; `object` may
be `{ "path": "apns/send" }` for one path. In the Hub app, the same is **Grant** on a device's **Access** list. The
check reads grants, so give access with a grant.

### Testing

```sh
bun install
bun test
```

- `access.test.ts` checks that every path `index.ts` registers is guarded, and that anonymous and ungranted callers are
  refused while owners and granted callers pass (the hub's grant check is stubbed).
- `descriptions.test.ts` checks that every registered path and kind is described, and that the schemas stay in the
  subset hub-service accepts (hub-service `docs/api-descriptions.md`).
- `keys.test.ts` checks that a key in `keys.json` with a missing field is left out and named.
- `send.test.ts` checks `apns/send/many`'s results with a stubbed client: refusals, repeated tokens, connection errors.

No test talks to APNs. To try a real send, put a key in `keys.json`, run the service against a local hub, approve it,
and call `apns/send` with a `<name>/dev` target and a device token from a development build.
