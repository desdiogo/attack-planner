# CLAUDE.md — Attack Planner

Instructions for Claude (and any contributor) working on this repository. Read this file fully before writing code.

> "Attack Planner" is a working name. If it changes, update the fixed identifiers (section 1) in one commit.

## 1. What this project is

**Attack Planner** is a user script for the browser game **Tribal Wars**. It plans attacks from several villages so that they **arrive at one target at the same time**. The player picks the source villages, the troops are filled in from the game, and the player sets the target and the arrival time. The script shows, for each village, the **departure time with a countdown**. When it is time, the player clicks the row's link: the **rally point opens pre-filled**, and the player clicks **Attack** and **Confirm** on the game screen. **The script never sends, clicks or opens anything by itself.**

- Target: the Brazilian server (`tribalwars.com.br`). It must still work on any server/world.
- It will be submitted to the **official Script Library** for approval and tested on the beta world **ZZ1** (speed x8).
- Players will install it from the Script Library (hosted by the game). For testing on ZZ1 only, it is loaded from the quick bar:
  `javascript:$.getScript('https://cdn.jsdelivr.net/gh/desdiogo/attack-planner@main/script.js');`
- Sister project: [`scavenge-commander`](../scavenge-commander). Same author, same rules, same code style. When in doubt, do what it does.

### Fixed identifiers

| Item | Value |
|---|---|
| Script name | `Attack Planner` (file header, panel title, Script Library entry) |
| Panel element id / CSS prefix | `attack-planner` |
| `localStorage` key | `attackPlanner_v1` |
| World data cache key | `attackPlanner_world_<world>` |
| Log prefix | `[Attack Planner]` |
| Debug global | `window.AttackPlanner` (optional, the only global) |
| Repository | `desdiogo/attack-planner` |
| First version | `1.0.0` |

## 2. Repository layout

```
script.js           # THE deliverable — single file, no build step
README.md           # English README
README.pt-BR.md     # Portuguese (Brazil) README
CLAUDE.md           # this file
.gitignore          # IDE settings
```

- `script.js` is a single, self-contained, hand-written file. No bundler, no transpiler, no npm dependencies.
- Keep the README files in sync: any feature/usage change goes into **both** `README.md` and `README.pt-BR.md`.
## 3. Hard rules (approval requirements — never break these)

