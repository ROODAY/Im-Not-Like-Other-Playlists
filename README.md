# I'm Not Like Other Playlists!

Pick one of your Spotify playlists and see which of its songs are already in your other playlists
(or repeated in the playlist itself). Live at https://rooday.com/Im-Not-Like-Other-Playlists/.

- Read-only: only the `playlist-read-private` and `playlist-read-collaborative` scopes are requested.
- Track lists are cached in IndexedDB per playlist `snapshot_id`, so unchanged playlists are never re-fetched.
- Built with Next.js (static export for GitHub Pages) and MUI, following
  [Spotify's design guidelines](https://developer.spotify.com/documentation/design).

## Access

The Spotify app is on the **Personal** Web API tier: the owner plus up to 5 users added under
*User Management* in the Spotify dashboard. Anyone else can create their own Spotify app and paste its
Client ID under "Use your own Spotify app" on the login screen.

## Development

```bash
npm install
npm run dev
```

Open **http://127.0.0.1:3000** (not `localhost`: Spotify rejects `localhost` redirect URIs, and
`http://127.0.0.1:3000` is the registered dev redirect URI).

`npm run build` produces the static site in `out/`; pushing to `main` deploys it via GitHub Actions.
