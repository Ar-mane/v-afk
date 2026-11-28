# V-AFK

<p align="center">
  <img src="screenshots/banner.png" alt="V-AFK Banner" width="100%" />
</p>

V-AFK is a small Windows app that keeps your game session from going AFK: it plays short movement patterns (W, A, S, D and jump) that you write yourself.

Get V-AFK in one click:

<p align="center">
  <a href="https://github.com/Ar-mane/v-afk/releases/latest/download/v-afk.exe">
    <img src="https://img.shields.io/badge/Download-v--afk.exe-ff4655?style=for-the-badge&logo=windows&logoColor=white" alt="Download v-afk.exe" />
  </a>
</p>

<p align="center">
  <a href="https://github.com/Ar-mane/v-afk/releases/latest/download/v-afk.exe">Direct EXE link</a>
  •
  <a href="https://github.com/Ar-mane/v-afk/releases/latest">Latest release notes</a>
  •
  <a href="https://github.com/Ar-mane/v-afk/releases">All releases</a>
</p>

> Tip: Verify SHA256 from release notes before running the executable.

## Screenshots

<p align="center">
  <img src="screenshots/idle.png" alt="V-AFK paused" width="320" />
  &nbsp;&nbsp;
  <img src="screenshots/active.png" alt="V-AFK running" width="320" />
</p>

## How it works

Press **Start**, switch to your game, and V-AFK plays one of your enabled scenarios, rests 5 seconds, then plays another one at random. The window stays on top while it runs.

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

## Development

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

The release workflow fails if the tag and the version differ. Each release contains:

- The Windows executable.
- Its SHA256 checksum.
- VirusTotal links in the release notes when available.

Windows SmartScreen can warn about the executable because it is not code-signed yet.

## Contributing

Contributions are welcome: bug fixes, UX polish, and CI improvements.
