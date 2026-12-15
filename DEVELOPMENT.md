# Development

V-AFK is a [Tauri 2](https://tauri.app) app: a Rust backend and a plain HTML/CSS/JS UI (no framework, no bundler).

```
ui/                 index.html, style.css, core.js (backend bridge), main.js, scenarios.js
src-tauri/src/      main.rs (window + commands), bot.rs (input engine), scenarios.rs (inventory)
packaging/winget/   winget manifest templates, filled in by the release workflow
.signpath/          SignPath artifact configurations used for code signing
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
- Code signing needs SignPath, set up as described below.

Each of these steps is skipped while its setup is missing.

To rebuild an existing release (for example one whose build failed), run the **Release** workflow manually from the Actions tab and enter its tag.

## Code signing

Releases are signed through [SignPath Foundation](https://signpath.org), free for open-source projects. The rules are in [CODE_SIGNING_POLICY.md](CODE_SIGNING_POLICY.md).

The release workflow signs twice, and each signing request waits (up to an hour) for you to approve it on SignPath:

1. The exe, before it is packed into the installer, so the installed app is signed too.
2. The installer.

One-time setup, after SignPath Foundation accepts the project:

1. In SignPath, create the project with the slug `v-afk`, link this GitHub repository as its trusted build system, and use the `release-signing` signing policy.
2. Add two artifact configurations, `exe` and `installer`, with the contents of [`.signpath/artifact-configurations/`](.signpath/artifact-configurations/).
3. In the repository settings on GitHub, add the `SIGNPATH_API_TOKEN` secret (a SignPath CI user token) and the `SIGNPATH_ORGANIZATION_ID` variable (under **Variables**, not **Secrets**).

`tauri bundle` normally writes the bundle type into the exe it packs, which would break a signature made earlier. The workflow writes that marker itself before signing, so the installer packs the signed exe unchanged.

## Logo

The source is [`src-tauri/icons/logo.svg`](src-tauri/icons/logo.svg). After changing it, regenerate the icons with `pnpm tauri icon` from a 1024 px PNG export, then touch `src-tauri/build.rs` before `pnpm build` so the new icon gets embedded in the exe.

The previous C++/ImGui version is kept under the `v1-imgui` tag.

## Contributing

Contributions are welcome: bug fixes, UX polish, and CI improvements.
