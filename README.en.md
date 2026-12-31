# KEYDROP

An open-source Windows desktop client for batch downloading osu!mania beatmaps and finding practical PP-farm charts.

[中文说明](README.md)

## Features

- AlphaOsu recommendations with persistent username sessions.
- An offline curated 4K library with tier, mod, key count, pattern tags, and short practice notes.
- Native osu!mania search with key-count, star, BPM, status, and search-syntax filters.
- Stable and lazer workflows, including local ownership checks, saved .osz packages, and manual or automatic lazer import.
- Batch import from beatmap links, IDs, tables, or copied practice lists.
- Custom tags, annotations, offline snapshots, audio previews, and concurrent mirror downloads.
- An English / 中文 switch in the sidebar. Chinese remains the default and the choice is stored in local settings.

The language layer translates built-in labels, service messages, curated notes, and preset tags. User-created tags, notes, song titles, and third-party diagnostics remain unchanged.

## Requirements

- Windows 10 or 11, 64-bit
- Node.js 20 or newer for development
- osu! stable or osu!lazer is optional. The curated library works without a local client.

## Quick start

    git clone https://github.com/pharbitis/keydrop.git
    cd keydrop
    npm install
    npm run dev

For a production build, run npm start. To create a Windows portable directory, run npm run build:win and open release/win-unpacked/KEYDROP.exe.

## Testing

    npm run typecheck
    npm test

## Data and privacy

KEYDROP stores settings, download history, tags, and AlphaOsu session data locally. It does not require an osu! password or OAuth key. Network-backed recommendations and mirror downloads depend on the third-party services listed in the Chinese README.

## License

MIT. See LICENSE.
