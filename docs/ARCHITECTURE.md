# How Shemai is built

A small Node helper (`server/`) serves a page (`app/`) on this computer only and saves plain files to `~/Shemai`.
There are no dependencies to install and no build step: the browser runs the files in `app/` as they are.

The Mac app (`src-tauri/`, built with Tauri) shows the same `app/` files in its own window and answers the same `/api/` requests in Rust. Both sides share `server/files.json` and one folder format. `test/contract.test.mjs` sends identical requests to both and compares every answer and file, so change them together.

    app/main.js            navigation, save status
    app/lib/ui.js          html, hooks, shared controls (Frame, Btn, Modal, PawCheck, toast ...)
    app/lib/tiles.js       picking up, carrying and dropping dashboard tiles (springs)
    app/lib/bounce.js      squishy buttons, puffs, sparkles, and whether to animate at all
    app/lib/desktop.js     Mac app only: updates, saving before quitting
    app/lib/store.js       the only place that reads or writes data
    app/lib/derive.js      shared maths: what's planned, streaks, progress
    app/lib/dates.js       day keys and time helpers
    app/art/cat.js         Shemai, drawn in SVG
    app/css/base.css       themes (colour variables) and controls
    app/css/play.css       the bubbly layer: hover, press, page and dialog motion
    app/widgets/*.js       dashboard widgets, one file per group
    app/pages/*.js         full pages

UI is Preact + htm: ``html`<${Btn} onClick=${fn}>Save<//>` ``. Text children are escaped for you; never use `dangerouslySetInnerHTML` with anything a person typed.

## A widget

```js
export default [{
  id: 'water',            // permanent: it is saved in people's dashboards
  name: 'Water', about: 'One line for the Add widgets list.', icon: 'droplet',
  group: 'Body',          // Plan, Body, Mind, Life, Growth, Notes
  sizes: ['tall', 'small'], // first is the default. small 1x1, wide 2x1, tall 1x2, large 2x2
  many: false,            // true if several copies make sense
  View({ date, size, config, setConfig }) { return html`<${Frame} icon="droplet" title="Water" actions=${...}>...<//>`; },
  Setup({ config, setConfig }) { ... },   // optional, opened from Customize
}];
```

`date` is the day being viewed and is often not today. Read and write that day.
One cell is about 270 x 188 px, less the frame: roughly 235 x 118 usable for `small`, 235 x 322 for `tall`, 520 x 118 for `wide`, 520 x 322 for `large`.

## Data

Hooks: `useObject('settings')`, `useCollection('tasks')`, `useDay(date)`, `useDays([...])`, `useAllDays()`, `useNotes()`.
Changing something someone could regret (delete, clear) must offer undo: `remove(id); toast('Task deleted', { undo: () => restore(id) })`.
Records get `id`, `createdAt`, `updatedAt` automatically, and deletions are kept as marks. That is what will make phone sync possible later.

Days are local `YYYY-MM-DD` strings, times are `HH:MM` 24-hour strings. Show times with `fmtTime(t, settings.h24)`.

**Collections**

| name | record |
|---|---|
| tasks | `title, date\|null, time\|null, minutes, category, done: ISO\|null, notes` |
| events | `title, date, start\|null, end\|null, allDay, category, notes, repeat: null\|{freq:'daily'\|'weekly'\|'monthly'\|'yearly', days:[0-6], until}, skip:[date]` |
| habits | `name, icon, area, days:[0-6] (empty = every day), startDate, archived` |
| challenges | `key, title, icon, days, startDate, doneDates:[date], finishedAt\|null` |
| counters | `name, icon, startDate, best, resets:[date]` ("days without") |
| medals | `id = key, key, earnedAt` |
| goals | `title, area, why, due\|null, steps:[{id,title,done}], done: ISO\|null` |
| balance | `id = 'YYYY-MM', scores:{area:1-10}` |
| checkins | `id = week start date, energy, stress, meTime (1-5), word, win` |
| people | `name, every (days), last: date\|null, birthday: 'MM-DD'\|null, touches:[date]` |
| books | `title, author, pages, page, status:'reading'\|'want'\|'done', finishedAt` |
| money | `date, amount, label, category, kind:'out'\|'in'` |
| lists | `name, icon, items:[{id,text,done}]` |
| countdowns | `title, date, icon, yearly` |

**A day** (`useDay`): `water` glasses, `sleep:{bed,wake,minutes}`, `mood` 1-5, `moodNote`, `energy` 1-5, `steps`, `workouts:[{name,minutes,at}]`, `meals:{breakfast,lunch,dinner,snack}`, `vitamins:{id:true}`, `habits:{id:true}`, `doneEvents:[eventId]`, `gratitude:[text]`, `journal` text, `pages`, `focusMinutes`, `focusSessions`, `breaths` minutes, `noSpend` bool, `sidequest:{id,done}`, `cycle:{flow,symptoms}`, `selfcare:{id:true}`.

Some fields carry extras: `meals` also has `veggies`, `protein`, `homeCooked`; `counters` has `firstStart`; `books` has `pickedAt`; a day has `gentle`, `basics`, `bookPages`, `focusLast`; settings has `focusTimer`, `vitamins`, `selfcare`, `workoutGuide`, `currency`, `calendarView`.

`money.amount` is a decimal such as 12.5; add amounts with `sumUnits` from `mind-cents.js`. Change a book's page with `turnPages` from `mind-books.js`, so the day's page count stays right.

Personal targets live in settings: `goalOf('waterGoal' | 'sleepGoal' | 'stepGoal' | 'readGoal' | 'focusGoal')`. Areas and categories come from `derive.js`.

## Look and voice

- Every colour is a variable from `base.css` (`--ink`, `--ink-2`, `--ink-3`, `--accent`, `--accent-2`, `--surface-2`, `--line`, `--good`, `--water`, `--c-work` with text `--c-ink` ...). There are three dark and three light themes; nothing may assume either. The `--c-*` colours are fills, never text.
- Headings and numbers use `var(--display)`; `.big` is for the one number that matters. Sizes come from the shared classes. Nothing below .75rem.
- Shemai is the personality: paws, naps, fish, yarn, bells. Put one charming idea in a widget, not five, and keep the rest calm.
- Plain, warm, short words. Sentence case. Buttons say what they do. Never scold: a missed day is fine. No exclamation marks, no emoji, no em dashes.
- Motion is bouncy but short. Put it under `[data-motion='lively']` in CSS and check `isCalm()` in scripts: people can turn it off, and by default Shemai follows the Mac's Reduce Motion setting. Moving parts use `scale`, `rotate` and `translate`, because `transform` on a tile belongs to `tiles.js`.
- Everything works by keyboard, icon-only buttons have a `label`, dragging always has a button alternative.
- New CSS goes in your group's file with your group's class prefix. Use `@container widget (...)` for widget width changes.
- Health features only record what someone enters. No diagnoses, targets for weight or calories, or medical claims.

## Publishing a version

    node scripts/version.mjs 1.2.0
    git commit -am "Version 1.2.0" && git tag v1.2.0 && git push && git push --tags

The tag starts `.github/workflows/release.yml`. It runs the tests, builds one app for Apple silicon and Intel, signs the update and publishes a release with `latest.json` and `Shemai.dmg`, the file the website links to. The release stays a hidden draft until both are attached. Installed copies read `latest.json` and show the Update button.

Updates are signed with a private key that is not in this repository: GitHub holds it as the `TAURI_SIGNING_PRIVATE_KEY` secret and the owner keeps a backup. **If that key is lost, nobody who already has Shemai can be updated**, and they would have to download a new copy by hand.

The page has no access to Tauri's own commands. Anything native goes through the short list in `src-tauri/src/app.rs`. The `harness` build feature is for testing the app from the inside and must never be used for a release.
