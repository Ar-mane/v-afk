<p align="center">
  <img src="screenshots/banner.png" alt="V-AFK: step away, stay in the game" width="100%" />
</p>

<p align="center">
  <b>Step away. Stay in the game.</b><br />
  A tiny Windows app that plays your own W A S D and jump patterns, so idle game sessions don't get kicked for being AFK.
</p>

<p align="center">
  <a href="https://github.com/Ar-mane/v-afk/releases/latest/download/v-afk.exe">
    <img src="https://img.shields.io/badge/Download-v--afk.exe-ff4655?style=for-the-badge&logo=windows&logoColor=white" alt="Download v-afk.exe" />
  </a>
</p>

<p align="center">
  <a href="https://github.com/Ar-mane/v-afk/releases/latest">Release notes</a>
  •
  <a href="https://github.com/Ar-mane/v-afk/releases">All releases</a>
  •
  <a href="#build-from-source">Build from source</a>
</p>

## Features

- **Your own scenarios.** Write movement patterns as plain text, switch them on and off, and V-AFK picks one at random each round.
- **Looks human.** Real key holds, rests between rounds, and no back-to-back repeats.
- **Tiny and portable.** One ~2 MB exe, no installer, nothing running in the background once closed.
- **Safe by design.** No network access, no game memory reading: it only presses keys, like you would. Text fields lock while it runs so it can't type into them.

## Screenshots

<p align="center">
  <img src="screenshots/idle.png" alt="V-AFK paused" width="260" />
  &nbsp;
  <img src="screenshots/active.png" alt="V-AFK running" width="260" />
  &nbsp;
  <img src="screenshots/scenarios.png" alt="Scenario inventory" width="260" />
</p>

## How it works

Press **Start**, switch to your game, and V-AFK plays one of your enabled scenarios, rests 5 seconds, then plays another one. The window stays on top while it runs.

Scenarios are strings typed in the **Scenarios** panel (the list icon in the title bar). Each character lasts half a second:

| Character | Action |
| --- | --- |
| `W` `A` `S` `D` | Hold that key. Repeats merge into one longer hold: `AAAA` holds A for 2 s. |
| space (shown as `␣`) | Jump. Every space is its own jump. |
| `.` | Do nothing. |

Example: `AAAAWW␣␣DDDD..S` moves left, forward, jumps twice, moves right, waits, then steps back.

Scenarios are saved in `%APPDATA%\com.armane.vafk\scenarios.json`.

## Requirements

- Windows 10 or 11.
- The [WebView2 runtime](https://developer.microsoft.com/microsoft-edge/webview2/), already installed on Windows 11 and on almost every Windows 10 machine.

## Verify your download

Each release lists the exe's SHA256 checksum and, when available, VirusTotal links. To check the checksum in PowerShell:

```powershell
Get-FileHash .\V-AFK.exe -Algorithm SHA256
```

Windows SmartScreen may warn about the exe because it isn't code-signed yet.

## Build from source

The app is [Tauri 2](https://tauri.app): a Rust backend and a plain HTML/CSS/JS UI (no framework, no bundler).

```
ui/                 index.html, style.css, core.js (backend bridge), main.js, scenarios.js
src-tauri/src/      main.rs (window + commands), bot.rs (input engine), scenarios.rs (inventory)
.github/workflows/  ci.yml (every push and PR), release.yml (tags)
```

You need [Rust](https://rustup.rs), Node 22 and pnpm.

```bash
pnpm install       # once, installs the Tauri CLI
pnpm dev           # run with live reload of ui/ (devtools: Ctrl+Shift+I)
pnpm build         # release exe -> src-tauri/target/release/v-afk.exe
pnpm bundle        # NSIS installer (also installs WebView2 when missing)
```

Opening `ui/index.html` through any static server runs a fake backend, so the UI can be worked on in a normal browser (`?demo` starts it running).

Checks run by CI, from `src-tauri/`:

```bash
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
```

The previous C++/ImGui version is kept under the `v1-imgui` tag.

## Releases

1. Bump `version` in `src-tauri/Cargo.toml` (it is the only place the version lives).
2. Merge to `master`, then push a matching tag, for example `git tag v2.0.0 && git push origin v2.0.0`.

The release workflow fails if the tag and the version differ. It publishes the exe with its SHA256 checksum and VirusTotal links.

The logo source is [`src-tauri/icons/logo.svg`](src-tauri/icons/logo.svg). After changing it, regenerate the icons with `pnpm tauri icon` from a 1024 px PNG export, then touch `src-tauri/build.rs` before `pnpm build` so the new icon gets embedded in the exe.

## Contributing

Contributions are welcome: bug fixes, UX polish, and CI improvements.
