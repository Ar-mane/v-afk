# Development

V-AFK is a [Tauri 2](https://tauri.app) app: a Rust backend and a plain HTML/CSS/JS UI (no framework, no bundler).

```
ui/                 index.html, style.css, core.js (backend bridge), main.js, scenarios.js
src-tauri/src/      main.rs (window + commands), bot.rs (input engine), scenarios.rs (inventory)
packaging/winget/   winget manifest templates, filled in by the release workflow
.github/workflows/  ci.yml (every push and PR), release.yml (version tags)
```

Scenarios are saved in `%APPDATA%\com.armane.vafk\scenarios.json`.

## Build

You need [Rust](https://rustup.rs), Node 22 and pnpm.

```bash
pnpm install       # once, installs the Tauri CLI
pnpm dev           # run with live reload of ui/ (devtools: Ctrl+Shift+I)
pnpm build         # portable exe -> src-tauri/target/release/v-afk.exe
pnpm bundle        # also builds the installer -> src-tauri/target/release/bundle/nsis/
```

Opening `ui/index.html` through any static server runs a fake backend, so the UI can be worked on in a normal browser (`?demo` starts it running).

Checks run by CI, from `src-tauri/`:

```bash
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
```

## Releases

1. Bump `version` in `src-tauri/Cargo.toml` (it is the only place the version lives).
2. Merge to `master`, then push a matching tag, for example `git tag v2.0.0 && git push origin v2.0.0`. Creating the release on GitHub with a new tag works too, and `v` or `V` are both fine.

The release workflow fails if the tag and the version differ. It attaches `V-AFK-setup.exe` and the portable `V-AFK.exe` to the release with their SHA256 checksums and VirusTotal links, then opens a pull request on [winget-pkgs](https://github.com/microsoft/winget-pkgs) for the new version.

- VirusTotal needs a `VT_API_KEY` repository secret.
- winget needs a `WINGET_TOKEN` repository secret: a classic personal access token with the `public_repo` scope.

Either step is skipped when its secret is missing.

To rebuild an existing release (for example one whose build failed), run the **Release** workflow manually from the Actions tab and enter its tag.

## Logo

The source is [`src-tauri/icons/logo.svg`](src-tauri/icons/logo.svg). After changing it, regenerate the icons with `pnpm tauri icon` from a 1024 px PNG export, then touch `src-tauri/build.rs` before `pnpm build` so the new icon gets embedded in the exe.

The previous C++/ImGui version is kept under the `v1-imgui` tag.

## Contributing

Contributions are welcome: bug fixes, UX polish, and CI improvements.
