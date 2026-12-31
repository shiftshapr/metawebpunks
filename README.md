# metawebpunks.com

The Metaweb Punks site, on the estate stack (the same pattern as desirableproperties.org): a small Next.js app.

- **The public site is plain HTML** in `public/` (home, `/songs/` daily song pads, `/request/`), served as is.
  `skills/song-make/build_pads.py` in shiftshapr/music writes the pads into `public/songs/`.
- **The home page has its own look**, drawn from the Running w/Bulls cover: `public/home.css` and
  `public/assets/home/`. The other pages use `public/styles.css`. Tilts, torn edges and worn type are on purpose.
- **The app** (`src/`) adds sign-in (Web3Auth through Gov Hub), `/admin/`, support tickets (song requests
  arrive as tickets), new-song emails (broadcast) and beta flags.

| Branch | Box | Address | PM2 process | Port |
|---|---|---|---|---|
| `staging` | #2 | https://staging.metawebpunks.xyz | `metawebpunks-staging` | 3032 |
| `main` | #1 | https://metawebpunks.com (metawebpunks.xyz redirects) | `metawebpunks` | 3031 |

Setup, environment, deploys and the Hermes API: [docs/ESTATE.md](docs/ESTATE.md).

```bash
npm ci
npm run dev        # http://localhost:3000 (static pages work without a database)
npm test
```

Every change under `src/` or `public/` needs an entry in `changelog.json` (estate-changelog/v1, checked in CI).
