<img src="app/logo.svg" width="96" alt="Shemai, a white cat">

# Shemai

A cozy personal organizer for your Mac. Plan your day, look after your habits, track sleep, water and mood, keep notes, and arrange it all the way you like. Shemai, the white cat, keeps you company.

Everything stays on your computer. There is no account, no cloud and no AI.

## Start it

1. Install [Node.js](https://nodejs.org) (the LTS version) if you don't have it.
2. Download this project: **Code > Download ZIP**, then unzip it.
3. Double-click **Start Shemai**. Your browser opens the organizer.

Keep the small window that appears open while you use Shemai. Close it to stop.

If macOS blocks the file the first time, open System Settings > Privacy & Security, scroll down and choose **Open Anyway**. You can also open Terminal in the project folder and run `npm start`.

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

## Updating

For now, download the project again and replace the old copy. Your data lives in its own folder, so it stays put. A one-click update is planned with the Mac app.

## Ask for a change

Open an issue on this repository and describe what you'd like.

## For developers

No build step and no packages to install. `npm run dev` starts the server, `npm test` runs the tests. Set `SHEMAI_DIR` to use a different data folder while testing. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how to add a widget.

Built with Preact, htm, Lucide icons, and the Fredoka and Figtree typefaces. Their licenses are in [THIRD_PARTY.md](THIRD_PARTY.md).

## License

Shemai is open source under the [MIT License](LICENSE). The bundled fonts, icons and libraries keep their own licenses.
