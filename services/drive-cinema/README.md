# Drive Cinema backend

The host signs in with Google and browses the configured folder in the studio. Viewers use a temporary movie link delivered through the existing party connection. They do not receive Google access or refresh tokens. The browser video element receives byte ranges and feeds the existing studio rack and curved screen.

## Configure once

Run on Node 22 or build the included Dockerfile with this directory as its build context. Use one backend instance. Sessions and media links live in memory and expire after eight hours or a restart. No guest receives Drive credentials.

| Setting | Value |
| --- | --- |
| `GOOGLE_CLIENT_ID` | The existing Google OAuth Web application Client ID |
| `GOOGLE_CLIENT_SECRET` | The replacement client secret from Google, installed through the backend's secret settings |
| `GOOGLE_HOST_EMAIL` | The Google account allowed to make movie streams |
| `GOOGLE_DRIVE_FOLDER_ID` | The ID after `/folders/` in the Drive folder URL |
| `DRIVE_CINEMA_PUBLIC_URL` | The backend's HTTPS origin |
| `GAME_ORIGIN` | `https://bbgshah.github.io` by default |
| `PORT` | `8080` by default |

1. Enable Google Drive API. Add `https://www.googleapis.com/auth/drive.readonly` under Google Auth Platform → Data Access. If the consent screen is in Testing, add the host Google account as a test user. Google grants read access to the signed-in account. The backend lists and serves only downloadable video files directly inside the configured folder.
2. Add `<backend HTTPS origin>/oauth/callback` to the OAuth Web client’s **Authorized redirect URIs**. Use the backend's actual HTTPS address. The credentials JSON stays out of the repository and game build.
3. Start the service with `node services/drive-cinema/server.mjs` from the repo root, or deploy the Docker image. Verify `/health`.
4. Set `VITE_DRIVE_CINEMA_URL` to the backend's HTTPS origin at game build time. A tracked `.env.production` can supply this public URL for GitHub Pages. The menu is hidden when the URL is absent.
5. In the game, the party host opens **Drive movies** on the right studio monitor, connects Google Drive, selects a title, then presses **Play** and **Transmit**. Guest browsers that block autoplay show the usual **Tap Play** prompt. Use an H.264/AAC MP4 to start. Supported formats depend on the player's browser.

The game caps the party at six. Media access uses an expiring bearer link sent to connected party members. Keep the link inside the party. Loading another movie or unloading Drive media invalidates the previous stream. The server intentionally does not log OAuth tokens or stream URLs. If hosting behind a load balancer, exclude these URLs from access logs and use request timeouts suitable for video playback.

Run the backend tests with `node --test services/drive-cinema/server.test.mjs`.
