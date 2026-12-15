# Code signing policy

Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org).

## What gets signed

Only `V-AFK.exe` and `V-AFK-setup.exe`, built by the [release workflow](.github/workflows/release.yml) on GitHub Actions directly from the source code in this repository. Nothing built on a personal machine is ever signed.

Every release is approved by hand before it is signed.

## Team roles

- Committers and reviewers: [Ar-mane](https://github.com/Ar-mane)
- Approvers: [Ar-mane](https://github.com/Ar-mane)

Changes proposed by anyone else, for example through pull requests, are reviewed before they are merged. All team members use multi-factor authentication on GitHub and SignPath.

## Privacy policy

This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it.

V-AFK makes no network connections. When the Microsoft WebView2 runtime is missing, the installer downloads it from Microsoft, which is covered by the [Microsoft privacy statement](https://www.microsoft.com/privacy/privacystatement).
