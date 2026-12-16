# Steam Replay Studio

[Open the editor](https://skattered.github.io/better-steam-replay/)

Create a PNG from a public Steam Replay, or customize the included fictional sample. No account on this site, build process, proxy, or API key is needed.

## Import a Replay

1. Go to [Steam Replay](https://store.steampowered.com/replay/), pick a year, and copy the public link from Share. The editor decodes `s.team/y26/<code>` and other Replay years locally. It also accepts Steam’s intermediate `accountshortcode` URL and full Store links with `/replay/<id>/<year>` or `/yearinreview/<id>/<year>`.
2. Paste the link and choose **Open Steam API**. Steam blocks direct cross-origin reads. The button opens Steam's public GetUserYearInReview endpoint in another tab.
3. Select all and copy the JSON from that tab. Paste it into the editor and choose **Generate recap**. You can also paste the JSON by itself.
4. Scroll through the story or choose **Skip to card**. Change the theme, enter an optional name, edit game labels, or hide sections. **Download PNG** saves the preview at 1600 pixels wide. Devices that support sharing files also get a native share button.

The story loads library artwork for up to five titles directly from Steam’s image CDN by app ID. Those image requests omit credentials and the page referrer. If artwork is missing, the story still works. The external Steam link sends the Steam ID and year to Steam when opened. The pasted data stays in memory and the app does not write to browser storage. Reload to clear it. The PNG includes the visible stats and optional name, without the original JSON or account ID.

## Run locally

From the repository root, with Python 3.8 or newer and a modern browser, run

```sh
python3 -m http.server 8793 --bind 127.0.0.1 --directory docs
```

Visit [http://127.0.0.1:8793/](http://127.0.0.1:8793/). The server only serves the static files. This is also the **Better Steam Replay** entry in Project Launcher.

## Development

- Run `node --test` with Node.js 22 or newer. Tests use synthetic inputs. Keep personal Replay files outside this repository.
- `docs/replay.mjs` validates the URL and reads Steam's response. Annual, game and monthly hours use reported seconds, rounded to one decimal on the card. The detail tables show hours, minutes and seconds. The game count uses unique app IDs across the summary and detailed games. The ranking uses only games with exact seconds. Steam's platform fields use hundredths of a percent. Controls and VR are excluded from the platform list.
- `docs/card.mjs` draws the preview and PNG on the same canvas. `docs/app.mjs` handles the controls, details, and local title lookup.
- Steam supplies app IDs. The bundled compressed index contains game, demo and application names from [Austrum-lab/steam-appdb](https://github.com/Austrum-lab/steam-appdb). Refresh it manually with `node scripts/catalog.mjs` and commit the resulting file. Browsers load the same index regardless of the games played. Missing entries fall back to editable app IDs.
- GitHub Pages publishes `/docs` from `main`. Push changes to that directory to deploy. No secrets, environment variables or backend services are used.
- Pages caches each URL separately for up to ten minutes. When changing the importer, bump the `?v=` number together in `index.html`, `app.mjs`, and `card.mjs` so browsers fetch the new modules together.

The sunset illustration was generated for this project. Inter and Jersey 10 are served locally under the SIL Open Font License. License files are in `docs/assets`. Steam Replay Studio is an independent tool unaffiliated with Valve.
