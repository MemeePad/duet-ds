# Duet DS

[![JavaScript](https://img.shields.io/badge/JavaScript-ES_Modules-F7DF1E)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules) [![WebAssembly](https://img.shields.io/badge/WebAssembly-DeSmuME-654FF0)](https://desmume.org/) [![PWA](https://img.shields.io/badge/PWA-Offline-5A0FC8)](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps) [![GitHub Pages](https://img.shields.io/badge/Hosted_on-GitHub_Pages-222222)](https://memeepad.github.io/duet-ds/) [![License: GPL v2](https://img.shields.io/badge/License-GPL_v2-blue)](LICENSE)

**An installable Nintendo DS emulator for the browser, with cloud saves across all your devices.**

Emulator saves are normally tied to a single device. For long games like Pokémon titles and Pokémon romhacks, switching between a phone on the go and a PC at home means moving save files around by hand.

Duet keeps your progress the same on every device. It runs as a web app that can be added to the home screen or desktop, and it plays fully offline. Saves are stored on the device first, then reconciled with a private GitHub repository when a connection is available.

There's no backend and no account system. The app is a set of static files hosted on GitHub Pages, and all data stays between the browser and the user's own repository.

<p align="center">
  <img src="screenshots/iphone-shelf.png" width="240" alt="Cartridge shelf on iPhone">
  <img src="screenshots/iphone-ingame.png" width="240" alt="In-game on iPhone with the controls at the bottom">
  <img src="screenshots/iphone-controls-middle.png" width="240" alt="In-game on iPhone with the controls between the screens">
</p>

## How it works

**Emulation** runs [DeSmuME](https://desmume.org/) compiled to WebAssembly, entirely in the browser. The layout adapts to the device: screens are stacked in portrait and side by side in landscape, with on-screen controls sized for touch. Keyboard (with rebindable keys) and standard controllers such as DualShock and DualSense are supported.

![Duet on PC with the screens side by side](screenshots/desktop-side-by-side.png)

**Library** shows cartridges on a shelf using each game's embedded icon. A `.nds` file added on one device is uploaded to the saves repository in the background and becomes available on the others.

**Saves** are written to IndexedDB as soon as the game saves, then pushed to GitHub. Uploads are checked against the file's current SHA, so a newer save is never overwritten. If two devices have diverged, Duet asks which version to keep. Emulation runs at 4× while the game is writing to shorten save times.

**Pairing** connects a new device with a QR code and a 6-digit code instead of entering the token manually.

Other features: 2× fast-forward, fullscreen, a pop-out window on desktop, offline support through a service worker, and three color themes.

![Fullscreen on PC with the buttons hidden](screenshots/desktop-fullscreen.png)

## Getting started

Duet can be used in three ways:

- **Hosted version.** Open the public build at [memeepad.github.io/duet-ds](https://memeepad.github.io/duet-ds/). Nothing to install; start at [step 1](#1-open-duet) below.
- **Your own GitHub Pages.** Fork the repository and publish it from your account. No build step or tools needed. See [Hosting your own copy](#hosting-your-own-copy).
- **Locally.** Run it on your own computer with Node.js. See [Running locally](#running-locally).

All three run the same app and use the same setup: a private repository for saves, and pairing for additional devices.

### 1. Open Duet

Open the app on each device you want to play on.

To use it like an app, add it to the home screen: **Share → Add to Home Screen** in Safari, or **⋮ → Add to Home screen** in Chrome. On a PC, use the install icon in the address bar.

### 2. Create a repository for your saves

Duet stores your cartridges and saves in a repository on your own GitHub account. Keep it **private**.

1. Create a new **private** repository and tick **Add a README** so it isn't empty.
2. Create a [fine-grained token](https://github.com/settings/personal-access-tokens/new). Under **Repository access**, choose **Only select repositories** and pick your saves repository. Under **Repository permissions → Contents**, choose **Read and write**.
3. In Duet, click **Connect GitHub**, enter the repository as `username/repository` and paste the token.

This is only needed on the first device.

### 3. Pair your other devices

Other devices are connected from one that's already set up, without entering the token again.

1. On the connected device, open **GitHub connected → Pair a device**.
2. Scan the QR code with the other device, or open the link from **Copy link** on it.
3. Enter the 6-digit code shown on the first device.

![Pairing a device with a QR code](screenshots/desktop-pair.png)

The pairing link contains the repository name and token, encrypted with AES-GCM using a key derived from the 6-digit code (PBKDF2). The data is stored in the URL fragment, which browsers never send to a server.

## Playing

Add a `.nds` file with **Add cartridge**. The game starts immediately while the upload runs in the background. On other devices, select it from the shelf to download it.

Save in-game as usual and wait for **Synced to GitHub** before switching devices.

Saves repository layout:

```text
cartridges/<game name>--<sha256>/
  cartridge.json
  rom, or 8 MiB parts for larger files
  save.dsv
duet-cartridge-names.json
```

## Hosting your own copy

To host Duet from your own GitHub Pages:

1. Fork this repository.
2. In your fork, go to **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**, pick the `main` branch and the `/docs` folder, then click **Save**.
4. The site is published at `https://<your-username>.github.io/duet-ds/`.

## Running locally

Requires [Node.js](https://nodejs.org/). No dependencies to install.

1. Download the repository (**Code → Download ZIP**) and extract it.
2. In that folder, run `node serve.mjs`, or double-click `Start-Duet.cmd` on Windows.
3. Open http://127.0.0.1:4786.

Keep the server running while you play. A local copy is only reachable from that computer.

## Project layout

```text
docs/          the whole app: plain HTML, CSS and JavaScript, no framework or build step
docs/core/     the DeSmuME emulator compiled to WebAssembly
docs/lib/      QR code generator
serve.mjs      small local server
```

## Limitations

- Performance depends on the game and the device.
- Clearing the browser's site data removes the connection and any unsynced progress. The device has to be paired again.

## Credits

The emulator core is [DeSmuME](https://desmume.org/), using the WebAssembly build from [NotImplementedLife/desmume-wasm](https://github.com/NotImplementedLife/desmume-wasm). Its source code is in `docs/core/source.zip`. QR codes are made with [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase (MIT).

Duet is licensed under the GNU GPL v2 or later. See [LICENSE](LICENSE).

Nintendo DS is a trademark of Nintendo. This project is not affiliated with Nintendo.
