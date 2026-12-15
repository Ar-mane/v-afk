<p align="center">
  <img src="screenshots/banner.png" alt="V-AFK: step away, stay in the game" width="100%" />
</p>

<p align="center">
  <b>Step away. Stay in the game.</b><br />
  A tiny Windows app that plays your own W A S D and jump patterns, so idle game sessions don't get kicked for being AFK.
</p>

<p align="center">
  <a href="https://github.com/Ar-mane/v-afk/releases/latest/download/V-AFK-setup.exe">
    <img src="https://img.shields.io/badge/Download-installer-ff4655?style=for-the-badge&logo=windows&logoColor=white" alt="Download the V-AFK installer" />
  </a>
</p>

<p align="center">
  <a href="#install">winget</a>
  •
  <a href="https://github.com/Ar-mane/v-afk/releases/latest/download/V-AFK.exe">Portable exe</a>
  •
  <a href="https://github.com/Ar-mane/v-afk/releases/latest">What's new</a>
</p>

## Features

- **Your own scenarios.** Write movement patterns as plain text, switch them on and off, and V-AFK picks one at random each round.
- **Looks human.** Real key holds, rests between rounds, and no back-to-back repeats.
- **Tiny.** About 2 MB, installs in seconds without admin rights. Nothing keeps running once you close it.
- **Safe.** No internet access and no game memory reading: it only presses keys, like you would.

<p align="center">
  <img src="screenshots/idle.png" alt="V-AFK paused" width="260" />
  &nbsp;
  <img src="screenshots/active.png" alt="V-AFK running" width="260" />
  &nbsp;
  <img src="screenshots/scenarios.png" alt="Scenario inventory" width="260" />
</p>

## Install

Open a terminal and run:

```powershell
winget install Armane.VAFK
```

Or download the [installer](https://github.com/Ar-mane/v-afk/releases/latest/download/V-AFK-setup.exe) and open it. Either way you get a desktop shortcut and a Start menu entry, and you can uninstall it from **Settings → Apps**.

Don't want to install anything? Download the [portable exe](https://github.com/Ar-mane/v-afk/releases/latest/download/V-AFK.exe) and run it from anywhere.

V-AFK runs on Windows 10 and 11.

## How to use it

1. Press **Start**.
2. Switch to your game.
3. V-AFK plays one of your scenarios, rests 5 seconds, then plays another one, until you press **Stop**.

To write your own scenarios, open the **Scenarios** panel (the list icon at the top). Each character lasts half a second:

| Type | To |
| --- | --- |
| `W` `A` `S` `D` | Hold that key. `AAAA` holds A for 2 seconds. |
| space | Jump. |
| `.` | Wait. |

For example, `AAAAWW  DDDD..S` moves left, forward, jumps twice, moves right, waits, then steps back.

## Windows says the app is unsafe

That's expected: V-AFK isn't code-signed yet, so SmartScreen doesn't recognize it. Click **More info**, then **Run anyway**. Each release lists VirusTotal scan results if you want to double-check.

How releases get signed is described in the [code signing policy](CODE_SIGNING_POLICY.md).

## Feedback

Found a bug or have an idea? [Open an issue](https://github.com/Ar-mane/v-afk/issues).

Developers: see [DEVELOPMENT.md](DEVELOPMENT.md) to build V-AFK yourself.

V-AFK is free and open source under the [MIT license](LICENSE).
