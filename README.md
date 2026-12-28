<img src="app/logo.svg" width="96" alt="Shemai, a white cat">

# Shemai

A cozy personal organizer for your Mac. Plan your day, look after your habits, track sleep, water and mood, keep notes, and arrange it all the way you like. Shemai, the white cat, keeps you company.

Everything stays on your computer. There is no account, no cloud and no AI.

## Install

You need a Mac with macOS 14 or newer.

**[Download Shemai and watch how to install it](https://zkarim28.github.io/shemai.html)**, or follow these steps:

1. Download [Shemai.dmg](https://github.com/zkarim28/shemai/releases/latest/download/Shemai.dmg). This link always gives the newest version.
2. Open it and drag **Shemai** into **Applications**.
3. Open Shemai from Applications. The first time, macOS will say it can't check the app, because Shemai isn't registered with Apple (that costs $99 a year). Click **Done** (not **Move to Trash**), open **System Settings > Privacy & Security**, scroll down and click **Open Anyway**. Click **Open Anyway** again, then use Touch ID or your password.
4. Click **Clean up installer** when Shemai offers. It ejects the installer disk and moves `Shemai.dmg` to the Trash; if macOS asks about your Downloads folder, click **Allow**. You can also do it by hand in Finder. Shemai doesn't need the installer again, even for updates.

You only do this once.

## Updating

When there's a new version, an **Update** button appears in Shemai's sidebar. Click it and she downloads the update, restarts, and carries on where you were. You can also look yourself in Settings, or turn the automatic check off there.

Checking for updates is the only time the app goes online. It asks GitHub for the newest version number and sends nothing about you. Every update is signed, and Shemai refuses one that isn't genuine.

## Where your things are saved

In a folder called `Shemai` in your home folder, as ordinary files you can open yourself:

    Shemai/
      Settings/   your name, theme and dashboard
      Planner/    to-dos and calendar
      Habits/     habits, challenges, medals
      Goals/      goals, life balance, weekly check-ins
      Life/       people, books, money, lists, countdowns
      Journal/    one file per day: water, sleep, mood and more
      Notes/      your notes, as Markdown
      Backups/    a copy from each of the last 14 days you used it
      Trash/      notes you deleted

To move to another Mac, copy that folder. Updating or deleting the app never touches it.

## Ask for a change

Click **Request a change** in Settings, or [open a request here](https://github.com/zkarim28/shemai/issues/new/choose).

## Use it in a browser instead

With [Node.js](https://nodejs.org) installed, download the code and double-click **Start Shemai**. It uses the same folder as the app, so you can switch between them. Browser copies don't update themselves.

## For developers

`npm run dev` serves the page with no build step, and `npm test` runs the tests. Set `SHEMAI_DIR` to use a different data folder while testing. To build the Mac app you need [Rust](https://rustup.rs): run `npm install`, then `npm run app`. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how it fits together and how to publish a version.

Built with Tauri, Preact, htm, Lucide icons, and the Fredoka and Figtree typefaces. Their licenses are in [THIRD_PARTY.md](THIRD_PARTY.md).

## License

Shemai is open source under the [MIT License](LICENSE). The bundled fonts, icons and libraries keep their own licenses.
