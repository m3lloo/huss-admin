# HUSS admin

[![Check and publish](https://github.com/m3lloo/huss-admin/actions/workflows/pages.yml/badge.svg)](https://github.com/m3lloo/huss-admin/actions/workflows/pages.yml)

A private, read-only dashboard for the [HUSS](https://github.com/m3lloo/huss) app: who joined, who is active, and how often each version is downloaded.

![The overview, with made-up people](docs/images/screenshot.png)

## What it shows, and what it never can

| Page | Shows |
| --- | --- |
| Overview | Everyone in one line, whoever opened HUSS last first, the numbers that matter, sign-ups per day, week or month, downloads by version |
| People | Name, username, character, status text, join date, last opened, number of friends, HUSS code |
| Downloads | Every version with its date, size and download count |

- **Downloads are counts, not people.** GitHub does not say who downloaded the app, and updates count too. Someone who installs HUSS but never signs up cannot be seen.
- **No email addresses.** The app does not store them where this site can read.
- **Never readable:** HUSSes, notes, photos, locations, couples' spaces, settings and push tokens. The Firestore rules refuse them, even to an admin.
- **People who hide their online status stay hidden.** Their last-opened time is never sent to this site, which shows "Not shared".

## Getting around

- **Top bar:** each page has its own menu. Point at it, tap the arrow, or open it with the keyboard. On a phone the pages are at the bottom.
- **Find anything:** <kbd>Ctrl</kbd> <kbd>K</kbd> (<kbd>⌘</kbd> <kbd>K</kbd> on a Mac) finds a person, a page or a command. So does <kbd>/</kbd>, except on the People page, where it goes to the search there.
- **The line of people:** drag it, use the arrow keys, or press a name under it to walk there. The bar at its foot shows where you are.
- **One person:** <kbd>←</kbd> and <kbd>→</kbd> go to the one before and after, and the list follows along. <kbd>Esc</kbd> closes. On a phone, pull the sheet down.
- **Addresses:** search, filters, sorting and period are in the address, so a view can be bookmarked. Cards or table is remembered in your browser.
- **How new the numbers are:** they are from the last refresh, "open now" included. The time beside the refresh button says when that was. On smaller windows it is in the account menu.

## Who can open it

The page itself is public, as on every free GitHub Pages site. The data is not: Firestore only answers accounts that have a document in the `admins` collection, and only the Firebase console can create one. The site cannot change or delete anything.

Every GitHub Pages site of one account shares the address `m3lloo.github.io`, and with it the saved sign-in. Only publish pages you trust there.

## Set it up (once)

1. **Web app.** [Firebase console](https://console.firebase.google.com/project/huss-b9e26/settings/general) > Project settings > Your apps > Add app > Web. Copy the `apiKey` it shows into `src/config.ts`. This key is not a secret: it only names the project.
2. **Allowed address.** Firebase console > Authentication > Settings > Authorized domains > add `m3lloo.github.io`. Needed for Google sign-in.
3. **Rules.** Publish the app's rules, which contain the admin permission since HUSS 1.5.0:
   ```
   cd ../Huss
   firebase login
   firebase deploy --only firestore:rules --project huss-b9e26
   ```
   App releases only do this by themselves when the app's repository has the `FIREBASE_DEPLOY_KEY` secret.
4. **Publish.** Create a public GitHub repository called `huss-admin` and push this folder to `main`. In the repository: Settings > Pages > Source > **GitHub Actions**. The first push ran before that was on, so start it once by hand: Actions > Check and publish > Run workflow. Every later push to `main` publishes by itself once the checks pass.
5. **Let yourself in.** Open `https://m3lloo.github.io/huss-admin/`, sign in, and copy the account ID it shows. Firebase console > Firestore > start a collection called `admins`, paste the ID as the document ID, save it empty, then choose Check again.

To remove an admin, delete their document in `admins`.

## Work on it

Needs Node.js 24, or 22.12 and newer in the 22 line.

| Command | Does |
| --- | --- |
| `npm install` | Installs the packages (once) |
| `npm run dev` | Starts the site at http://localhost:5173 |
| `npm test` | Unit tests |
| `npm run build` | Type check and production build in `dist/` |
| `npm run dev:emulator` | Runs against a Firebase on your own computer, see below |

**With made-up people:** open `http://localhost:5173/?sample`. Also `?sample=few`, `many`, `cut` (more accounts than are loaded), `busy` (many people online, the longest names), `empty`, `error`, `slow`, `signin` and `denied`, to see each state. None of this is in the published site.

**With the real rules and a local Firebase** (needs Java 21 or newer): run `firebase emulators:start --only auth,firestore --project demo-huss` in `../Huss`, then `npm run dev:emulator` here. Create an account and its `admins` document at http://127.0.0.1:4000.

The rules are tested in the app's repository, in `rules_test/admin.test.js`.

## Free limits

Firestore gives 50,000 free reads a day, shared with the app. Opening this site, or refreshing it, costs about two reads per person. It reloads only when you ask, or when you come back after five minutes. It loads the newest 1,000 accounts, and says so wherever that changes a number.

GitHub answers 60 requests an hour for one internet connection. The site remembers the download counts in your browser and asks again after three minutes at the earliest.

## Structure

React and TypeScript, built with Vite. Firebase Auth and Firestore are read straight from the browser, so there is no server. [Motion](https://motion.dev) moves the interface, [Anime.js](https://animejs.com) the blocks and the characters. Both stop when the computer is set to reduce motion.

- `src/screens`: the pages, the person panel and the screens before you are signed in
- `src/components`: the top bar and its menus, the search window, the line of people, numbers and charts made of blocks, and shared controls. Every Anime.js sequence is in `moves.ts`.
- `src/data`: Firebase, GitHub and the made-up people, behind one `Backend` interface
- `src/logic`: statistics, search, lists, the line of people and the block letters, without any interface code, with their tests
- `src/character`: the app's characters, copied unchanged from `huss-website/frontend/src/character`. When they change there, copy them again.
- `src/styles`: the HUSS design tokens and the page styles