1. **Nothing automatic.** The script **never sends troops and never clicks**. No `setTimeout`/`setInterval`/event/observer may send, click, submit, open the rally point, open a tab or reload anything. Timers only update countdowns and notices.
2. **One action per click.** One click on a row's link opens **one** pre-filled rally point. There is no "send all" and no "open all".
3. **Alerts only alert.** Row highlight, panel banner and tab-title notice only inform. **No sound** (same decision as Scavenge Commander: Script Library rules forbid features that react to account events; a silent visual notice is the safe minimum).
4. **Rate limit.** At most ~5 requests per second. Put **at least 200 ms between any two requests** (page fetches included). All game requests go through **one shared request queue** that enforces this gap.
5. **World data at most once per hour.** `interface.php` (`get_config`, `get_unit_info`) is requested at most once per hour per world, cached in `localStorage` (failures included, so a failing endpoint is not hammered).
6. **No external libraries or resources.** No React, Tailwind, CDNs, fonts, sound files or images from outside the game. Only plain DOM/Web APIs (`querySelector`, `fetch`, `DOMParser`, `addEventListener`), not jQuery. The only exceptions are the game's own objects (`game_data`, `UI`, `Timing`, `TribalWars`) and the quick-bar loader line (`$.getScript`), which runs before the script.
7. **No copied code.** Never copy from unlicensed scripts (Mavionis' Planer, Mass Scavenging, etc.). Reading them to learn how the game works (page structure, parameter names, formulas) is fine. Write every line from scratch with your own structure and names.
8. **The player decides about the paladin and the nobles.** The paladin (`knight`) and the noble (`snob`) are units like the others: no fixed rule leaves them out, and the script never includes or excludes them on its own. If the player ticks them and the village has them at home, they go in the attack and are pre-filled in the rally point link. If not, they stay home. Only the militia (`militia`) is never listed, because it cannot attack. Noble trains (several nobles timed one after another) are out of scope (section 12).
9. **Escape page-derived text.** Village and player names, and anything else read from the page, go through `textContent` or `esc()` before reaching HTML.
10. **Final hosting is the Script Library.** jsDelivr/GitHub are only for testing on ZZ1.

If a requested change conflicts with these rules, stop and tell the user. Do not implement it.

**Before submitting:** ask the beta support whether the **pre-filled rally point link** and the **countdown with notice** are accepted.

## 4. Language conventions

- **All code is in English**: identifiers, comments, commit messages, `console` messages, file names.
- **The UI is translated** through the i18n layer (section 9). There are no hard-coded user-facing strings in the logic. Every visible text goes through `t('key')`.
- UI languages: **pt-BR** (default on `.com.br`) and **en** (default everywhere else). Docs: English (`README.md`) and pt-BR (`README.pt-BR.md`).

## 5. How the game works (confirm everything on ZZ1)

Nothing in this section is confirmed yet. Before relying on a name, a parameter or a formula, check it on ZZ1 (live page, DevTools) and update this section. The open assumptions are listed in 5.8. When one is confirmed, move it from 5.8 to 5.7 with what was seen.

### 5.1 Where the script runs

- It runs on **any screen**. The panel is inserted at the top of `#content_value`.
- On the **village info screen** (`screen=info_village&id=<id>`), the target coordinate (and id) is filled in from the page.
- It does not redirect to another screen.

### 5.2 Troops at home of many villages

- Source: the **Troops overview** (Overviews > Troops, `screen=overview_villages&mode=units`, probably `type=own_home`). It needs a **Premium Account**.
- Read **all pages** (`&page=N`, or `page=-1` if the world allows "all"), respecting the active **group** (`&group=<id>`). Every page fetch goes through the queue.
- Parse with `DOMParser`. Never `eval` page content. Find the columns by the unit images/classes in the header (`unit_<code>`), not by position, so archer-less and paladin-less worlds work.
- Per village: id, name, coordinate, troops at home per unit.
- **Without Premium** (or if the overview cannot be read): the village list still comes from what the script can read, and the player types the troops. Show a clear notice.

### 5.3 Unit speed and world data

- `/interface.php?func=get_unit_info`: per unit, `speed` (minutes per field), `pop`, etc.
- `/interface.php?func=get_config`: `speed` (world speed) and `unit_speed`.
- **Confirm** whether `get_unit_info` speed already includes world and unit speed (compare with the rally point on ZZ1, x8). Write the answer here.
- 1.0.0 assumes it does and reads only `get_unit_info` (`WorldData.speeds`). If ZZ1 shows otherwise, also read `get_config` (same cache, same once-per-hour rule).
- Unit list: `game_data.units` (worlds without archers / without paladin).

### 5.4 Travel time

```
distance    = sqrt(dx² + dy²)
travelSec   = round(distance × minutesPerField(slowestUnit) × 60)
departure   = arrival − travelSec
```

- The slowest unit of a row is the unit with troops > 0 and the **highest** minutes per field.
- **Confirm the rounding** against the rally point confirm screen (the game is said to round to whole seconds).
- Effects that change speed (paladin items/skills, world settings) are not modelled in 1.0.0. If ZZ1 shows a difference, note it here.

### 5.5 Clock

- Server time: `Timing.getCurrentServerTime()` (epoch ms), as in Scavenge Commander.
- Display times use the shift read from `#serverDate` / `#serverTime`. The arrival time the player types is **server time**.
- Countdowns always use the server clock, never only the computer clock.

### 5.6 Pre-filled rally point link

- Something like `game.php?village=<sourceId>&screen=place&target=<targetId>&spear=..&axe=..`, or `x=`/`y=` instead of `target`.
- **Confirm the parameter names on ZZ1** (target by id or by coordinate, unit parameter names, whether zeros are needed).
- The link is a normal `<a href>`. The player clicks it. The script never navigates by itself.

### 5.7 Confirmed on ZZ1

- **Rally point link, troops** (5.6), 2026-12-12: the "Open rally point" link opens the rally point in a new tab with the troops pre-filled. Unit parameters are the unit codes (`spear=`, `axe=`…), and units with 0 can be left out.
- **Rally point link, target** (5.6), 2026-12-12: the target comes pre-filled with the right coordinate.

### 5.8 Still to verify on ZZ1

Assumptions the code relies on until they are checked. When one is confirmed, move it to 5.7 with what was seen (and fix the code if it was wrong).

- **Travel time rounding** (5.4): whether the game rounds the travel time to whole seconds, and how (nearest, up or down). Compare the plan with the arrival on the rally point confirm screen.
- **`get_unit_info` speed** (5.3): whether `speed` (minutes per field) already includes the world speed and unit speed, or must be divided by `get_config` `speed` × `unit_speed`.
- **Village info screen** (5.1): the target coordinate is the first table cell in `#content_value` whose whole text is `x|y`, and the target id is the `id` URL param.
- **Troops overview format** (5.2): the `mode`/`type` that lists the troops at home, how pages work (`page=N`, `page=-1` for all), how the `group` param is kept across pages, and how the unit columns and the village id/name/coordinate are found in each row.

## 6. Features

### 6.1 Target and arrival time

- Target coordinate `xxx|yyy` (filled in on the village info screen). Show the target owner/name when known (escaped).
- Arrival date and time, in **server time**. Milliseconds optional (default `000`).
- Validate: a bad coordinate or date shows an inline error, and the plan is not built.

### 6.2 Villages and troops

- One row per village of the current group: include/exclude checkbox, village name and coordinate, one input per unit, pre-filled with the troops at home.
- Shortcuts that fill **every** village (settings only, never send):
  - **Full offensive**: `axe`, `spy`, `light`, `marcher`, `ram`, `catapult`
  - **Full defensive**: `spear`, `sword`, `archer`, `heavy`
  - **All**: every unit (the paladin/noble boxes keep their own state)
  - No **Custom** button: ticking or unticking a unit box by hand is the custom selection, and then no shortcut is highlighted.
- **Send paladin** and **Send noblemen**: two boxes of their own (`PLAYER_CHOICE_UNITS`).
  - Shortcuts never change them. They only change when the player clicks them (the paladin/noble checkbox under the unit icons, in the row without a label, is the same box).
  - The choice is saved with the other settings.
  - Default: **unticked**, so nobody sends them by accident the first time. After that, the player's choice holds.
- When the paladin or the noble is the slowest unit of a row, travel time and departure use its speed. With a noble, the attack leaves much earlier.
- `militia` is never listed.
- **No reserve row.** The usual goal is to send everything: a row starts with the troops at home, and the player types other numbers in a village's row to send fewer. `sent[u] = row[u]` for the ticked units.
- A village with no troops to send is shown as skipped, with the reason.

### 6.3 Plan

- Built on **Calculate**, a click. It sends nothing.
- Table sorted by departure time: village, troops, slowest unit, travel time, **departure time**, **countdown**, and the **Open rally point** link.
- **Next departure** at the top of the panel, with a big countdown (like "Next return" in Scavenge Commander).
- **Missed**: a departure already in the past is marked missed (it can no longer arrive on time). Its link stays, clearly marked.
- **Close departures**: when two departures are less than `CLOSE_GAP_SECONDS` apart, show a notice ("open the tabs beforehand").
- Changing any input after Calculate hides the plan until the next Calculate, so an old plan is never used.

### 6.4 Countdown and alerts (inform only)

- One `setInterval` updates the countdowns, the next departure, the row highlight, the banner and the tab title. **Nothing else.**
- When a departure is less than `ALERT_LEAD_SECONDS` away: highlight the row, show a notice in the panel and in the tab title (e.g. `(!) Sair logo — <village>`).
- At departure time: notice "Time to leave". Restore the original title when the panel is clicked or the notice is dismissed.
- **No sound.**

### 6.5 Settings

- Persist in `localStorage` under `attackPlanner_v1`: shortcut/units, the paladin/noble boxes, language. Wrap every read/write in `try/catch`. Store a `version` field for later migrations.
- The plan itself (target, arrival, rows) is **not** saved in 1.0.0: a page reload means Calculate again.

## 7. Constants

**No magic numbers.** Every number with a meaning (time, limit, size, threshold, default, formula factor) is a named constant in the **Constants** section at the top of `script.js`, as in Scavenge Commander. Logic code uses the name, never the literal.

- Names in `UPPER_SNAKE_CASE`, with the unit as a suffix when there is one: `_MS`, `_S` / `_SECONDS`, `_PX`.
- Build derived values from other constants, not from a pre-computed literal: `WORLD_DATA_TTL_MS = SECONDS_PER_HOUR * MS_PER_SECOND`, not `3600000`.
- Time units are constants too: `MS_PER_SECOND`, `SECONDS_PER_MINUTE`, `SECONDS_PER_HOUR`.
- Group related constants and add a one-line comment saying **why** the value is what it is (a game rule, a Script Library rule, a UI choice).
- Fixed lists and maps are constants too: unit codes (`MILITIA_UNIT`, `PLAYER_CHOICE_UNITS`, `EXCLUDED_UNITS`), shortcut unit lists (`TROOP_SHORTCUTS`), fallback unit data.
- Allowed as plain literals: `0`, `1` and `-1` as neutral values or indexes (`i + 1`, `arr.length - 1`, `return 0`), `2` in `x ** 2` / halving, `padStart(2, '0')`-style formatting, and numbers inside i18n strings or CSS in the style block.
- When in doubt, make it a constant.

Initial constants:

| Constant | Value | Meaning |
|---|---|---|
| `VERSION` | `'1.0.0'` | Same as the file header. |
| `STORAGE_VERSION` | `1` | Schema version of the saved settings. |
| `MS_PER_SECOND` | `1000` | Time unit. |
| `SECONDS_PER_MINUTE` | `60` | Time unit. |
| `SECONDS_PER_HOUR` | `3600` | Time unit. |
| `DECIMAL_RADIX` | `10` | Numbers read from the page are base 10. |
| `MIN_REQUEST_GAP_MS` | `200` | Minimum gap between requests (never more than ~5 per second). |
| `WORLD_DATA_TTL_MS` | `SECONDS_PER_HOUR * MS_PER_SECOND` | World data cache (Script Library: at most once per hour). May be longer, never shorter. |
| `TIMER_TICK_MS` | `250` | Countdown refresh (display only). |
| `ALERT_LEAD_SECONDS` | `30` | When the "leave soon" notice starts: time to open the rally point, check the troops and reach Confirm. |
| `CLOSE_GAP_SECONDS` | `10` | Two departures closer than this get a notice. |
| `MILITIA_UNIT` | `'militia'` | Cannot attack, never listed. |
| `EXCLUDED_UNITS` | `[MILITIA_UNIT]` | Units left out of every plan. |
| `PALADIN_UNIT` / `NOBLE_UNIT` | `'knight'` / `'snob'` | Units with their own box. |
| `PLAYER_CHOICE_UNITS` | `[PALADIN_UNIT, NOBLE_UNIT]` | Only the player ticks them; shortcuts never do. Off by default. |
| `TROOP_SHORTCUTS` | see 6.2 | Units of Full offensive / Full defensive / All. |

Tune them after testing on ZZ1. Keep the README in sync if a visible one changes.

## 8. Calculation

Keep it in **pure functions** (no DOM, no globals), so they can be tested in the browser console with fake data:

- `parseCoord(text)` → `{ x, y }` or `null`
- `distance(a, b)`
- `slowestUnit(troops, unitSpeeds)` → unit code or `null`
- `travelSeconds(distance, minutesPerField)`
- `troopsToSend(rowValues, enabledUnits)`
- `buildPlan(villages, target, arrivalMs, settings, worldData)` → rows sorted by departure, plus skipped villages and close-departure pairs
- `rallyPointUrl(sourceId, target, troops)`

## 9. Internationalisation

- One `I18N` object: `{ 'pt-BR': {...}, en: {...} }`, with the same keys in every language.
- `t(key, params)` with `{name}` placeholders. Fallback chain: selected language → `en` → the key itself.
- Language detection: the saved user choice (panel selector) first. Otherwise the hostname: ending in `.com.br` → `pt-BR`, anything else (beta worlds included) → `en`. The game locale and the browser language are not used.
- The panel has a language selector. Changing it re-renders the panel only (no page reload).
- Unit names: prefer the game's own localized names when available. Otherwise use the i18n dictionary.
- To add a language: add one dictionary with **all** keys and a detection rule. Nothing else changes.

## 10. UI

- Panel `<div id="attack-planner">` inserted at the **top of `#content_value`**, **not** a popup/modal.
- If the panel already exists, **remove it** (and clear its interval and event handlers) before building a new one. Running the script twice must leave one panel and one timer.
- Use native game classes: `vis`, `btn`, `btn-disabled`, `table.vis`, `th`, `vis_item`, so the panel matches the game, dark theme included.
- Own CSS goes in one `<style id="attack-planner-style">`, every selector scoped under `#attack-planner`.
- Sections, top to bottom: next departure → target and arrival → villages and troops → plan.
- Long tables sit in a scroll box with a sticky header, keyboard-focusable, so many villages do not stretch the page.

## 11. Code style and structure

- Wrap everything in an IIFE with `'use strict'`. Expose nothing global except, optionally, `window.AttackPlanner` for debugging.
- ES2017 is fine (`const`/`let`, arrow functions, `async/await`, template literals). Avoid syntax newer than what current Chrome/Firefox support natively.
- Suggested sections, in order: header → constants → i18n → storage → request queue → world data → game-page parsing → calculation (pure) → alerts (timer/banner/title) → UI render → event wiring → init.
- No magic numbers: see section 7.
- Handle errors visibly: show a message in the panel (`UI.ErrorMessage` if available) and log with the `[Attack Planner]` prefix. No uncaught errors in the console.
- File header:

```js
/*
 * Attack Planner
 * Version: x.y.z
 * Author: desdiogo
 * Description: Plans attacks from several villages to land at the same time.
 *   Nothing is automatic: the player opens each rally point and sends it.
 */
```

- Bump the version in the header and in `VERSION` on every release.

## 12. Out of scope (1.0.0)

- Any automatic send or click.
- Noble trains and snipes (maybe later).
- Several targets in one plan (maybe later).
- Premium Points.

## 13. Testing

There is no automated test runner. Test on **ZZ1** (x8), loaded from jsDelivr through the quick bar, with DevTools open:

- [ ] The predicted arrival matches what the rally point shows before Confirm.
- [ ] Countdowns match the server clock.
- [ ] Troops at home are read for every page and respect the group.
- [ ] Without Premium, the player can type the troops.
- [ ] The target is filled in on the village info screen.
- [ ] Missed departures and close departures are flagged.
- [ ] The rally point link opens with the right target and troops. Nothing opens by itself.
- [ ] No errors in the console (F12).
- [ ] Network tab: requests are ≥ 200 ms apart. `interface.php` at most once per hour.
- [ ] Running the script twice leaves one panel and one timer.
- [ ] Both languages render with no missing keys.
- [ ] With the box ticked, the paladin/nobles at home go in the plan and in the rally point link.
- [ ] With the box unticked, they stay home.
- [ ] The departure uses the speed of the slowest unit, the noble included.
- [ ] Shortcuts do not change the paladin/noble boxes, and the boxes are kept after a reload.

Pure calculation functions can be checked in the console with hand-made data before testing on the live page.

## 14. Commits

- Author / GitHub user / in-game nickname: **desdiogo**. Repository: `desdiogo/attack-planner`.
- Use **Conventional Commits**: `type(scope): summary`, in English, imperative, lower case, no final period, ≤ 72 chars.
  - Types: `feat`, `fix`, `refactor`, `perf`, `style`, `docs`, `test`, `chore`, `build`, `ci`.
  - Suggested scopes: `core` (calculation), `parser`, `ui`, `i18n`, `alerts`, `storage`, `queue`, `world`, `readme`.
  - Breaking changes: `feat(storage)!: ...` plus a `BREAKING CHANGE:` footer.
- **Small, focused commits.** One logical change per commit. Stage only the hunks that belong together (`git add -p`).
- Docs follow the code: when a commit changes behaviour, update both READMEs in the same commit or in a `docs` commit right after it.
- Bumping the version (header + `VERSION`) is its own commit: `chore(release): vX.Y.Z`.
- Only commit or push when the user asks.
- **After every push**, give the user the jsDelivr link pinned to the pushed commit, to test on ZZ1:
  ```
  javascript:$.getScript('https://cdn.jsdelivr.net/gh/desdiogo/attack-planner@<full commit sha>/script.js');
  ```

## 15. Release notes

- **Hosting:** the Script Library only accepts scripts hosted in its own environment. Submit the code of `script.js` there; never point the entry to jsDelivr or GitHub.
- jsDelivr is for testing on ZZ1 only. It caches `@main`: load a commit hash (`@<sha>`) or purge `https://purge.jsdelivr.net/gh/desdiogo/attack-planner@main/script.js`.
- Reading troops of many villages needs a **Premium Account** (Troops overview). The description must say so, and say what works without it.
- Script Library description (pt-BR) must say clearly: **the script calculates the departure times and opens a pre-filled rally point when the player clicks; the player sends each attack.**

### 15.1 Test-only code

- `main` may keep helpers that exist only for testing on ZZ1 (console helpers, fake data, shorter timings).
- Every piece of test-only code is marked, so it can be removed mechanically:
  - a block between `// test-only: begin` and `// test-only: end`, or
  - a single line ending with `// test-only`.
- New test-only code must use the same markers. Code outside the markers must keep working when they are removed (no references to removed names).
- List every test-only helper here as it is added, with what it does:
  - _(none yet)_

### 15.2 Submitting a version (branch `release`)

`main` is the development branch (loaded through jsDelivr on ZZ1). The code sent to the Script Library comes from the `release` branch, which is `main` without the test-only code.

First submission:

1. Finish the ZZ1 checklist (section 13) on `main`.
2. Bump the version on `main`: `chore(release): vX.Y.Z` (header + `VERSION`).
3. Create the branch: `git switch -c release`.
4. Remove the test-only code:
   ```sh
   sed -i -e '/\/\/ test-only: begin/,/\/\/ test-only: end/d' -e '/\/\/ test-only$/d' script.js
   ```
5. Check it:
   - `grep -n "test-only" script.js` finds nothing. Also grep for the names of the helpers listed in 15.1: nothing found.
   - `node --check script.js` passes.
   - Load it once on ZZ1 (jsDelivr `@<release commit sha>`): panel opens, Calculate builds a plan, one **Open rally point** link opens a pre-filled rally point, no console errors.
6. Commit: `chore(release): remove test-only code`.
7. Tag it: `git tag vX.Y.Z` (on `release`).
8. Paste the contents of `script.js` from `release` into the Script Library submission, with the pt-BR description (above).
9. Push `main`, `release` and the tag only when the user asks.

Later versions:

1. Work and test on `main`, then bump the version there.
2. `git switch release && git merge main`. The earlier removal stays applied. A conflict only happens if test-only code changed on `main`: keep the `main` side.
3. Always run step 4 again (new test-only code may have come in with the merge) and commit if anything changed.
4. Run step 5, tag, and submit the update.
