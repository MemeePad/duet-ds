# Duet DS

**An installable Nintendo DS emulator for the browser, with cloud saves across all your devices.**

Emulator saves are normally tied to a single device. For long games like Pokémon titles and Pokémon romhacks, switching between a phone on the go and a PC at home means moving save files around by hand.

Duet keeps your progress the same on every device. It runs as a web app that can be added to the home screen or desktop, and it plays fully offline. Saves are stored on the device first, then reconciled with a private GitHub repository when a connection is available.

There's no backend and no account system. The app is a set of static files hosted on GitHub Pages, and all data stays between the browser and the user's own repository.

## How it works

**The emulator** is [DeSmuME](https://desmume.org/) compiled to WebAssembly. Duet runs it inside a touch-first interface: the screens stack when the phone is upright and sit side by side when it's turned, and the on-screen controls are big enough to play on a small screen. Keyboards and controllers (DualShock, DualSense and other standard pads) work too.

**The library** is a shelf of your cartridges, showing the icon built into each game. Add a `.nds` file once and it uploads in the background while you're already playing. Your other devices then download it from the shelf.

**Saves** are written to the device the moment the game saves, then synced the way Git does it. Duet checks the version on GitHub before uploading, so it never overwrites anything blindly. If two devices changed the same save while one was offline, it asks which one to keep. While a game is writing, the emulator speeds up so saving doesn't drag.

**Pairing** gets your other devices connected without typing anything. A connected device shows a QR code. You scan it with your phone, enter a 6-digit code, and the phone is connected. The connection is encrypted inside the link itself and never goes through a server.

There's also fast-forward, fullscreen and a pop-out window on desktop.

## Getting started

### 1. Open Duet

Go to **[memeepad.github.io/duet-ds](https://memeepad.github.io/duet-ds/)** on each device you want to play on.

To use it like an app, add it to the home screen: **Share → Add to Home Screen** in Safari, or **⋮ → Add to Home screen** in Chrome. On a PC, use the install icon in the address bar.

### 2. Create a repository for your saves

Duet stores your cartridges and saves in a repository on your own GitHub account. Keep it **private**.

1. Create a new **private** repository and tick **Add a README** so it isn't empty.
2. Create a [fine-grained token](https://github.com/settings/personal-access-tokens/new). Under **Repository access**, choose **Only select repositories** and pick your saves repository. Under **Repository permissions → Contents**, choose **Read and write**.
3. In Duet, click **Connect GitHub**, enter the repository as `username/repository` and paste the token.

You only do this on your first device.

### 3. Pair your other devices

Typing a long token on a phone is a pain, so you don't have to:

1. On the device that's already connected, open **GitHub connected → Pair a device**. A QR code and a 6-digit code appear.
2. Scan the QR code with your other device's camera, or use **Copy link** and open the link there.
3. Enter the 6-digit code. That's it.

The connection travels inside the link itself, encrypted with the code. Nothing is sent to a server along the way. If you ever lose a device, pair a new one from one that still works, or create a new token. Your saves stay in the repository either way.

## Playing

Add a `.nds` file with **Add cartridge**. You can start playing straight away while Duet uploads the game to your saves repository in the background. On your other device, pick the game from the shelf and it downloads.

Save inside the game as usual, then wait for **Synced to GitHub** before you switch devices. If two devices changed the same save, Duet asks which one to keep.

Each game gets its own folder in the saves repository:

```text
cartridges/<game name>--<sha256>/
  cartridge.json
  the ROM (split into 8 MiB parts if it's large)
  save.dsv
duet-cartridge-names.json
```

## Hosting your own copy

Duet can also run from your own GitHub Pages:

1. Fork this repository.
2. In your fork, go to **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**, pick the `main` branch and the `/docs` folder, then click **Save**.
4. After a minute your copy is live at `https://<your-username>.github.io/duet-ds/`.

It can also run locally with [Node.js](https://nodejs.org/):

```bash
node serve.mjs
```

Then open http://127.0.0.1:4786, or double-click `Start-Duet.cmd` on Windows. A local copy is only reachable from that computer.

## Project layout

```text
docs/          the whole app: plain HTML, CSS and JavaScript, no framework or build step
docs/core/     the DeSmuME emulator compiled to WebAssembly
docs/lib/      QR code generator
serve.mjs      small local server
```

## Limitations

- How well a game runs depends on the game and the device.
- Clearing the browser's site data removes the connection and any progress that hasn't synced yet. Pair the device again to reconnect.

## Credits

The emulator core is [DeSmuME](https://desmume.org/), using the WebAssembly build from [NotImplementedLife/desmume-wasm](https://github.com/NotImplementedLife/desmume-wasm). Its source code is in `docs/core/source.zip`. QR codes are made with [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase (MIT).

Duet is licensed under the GNU GPL v2 or later. See [LICENSE](LICENSE).

Nintendo DS is a trademark of Nintendo. This project isn't affiliated with Nintendo in any way.
