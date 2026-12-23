# PeerTube image routing

The source is `list.json` from `proxy16/config.json`'s `peertubesListLink`.
The server lifecycle procedure lives in the ops repository under
`docs/server-lifecycle/runbook.md`, especially section D (double archive).

## Registry rules

- `swarms[id].list` contains the original server names.
- `swarms[id].archived: false` leaves their image URLs unchanged.
- `swarms[id].archived: [archiveId, ...]` refers to entries in `archive`.
  Their `host` fields supply the destinations; no archive hostname is hardcoded
  in the image handlers.
- An entry with `archiveDouble: true` is a rename of the same server with its
  images still on disk. It takes precedence over regular archive entries.
  Within each kind, the registry order is preserved.
- Further rotations are followed to the final host. Missing archive references
  are skipped; cycles do not produce routes.
- `testnet` swarms are separated from mainnet. `online` and `upload` do not
  define image migration: an archived swarm can still have an online original.

For example, the registry can direct both `peertube600` and `peertube601` to
`peertube602`, and `peertube700` to `peertube701`. Ordinary rotation retires the
old server onto its archive; the new upload server does not inherit those images
merely because it reuses the same VM or IP.

## Proxy and frontend contract

`GET /peertubeserversList` retains `data.archivedPeertubeServers` as an array of
host strings. `self.peertube.getArchivedServers()` still obtains it from
`peertube.info().instances`, selecting instances with `archived` set by the
legacy swarm conversion. That flat array cannot describe individual migrations.

The additive `data.peertubeServers` field carries the original public registry
(`archive`, `swarms`, and its other metadata). Legacy conversion copies server
objects so its runtime flags do not alter this registry. Localnodes returns the
same additional field from its downloaded or cached full registry; its existing
`archivedPeertubeServers` calculation is preserved.

`Api.getPeertubeserversList()` uses `PeertubeServers.imageHosts()` to build
`window.project_config.peertubeImageServers`, a map from original hosts to final
image hosts. `replaceArchiveInImage`, the standalone miniapp SDK's
`manageBastyonImageSrc`, and embedded video templates consume this map.
Miniapps receive it through the existing `appinfo.project` response. The SDK
contains its own small host replacement because it loads as a standalone file.

Only the hostname of an HTTP(S) or protocol-relative URL is replaced. Paths,
queries, fragments and ports are retained; occurrences of a server name inside
another hostname or URL path/query are not routing instructions. Existing
non-PeerTube legacy URL corrections remain in both image handlers.

## Bootstrap and rollout

`npm run build:proxy16` downloads the build's offline `peertube-servers.json`.
`minimize.js` derives bootstrap image routes from that file with the same parser.
These routes work before the proxy request completes, offline, and with an
older proxy that only supplies the flat array. A failed request preserves the
current routes; a complete registry replaces them, including an empty registry.

Deploy the updated frontend and restart updated proxies to expose the new
registry field. An older proxy cannot communicate later migrations; clients
using it retain the routes included in their frontend build.

Verification: `node --test tests/peertube-images.test.js`, the PeerTube and
info-fetch suites in `tests/localnode`, `npm run build:proxy16`, and the frontend
build.
