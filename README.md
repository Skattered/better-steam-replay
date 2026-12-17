# Steam Replay Studio

Turn a public Steam Replay into an interactive year in review and a customizable PNG. Cloudflare serves the editor under `/steamreplay/` and relays public Steam data. The [GitHub Pages version](https://skattered.github.io/better-steam-replay/) supports manual import while it remains enabled.

## Import a Replay

1. Open [Steam Replay](https://store.steampowered.com/replay/), choose a year, and copy a public link from Share. Both short `s.team` links and full Steam Store Replay URLs work.
2. Paste the link and select **Load Replay**. For manual import, open the Steam API link, copy the whole JSON response, paste it into the editor and select **Generate recap**. You can also paste JSON without a link.
3. Scroll through the story or choose **Skip to card**. Customize the theme, player name, game labels and visible sections. Download the 1600-pixel-wide PNG or share it on supported devices.

Only the Steam ID and year are sent to the same-origin Worker in a POST body. The Worker requests a single public Steam endpoint, streams the response back with caching disabled, and has no database or app-level logs. Automatic import is limited to 15 requests per minute per IP per Cloudflare location. Manual JSON is processed entirely in the browser.

The story loads game artwork directly from Steam’s image CDN by app ID. The mosaic can request art for every title. It waits until you open that chapter and limits concurrent requests. Those image requests omit credentials and the page referrer. If artwork is missing, the story still works. The external Steam link sends the Steam ID and year to Steam when opened. The pasted data stays in memory and the app does not write to browser storage. Reload to clear it. The PNG includes the visible stats and optional name, without the original JSON or account ID.

## Explore the year

Use the chapter picker next to **Steam Replay** to jump through the story. The race shows cumulative standings through each reported month. Pause it or scrub to a month. The monthly calendar shows each month’s top game. On the flow charts, select a month or highlight a band. The mosaic sizes tiles by seconds played. Select one for details and use **Download mosaic** for a separate PNG. Missing art uses a label, and demos may use artwork from a uniquely matching base title.

The story checks monthly totals against annual playtime before reconstructing exact time for additional titles. It skips the race, comeback and mosaic when coverage is incomplete. The photo finish compares adjacent ranks in the top 20 with at least an hour played and at most a 10% gap. The play style is a playful label based on first plays, short playtimes and return patterns. Demo time counts individually flagged titles.

The genre chart assigns a single approximate category per game so playtime only counts once. The optional offline lookup uses the [FronkonGames Steam Games Dataset](https://huggingface.co/datasets/FronkonGames/steam-games-dataset) and selected Steam tags. Unknown titles have a separate band. The games view uses actual monthly seconds. The platform chart uses Steam’s monthly percentages. To refresh the genre and artwork indexes, run `python3 scripts/genres.py /path/to/games.csv` with the catalog CSV. See the [source notice](docs/assets/genres-license.txt).

## Main story marathon

The story compares your playtime with a shuffled selection of 100 PC games. It skips matching Steam app IDs in your Replay and a few alternate editions. Each game uses the crowd-sourced average for the main story only. A partial game indicates a fraction of the estimated time, which may differ from actual story progress.

Completion times come from HowLongToBeat via [PlayMyData](https://doi.org/10.5281/zenodo.10797761) by Andrea D’Angelo, Claudio Di Sipio, Cristiano Politowski and Riccardo Rubei (2024), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We selected titles and main-story hours from the [PC table](https://huggingface.co/datasets/claudioDsi94/PlayMyData/blob/030c3f5f56b9458c9638b4b5f3c6f62e783a3d0e/all_games_PC.csv), removed duplicate editions and matched Steam IDs in `docs/main-stories.mjs`. The comparison runs locally without querying a completion-time service.

## Run locally

Use Node.js 24 with npm and a modern browser. From the repository root, run `npm ci` once to install the locked tools. Start the local Cloudflare runtime with the same command as **Better Steam Replay** in Project Launcher.

```sh
npm run dev
```

Open [http://127.0.0.1:8793/steamreplay/](http://127.0.0.1:8793/steamreplay/). No Cloudflare login is required. The preview reloads after edits in `docs/` and `worker/`. Reloading clears the current import. Use `npm run check` for tests and a Wrangler dry run without uploading.

## Publish to skatte.red

This is a separate Worker named `better-steam-replay`. The only [routes](https://developers.cloudflare.com/workers/configuration/routing/routes/) are `skatte.red/steamreplay` (redirect to the trailing slash) and `skatte.red/steamreplay/*`. Keep the existing hostname, DNS and homepage Worker in place. No custom domain takeover, account ID in source, or workers.dev site is needed.

1. Merge the PR into `main`. This makes the manual workflow available. Cloudflare never deploys on a push or pull request.
2. In Cloudflare, copy the **Account ID** for the account hosting `skatte.red`. Create a dedicated [API token for GitHub Actions](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/). Use **Edit Cloudflare Workers** as a starting point. Restrict account resources to that account and zone resources to `skatte.red`. The first deploy must be able to create a Worker, read the zone and write Workers routes. No DNS editing, KV, D1 or Pages deployment is needed. See [Worker permissions](https://developers.cloudflare.com/workers/authorization/workers/) for narrower ongoing access after the Worker exists.
3. Add two [repository Actions secrets](https://github.com/Skattered/better-steam-replay/settings/secrets/actions) named `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`. Never commit either value or use a Global API Key.
4. Open [Deploy Steam Replay](https://github.com/Skattered/better-steam-replay/actions/workflows/deploy.yml), choose **Run workflow**, select `main` and run it. The job runs the checks, deploys the Worker with its static assets, and verifies the production page, module and catalog, API validation and homepage. If verification fails after upload, inspect the active version in Cloudflare. Verification does not roll back a deployment.
5. Try a real link at [skatte.red/steamreplay/](https://skatte.red/steamreplay/) and confirm PNG export. Keep GitHub Pages available until this works. Retiring Pages later is a separate action.

To revert a release, roll back **better-steam-replay** in Cloudflare or revert the change in GitHub and run the workflow again. To remove the mount, remove only its two route entries in Cloudflare.

## Development

- Run `node --test` with Node.js 22 or newer. Tests use synthetic inputs. Keep personal Replay files outside this repository.
- `docs/replay.mjs` validates the URL and reads Steam's response. Annual, game and monthly hours use reported seconds, rounded to one decimal on the card. The detail tables show hours, minutes and seconds. The game count uses unique app IDs across the summary and detailed games. The ranking uses only games with exact seconds. Steam's platform fields use hundredths of a percent. Controls and VR are excluded from the platform list.
- `docs/card.mjs` draws the preview and PNG on the same canvas. `docs/app.mjs` handles the controls, details, and local title lookup.
- Steam supplies app IDs. The bundled compressed index contains game, demo and application names from [Austrum-lab/steam-appdb](https://github.com/Austrum-lab/steam-appdb). Refresh it manually with `node scripts/catalog.mjs` and commit the resulting file. Browsers load the same index regardless of the games played. Missing entries fall back to editable app IDs.
- GitHub Pages serves `/docs` from `main` while enabled. The Cloudflare build stages browser assets under `dist/steamreplay/` and enables automatic import there. The output is generated and ignored by Git.
- Pages caches each URL separately for up to ten minutes. When changing the importer, bump the `?v=` number together in `index.html`, `app.mjs`, and `card.mjs` so browsers fetch the new modules together.

The sunset illustration was generated for this project. Inter and Jersey 10 are served locally under the SIL Open Font License. License files are in `docs/assets`. Steam Replay Studio is an independent tool unaffiliated with Valve.
