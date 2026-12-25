# Changelog

Versions follow [Semantic Versioning](https://semver.org).

## [0.2.0] - 2026-12-25

### Added

- A new top bar. Each page has its own menu with live numbers, one menu turns into the next, and it works by mouse, touch and keyboard. On phones the pages are in a bar at the bottom.
- A search window (Ctrl K or ⌘ K) that finds any person, page or command.
- Overview: the number of people built from blocks, and everyone standing in one line you can drag, walk through with the arrow keys, or jump along by how recently they opened HUSS.
- People: cards or table, and previous and next on an open person, with the list following along.

### Changed

- A new look and layout for every page, with charts made of blocks. Animated with Motion and Anime.js, and still when the computer asks for less motion.
- On tablets and phones a person opens in a sheet you can pull down.
- Download counts are remembered for three minutes, so refreshing does not use up GitHub's 60 requests an hour. When they are used up, the page says when it works again.

### Fixed

- "Open now" no longer drops to 0 after a few minutes on the page.
- "Yesterday" and "2 days ago" count days on the calendar, not blocks of 24 hours.
- Back no longer opens a person again after you closed them.
- With more than 1,000 accounts the page says what it counted, and nobody seems to hide their status who does not.
- A lost connection is called that, instead of "Something went wrong".
- A search sorted another way can be put back to the best match.
- Signing out and in again no longer loads everyone twice.
- The keyboard focus is no longer lost after "Try again", and Alt with an arrow key goes back again on the chart.
- Counts above 999 are written with a comma everywhere.
- Signing in with another account while the first is still being checked no longer leaves the page loading forever.

## [0.1.1] - 2026-12-25

### Changed

- Connected to the HUSS Firebase project, so the sign-in page replaces the setup page.

## [0.1.0] - 2026-12-25

### Added

- Overview: the people who opened HUSS most recently standing as their own characters, who is active, sign-ups over time and downloads by version.
- People: search, filters, sorting and a page for each person.
- Downloads: every version with its date, size and download count from GitHub.
- Sign-in with Google or email, open only to accounts listed in the `admins` collection.
- Publishing to GitHub Pages after the checks pass.
