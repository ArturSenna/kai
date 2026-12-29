# Stremio Kai for Tizen

Stremio for Samsung Tizen TVs, including older models (2017 and newer, Tizen 3.0+) that can't
run the official Stremio app. It runs as a [TizenBrew](https://github.com/reisxd/TizenBrew)
app module and brings the [Stremio Kai](https://github.com/allecsc/Stremio-Kai) look and
features to Tizen, fully controlled with the Samsung remote.

> **This is a fork** of [ITzAkai/kai](https://github.com/ITzAkai/kai). To install it, enter
> `ArturSenna/kai` instead of `ITzAkai/kai` in step 5 below. What it adds:
>
> - **Portuguese (Brazil) subtitles** on every episode (Settings → Subtitle language), with generic
>   Portuguese and an optional second language as fallbacks. A subtitle or audio track picked by
>   hand is remembered for the rest of the series.
> - **Smart track selection**, after desktop Kai's Smart Track Selector: the preferred audio
>   language is picked, no subtitles come on when the audio is already in your language (only forced
>   ones), and signs/songs or commentary tracks are never picked.
> - **Audio tracks that really change**: Samsung's web player often keeps playing a file's first
>   track whatever is picked, so the app's helper on the TV hands it the same MKV/MP4 with the
>   wanted track put first. If the TV won't take that, its own switch is used in the way it does
>   work (to another track and back, once the film plays). Nothing is converted and no PC is needed.
>   After updating, restart the TV once (hold the power button) so the new helper is loaded.
> - **Built-in (MKV) subtitles** through [stremio-service](https://github.com/Stremio/stremio-service/releases)
>   on a PC: Samsung's player doesn't expose them, so the PC extracts them as text.
> - **ASS/SSA subtitles** drawn with their own fonts, colours and positions
>   ([JASSUB](https://github.com/ThaUnknown/jassub)), plain text where the TV can't run it; old
>   Windows-1252 `.srt` files keep their accents.
> - Sources whose only sound is **DTS or TrueHD** (silent on Samsung TVs) are marked and left for
>   last by Smart Choice.
> - **Subtitles tested against the file**: with stremio-service on a PC, add-on subtitles in your
>   languages are compared in the background with one of the file's built-in subtitle tracks, or
>   with a few minutes of its sound when it has none. The Subtitles menu marks the ones that are
>   in sync and the ones that aren't; one that is off by a fixed amount is shifted by itself, and a
>   subtitle the app picked gives way to one that fits (Settings → Test subtitle timing).
> - **Films read ahead on the TV**: file hosts slow down or drop a connection that stays open for a
>   whole film. The app's helper on the TV fetches the film in pieces over short connections, replaces
>   the slow ones before the picture stops, uses more of them (up to 8) on a host that gives each one
>   too little, and keeps up to 96 MB in memory (less on a TV that is short of it); the film no longer goes through the TV browser's disk cache. For direct links; can be
>   turned off in Settings → Player → Read the video ahead. The player's controls show how many
>   seconds are in hand, or why a video isn't read ahead. After updating, restart the TV once.
> - **A limit on source size** (Settings → Player → Largest source size): heavier sources wait behind
>   one line at the end of the list, and Smart Choice leaves them for last.
> - **A start without stops**: the first picture waits until 10 to 25 seconds of the video are in
>   (fewer on a fast host), with a count on screen. Play starts it at once.
> - **Subtitle tracks are kept from the TV's player** (MKV files read ahead): Samsung's players are
>   reported to stutter on files with 20 to 30 of them. The app's own subtitles are not affected.
> - **A player that stands still with film in hand** twice within a short time is started afresh in place,
>   under a second; if that doesn't hold, the video is opened again.
> - **A stream that still stops keeping up** is reopened where it was, without losing what was read
>   ahead, and the PC stops reading the
>   file for subtitles while the TV is short of data. Settings → Playback diagnostics shows how often
>   the last videos stalled, and whether the TV's player or the file host was behind it.

> **Unofficial.** Not affiliated with Stremio, Stremio Kai or Samsung. The app hosts no
> content: it only shows what the add-ons on **your** Stremio account provide.

![Stremio Kai home screen on a Samsung TV](docs/screenshots/home.jpg)

## Features

### A home screen built for the TV
Rotating hero banner with the title's logo, ratings, runtime and genres, and **Watch** /
**Details** one press away. Below it, every catalog from your Stremio add-ons as a row.

### See all, without dead ends
Every row ends in a **See all** tile that opens the whole catalog as a grid. More titles load
on their own as you scroll down, so you never hit the end of a list.

| Row end | Full catalog |
|---|---|
| ![See all tile at the end of a row](docs/screenshots/see-all-row.jpg) | ![Full catalog grid](docs/screenshots/see-all-grid.jpg) |

### Smart Choice
Press **Watch** and the app picks the best source and starts playing, no source list to scroll
through. It prefers direct (debrid) links, your add-ons' order, and files the TV plays well,
skipping Dolby Vision, REMUX and very high bitrates when there's anything else. If a source won't
start, it moves on to the next best one. **Sources** still shows the full list.

![Details page: Watch with Smart Choice, Sources, Trailer and Library](docs/screenshots/smart-choice.jpg)

### Phone remote
Use your phone as the remote, no app to install. Scan the QR code in **Settings → Phone remote**
and your phone's browser opens a remote with a D-pad, OK, Back and playback buttons, subtitle
sync and volume buttons, a **Now playing** card (poster, title and a progress bar you can drag
to jump anywhere), **Search on the TV** (type, or speak with your keyboard's 🎤: the TV jumps to Search
from any screen), and a text box that types straight into the TV's search or sign-in fields. A PIN shown on the TV keeps
others on your Wi-Fi out. It runs as a small TizenBrew service on the TV, nothing leaves your
home network.

| On your phone | On the TV (Settings) |
|---|---|
| <img src="docs/screenshots/phone-remote.jpg" alt="Phone remote page" width="300"> | ![QR code and PIN in Settings](docs/screenshots/phone-remote-qr.jpg) |

**Browse on the phone:** the **Browse** tab shows your Continue watching, New episodes and
Library as posters; tap one and it opens on the TV, ready on that episode.

<img src="docs/screenshots/phone-browse.jpg" alt="Browse tab on the phone" width="300">

### Search across all your add-ons
Results from every add-on that supports search, grouped by movies and series.

![Search results](docs/screenshots/search.jpg)

### Release calendar: anime, series and movies
A week at a time, day by day:
- **Anime:** every episode airing that day, including Chinese and Korean titles, with air
  time, episode and score.
- **Series:** new episodes from streaming services worldwide and US TV, with the network.
- **Movies:** the day each film becomes available to stream at home (with a free
  [TMDB](https://www.themoviedb.org/settings/api) key in Settings).

| Anime | Series |
|---|---|
| ![Anime calendar](docs/screenshots/calendar-anime.jpg) | ![Series calendar](docs/screenshots/calendar-series.jpg) |

### English and Arabic
The whole app in **English** or **Arabic** (Settings → Language / اللغة, or automatic from the
TV's language). Arabic switches to a right-to-left layout, while titles and synopses keep their
own direction.

| Home | Details |
|---|---|
| ![Arabic home screen](docs/screenshots/arabic-home.jpg) | ![Arabic details screen](docs/screenshots/arabic-details.jpg) |

### Profiles and settings
"Who's watching?" profiles, each on its own Stremio account, plus language, Smart Choice,
theme, subtitle and streaming-server settings, all usable with the remote.

![Settings](docs/screenshots/settings.jpg)

### Trailers and actor profiles
- **Trailer** on every film and series page plays the official trailer full screen. Back closes
  it, OK pauses, and left/right switch between trailers when there are several.
- Select anyone in the **cast** to open their profile: photo, age, birthplace, biography, and all
  their films and series, each one a press away.
- With a free [TMDB](https://www.themoviedb.org/settings/api) key in Settings, descriptions,
  titles and biographies appear **in Arabic** when the app is in Arabic (English when TMDB has
  no Arabic text).

![A trailer playing full screen](docs/screenshots/trailer.jpg)

### New episodes
A home-screen row with the episodes released in the last 7 days for the series in your library,
skipping the ones you've watched. Each opens straight on that episode.

![New episodes row](docs/screenshots/new-episodes.jpg)

### Watching
- **Skip intros automatically.** Intros and recaps are skipped on their own (IntroDB and
  AniSkip); at the credits the Up next card takes over. Settings → Skip intro can switch back to
  a button.
- **Watched markers.** Finished episodes get a ✓ and half-watched ones a progress bar.

![Episodes with watched markers](docs/screenshots/watched.jpg)

- **Up next.** Near the end of an episode (at the credits, when known) a card shows the next
  episode with a 10-second countdown: **Play now**, or **Cancel** / Back to stay.
- **Subtitle sync shortcut.** Subtitles out of time? While playing, press **Channel up/down**
  (or yellow/blue, or the phone remote's buttons) to move them later or earlier by 0.25 s. The
  setting is remembered for that episode or film.
- **Continue watching everywhere.** Progress syncs through your Stremio account: stop on the TV,
  carry on on your phone, PC or Fire TV, and the other way round. The TV refreshes the row when
  you come back to the home screen.

### Themes
Purple, gold, teal, red, blue or green: **Settings → Colour theme** recolours the whole app.

![Gold theme](docs/screenshots/theme-gold.jpg)

### And more
- **Search by actor.** With a TMDB key, search shows matching actors and directors first; each
  opens their profile.
- **In-app updater.** Settings shows the installed and newest version; one press updates.
- **Your Stremio account.** Sign in with a code (on your phone at link.stremio.com) or by email.
  Add-ons, library and "Continue watching" come from your account, and progress syncs back.
- **Ratings.** IMDb, TMDB, Rotten Tomatoes and an age rating on the banner and on every title's
  page, from the [Ratings Aggregator](https://stremio-addons.net/addons/ratings-aggregator) add-on:
  nothing to install, and it can be switched off in Settings. Metacritic, Letterboxd and Trakt too
  with a free [MDBList](https://mdblist.com) API key (Settings).
- **In Theaters.** A tag on posters, the banner and the details of films that are in cinemas and
  not out on streaming yet. Release dates come from TMDB when a key is set in Settings; without
  one, from Cinemeta and MDBList's public list of new digital releases.
- **Smart source list.** Direct (debrid) links first, filter by add-on, and 4K, HDR,
  Dolby Vision and REMUX tags.
- **Player.** Uses the TV's hardware player (H.264, HEVC, HDR10), skips intros and outros
  (IntroDB and AniSkip), automatic subtitles, next episode on the same source, and reconnects
  if a video stalls.
- **Built for the Samsung remote.** Arrows, OK, Return, play/pause, fast-forward/rewind,
  colour and channel keys, and Samsung's on-screen keyboard. No pointer needed.
- **Light enough for old Tizen.** Plain JavaScript compiled down for the old web engine on
  Tizen 3.0 (Chromium 47); no WebAssembly required.

## Requirements

- A Samsung TV running **Tizen 3.0 or newer** (2017 onwards). Tested on a 2017 UA65MU8500 (Tizen 3.0).
- **TizenBrew** on the TV (installation steps below).
- For playback, **one** of:
  - a **debrid** service (Real-Debrid, AllDebrid, etc.) in your Stremio add-ons: plays directly
    on the TV, no PC needed;
  - [stremio-service](https://github.com/Stremio/stremio-service/releases) running on a PC on
    the same network, for torrent streams. Tizen TVs can't run the torrent engine themselves.

## Installing on a Samsung TV

You need a PC on the same Wi-Fi as the TV for steps 1 to 3. After that, the TV works on its own.

### 1. Turn on Developer Mode

1. Find your PC's IP address (on Windows: open Command Prompt and run `ipconfig`; look for
   **IPv4 Address**, e.g. `192.168.1.20`). The TV and PC must be on the same network.
2. On the TV, press **Home** and open **Apps**.
3. On the Apps screen, type **1 2 3 4 5** with the remote's number keys (or the on-screen
   keypad on remotes without numbers).
4. In the **Developer Mode** window, switch **Developer mode** to **On**, enter your PC's IP
   address under **Host PC IP**, and select **OK**.
5. **Restart the TV**: hold the remote's power button until the TV turns off and back on,
   or unplug it for 30 seconds. Developer Mode only starts after a full restart.

### 2. Download TizenBrew Installer

TizenBrew Installer is a small desktop app that puts TizenBrew on the TV.

1. On the PC, open the
   [TizenBrew Installer releases page](https://github.com/reisxd/TizenBrewInstaller/releases/latest).
2. Under **Assets**, download the file for your computer:

   | Computer | File |
   |---|---|
   | Windows | `TizenBrewInstaller-win-x64.exe` |
   | Mac (Apple Silicon, M1 or newer) | `TizenBrewInstaller-macos-arm64` |
   | Mac (Intel) | `TizenBrewInstaller-macos-x64` |
   | Linux | `TizenBrewInstaller-linux-x64` |

   Ignore `TizenBrewInstaller.wgt`, which is the TV version.
3. Run it:
   - **Windows:** double-click the `.exe`. If Windows SmartScreen says it "protected your PC",
     click **More info → Run anyway** (the installer isn't signed by Microsoft). If the firewall
     asks, allow it on **Private networks**.
   - **Mac / Linux:** open Terminal in the download folder, run
     `chmod +x TizenBrewInstaller-*`, then run the file (e.g. `./TizenBrewInstaller-macos-arm64`).
     On a Mac, if it's blocked, allow it in **System Settings → Privacy & Security**.

### 3. Install TizenBrew with the installer

1. Find the **TV's IP address**: on the TV, go to **Settings → General → Network →
   Network Status → IP Settings** and note the **IP Address** (e.g. `192.168.1.35`).
2. In TizenBrew Installer, type the TV's IP into the **TV IP** box and click **Connect to TV**.
   - *"Could not connect to the SDB Daemon"* means the TV is off, the IP is wrong, or the TV
     wasn't restarted after step 1.
3. Click **Install TizenBrew**. It shows *Fetching package → Installing package →
   Package installed*.
   - **Tizen 7 or newer (2023+ TVs):** it shows **Resigning required**. Click
     **Sign in to Samsung Account**, sign in, and follow its steps so it can sign TizenBrew
     for your TV. Older TVs skip this.
4. **TizenBrew** now appears in the TV's **Apps**. You can close the installer.

See the [TizenBrew install guide](https://github.com/reisxd/TizenBrew/blob/main/docs/README.md)
for other install methods.

### 4. Point Developer Mode at the TV itself

TizenBrew needs this to run:

1. On the TV, open **Apps** and type **1 2 3 4 5** again.
2. Keep **Developer mode** **On**, change **Host PC IP** to **127.0.0.1**, and select **OK**.
3. Restart the TV again.

Leave Developer Mode on from now on, or TizenBrew won't open.

### 5. Add Stremio Kai

1. Open **TizenBrew** and go to **Module Manager → Add module**.
2. Choose **GitHub** (not NPM) and enter:
   ```
   ITzAkai/kai
   ```
3. **Stremio Kai** now appears in TizenBrew. Open it.

### 6. First launch

1. The setup asks for a **torrent server**. If you use debrid, choose **Skip**. For torrents,
   start [stremio-service](https://github.com/Stremio/stremio-service/releases) on a PC on the
   same network and choose **Scan network**.
2. Sign in to your Stremio account: go to **link.stremio.com** on your phone and enter the code
   shown on the TV, or sign in with email.
3. Your add-ons and library load from your account. Pick something and play.

**Updating:** open **Settings → Updates**. It shows your installed version and the newest one on
GitHub with what changed; **Check for update → Update now** installs it and reloads the app. The
app also checks once a day and tells you when there's something new.

![Updates in Settings](docs/screenshots/updates.jpg)

### Troubleshooting

- **TizenBrew won't open:** check that Developer Mode is still **On** with Host PC IP
  **127.0.0.1**. A TV firmware update or factory reset turns it off.
- **The installer can't find the TV:** make sure the Host PC IP in step 1 is the PC's current IP,
  the TV was restarted afterwards, and both are on the same network (not a guest network).
- **A video won't play:** try a debrid (direct) source, or check that stremio-service is
  running on the PC for torrent sources.

## Tizen integration

- Samsung **Return**, media, colour and channel keys, registered through the Tizen
  TVInputDevice API.
- Exits through the Tizen application API.
- Finds the TV's IP address (to scan the network for stremio-service) through Samsung's
  network API, with a WebRTC fallback.
- Shows the TV model in Settings through Samsung's product info API.
- Updates through TizenBrew.

## Known limitations

- **Audio track switching** reopens the video at the same spot (a few seconds), and works on MKV
  and MP4 files. For other formats (HLS, AVI) it is up to the TV, which may ignore it.
- The AI enhancements of the PC version of Stremio Kai (SVP, VapourSynth, Anime4K) are not
  included: TVs can't run them.

## Building

Needs Node.js.

```
npm install
npm run build
```

The built app is written to `dist/`, which TizenBrew loads (`appPath` in `package.json`).

## Credits

- [Stremio Kai](https://github.com/allecsc/Stremio-Kai) by allecsc: the original design and features.
- [Stremio Kai Timeworn](https://github.com/creachec/Stremio-Kai-Timeworn) by binhoc: the
  lightweight TV build this Tizen version is based on.
- [TizenBrew](https://github.com/reisxd/TizenBrew) by reisxd: runs this app on Samsung TVs.
- [Stremio](https://www.stremio.com/).

## License

[GPL-3.0](LICENSE), the same as the projects it is based on.
