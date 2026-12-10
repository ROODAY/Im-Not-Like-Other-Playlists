<div align="center">

<img src="public/logo.svg" alt="" width="96" height="96">

# I'm Not Like Other Playlists!

**Find out which songs in a Spotify playlist are already in your other playlists.**

[![Deploy](https://github.com/ROODAY/Im-Not-Like-Other-Playlists/actions/workflows/nextjs.yml/badge.svg)](https://github.com/ROODAY/Im-Not-Like-Other-Playlists/actions/workflows/nextjs.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[**Open the app →**](https://rooday.com/Im-Not-Like-Other-Playlists/)

</div>

---

If you like every playlist to have its own identity, it's surprisingly hard to tell whether a song
you're adding is already sitting in three other playlists. Pick a playlist, pick what to compare it
against, and this app lists every song that isn't unique, along with where else it appears.

## Features

- **Cross-playlist duplicates.** See which songs in a playlist also appear in any of your other
  playlists, with links to each one.
- **Same song, different release.** "Same song" mode matches by ISRC, so it catches the same
  recording on an album, a single and a compilation. "Exact track" mode matches only the identical
  Spotify track.
- **Repeats within a playlist.** Songs added to the same playlist more than once are flagged too.
- **Overlap summary.** See which playlists share the most songs with the one you're checking.
- **Fast on repeat visits.** Track lists are cached in your browser and only re-fetched when a
  playlist actually changes.
- **Read-only and private.** The app can only read your playlists, never change them. Everything
  runs in your browser; there is no backend.

## Getting started

1. Open **https://rooday.com/Im-Not-Like-Other-Playlists/**.
2. Log in with Spotify.
3. Choose the playlist you want to keep unique, choose the playlists to compare it against, and hit
   **Find duplicates**.

### "I can't log in"

Spotify limits hobby apps (the *Personal* tier) to the owner plus five users added by hand. If
you're not one of them, you can use the app through your own free Spotify developer app instead
(requires Spotify Premium):

1. Create an app in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard/create)
   and tick **Web API**.
2. Add the redirect URI shown under **"Can't log in? Use your own Spotify app"** on the login screen.
   For the hosted site that's `https://rooday.com/Im-Not-Like-Other-Playlists/`.
3. Paste your app's **Client ID** into that same section and log in.

The Client ID is stored only in your browser. No client secret is needed, because the app uses the
[PKCE authorization flow](https://developer.spotify.com/documentation/web-api/tutorials/code-pkce-flow).

## How it works

| Piece | Details |
| --- | --- |
| Auth | Spotify OAuth with PKCE via [`@spotify/web-api-ts-sdk`](https://github.com/spotify/spotify-web-api-ts-sdk). Scopes: `playlist-read-private`, `playlist-read-collaborative`. |
| Data | `GET /me/playlists` and `GET /playlists/{id}/items`, requesting only the fields the app uses. After the first page, the remaining pages are fetched in parallel with a concurrency cap, honoring `Retry-After` on rate limits. |
| Caching | Track lists are stored in IndexedDB keyed by each playlist's `snapshot_id`, so unchanged playlists cost zero requests. The playlist list is shown from cache immediately and refreshed in the background. |
| Matching | Pure functions in [`src/lib/compare.ts`](src/lib/compare.ts): by Spotify track ID, or by ISRC in "Same song" mode. |
| UI | [Next.js](https://nextjs.org/) 14 (App Router, static export) and [MUI](https://mui.com/), following [Spotify's design guidelines](https://developer.spotify.com/documentation/design) for attribution, artwork and links back to Spotify. |
| Hosting | GitHub Pages, deployed by [GitHub Actions](.github/workflows/nextjs.yml) on every push to `main`. |

## Development

**Prerequisites:** Node.js 18.17+ and a Spotify account with Premium (required for the Web API's
Personal tier).

```bash
git clone https://github.com/ROODAY/Im-Not-Like-Other-Playlists.git
cd Im-Not-Like-Other-Playlists
npm install
npm run dev
```

Then open **http://127.0.0.1:3000**. Use `127.0.0.1`, not `localhost`: Spotify no longer accepts
`localhost` redirect URIs.

To log in locally with your own Spotify app, either add `http://127.0.0.1:3000` as a redirect URI on
your app and use the "Use your own Spotify app" option, or change `SPOTIFY_CLIENT_ID` in
[`next.config.js`](next.config.js).

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server on port 3000 |
| `npm run build` | Build the static site into `out/` |
| `npm run lint` | Run ESLint (also runs as part of `build`) |

### Project structure

```
src/
├── app/                 # Next.js App Router entry: page, layout, theme, favicon
├── components/          # PlaylistPicker, Results, ClientIdSettings, Spotify attribution
└── lib/
    ├── spotify.ts       # SDK setup, rate-limit retries, paginated fetching
    ├── library.ts       # Playlists/tracks: normalization and IndexedDB caching
    ├── db.ts            # Small IndexedDB wrapper
    └── compare.ts       # Duplicate matching
```

## Contributing

Issues and pull requests are welcome. For anything bigger than a small fix, please open an issue
first to talk it through. Before opening a PR, make sure `npm run build` passes.

## Acknowledgements

Playlist, track and artwork data come from Spotify via the
[Spotify Web API](https://developer.spotify.com/documentation/web-api). This project is not
affiliated with, sponsored by or endorsed by Spotify. Spotify is a trademark of Spotify AB.

## License

[MIT](LICENSE) © Rudhra Raveendran. The Spotify logo and all Spotify content are not covered by this
license and remain the property of Spotify AB.
