# Direct Drive movies

Birthday Mansion streams movies directly from Google Drive. The party host browses the shared folder and chooses a movie. On **Transmit**, each browser opens the same Drive file and follows the host's playback controls. The playback URL is built from the Drive file ID, so it continues through the studio meters, surround routing and curved screen.

Audio tracks play through the same rack while the curved screen displays the track name and playback progress.

## One-time setup

1. Set the dedicated movie folder to **Anyone with the link → Viewer**. Leave downloading available to viewers. Put an H.264/AAC MP4 directly inside the folder for the first test. Anyone with the link can access the shared movies.
2. In Google Cloud, keep **Google Drive API** enabled. Restrict the browser API key to **Websites** `https://bbgshah.github.io/*` and **API restrictions → Google Drive API**. A browser key is visible in the shipped app and needs both restrictions.
3. In GitHub, open **Settings → Secrets and variables → Actions → Variables** and add the repository variable `DRIVE_BROWSER_API_KEY`. Run **Deploy to GitHub Pages** on `main` after saving it. For local development, set `VITE_DRIVE_API_KEY` in `.env.local` and include the local development origin in the key restrictions if needed.
4. As party host, open **Phone → Home** on floor B or use the right studio monitor and select **Drive movies → Load in Preview**. Press **Play**, then **Transmit**. Players whose browsers block autoplay may need to tap **Play** once.

The folder ID is fixed in [source.ts](../src/rooms/auditorium/drive/source.ts). The menu lists supported downloadable videos and audio files directly inside that folder. Change the ID only to use a different library. Google OAuth, Cloud Run, and server credentials are unnecessary in direct mode.

If Drive blocks the request, check whether an incognito browser can open the movie, confirm the key's site and API restrictions, and try a short MP4 first. Large files, Google download limits, and browser codec support can affect playback. An expired or restricted Drive link may require updating sharing at the file level.
