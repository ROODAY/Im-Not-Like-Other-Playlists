/** @type {import('next').NextConfig} */
const { PHASE_DEVELOPMENT_SERVER } = require('next/constants')

const SPOTIFY_CLIENT_ID = '775e8b1bd8f341fe97593357e4cdf480'

module.exports = (phase) => {
    const dev = phase === PHASE_DEVELOPMENT_SERVER
    const basePath = dev ? '' : '/Im-Not-Like-Other-Playlists'

    return {
        env: {
            SPOTIFY_CLIENT_ID,
            // Spotify rejects "localhost" redirect URIs; loopback IPs are allowed. Open the dev server at this address.
            REDIRECT_TARGET: dev ? 'http://127.0.0.1:3000' : 'https://rooday.com/Im-Not-Like-Other-Playlists/',
            BASE_PATH: basePath,
        },
        ...(dev ? {} : { output: 'export', basePath }),
        images: { unoptimized: true },
    }
}
