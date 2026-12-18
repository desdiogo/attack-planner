# Attack Planner

*[Leia em português](README.pt-BR.md)*

An attack planner for **Tribal Wars**. You pick the source villages, the troops are filled in from the game, and you set the target and the arrival time. The script shows when each village has to leave, with a countdown. **When it is time, you click the row's link, the rally point opens pre-filled, and you click Attack and Confirm yourself.** Nothing is sent automatically.

> **Status:** in development. Not in the Script Library yet. Working name.

## Contents

- [What it does and what it doesn't](#what-it-does-and-what-it-doesnt)
- [Installation](#installation)
- [Quick start](#quick-start)
- [The panel, part by part](#the-panel-part-by-part)
  - [Next departure](#next-departure)
  - [Target and arrival time](#target-and-arrival-time)
  - [Villages and troops](#villages-and-troops)
  - [Plan](#plan)
  - [Countdown and alerts](#countdown-and-alerts)
- [How the calculation works](#how-the-calculation-works)
- [Fair play](#fair-play)
- [Languages](#languages)
- [Troubleshooting](#troubleshooting)
- [Development](#development)

## What it does and what it doesn't

**It does:**
- Read the troops at home of **all the villages** of a group, even when they span several pages.
- Work out each village's departure time so that every attack arrives at the chosen time.
- Show the plan sorted by departure, with a countdown per row and the next departure at the top.
- Warn you when a departure is close, in the panel and in the tab title.
- Open a pre-filled rally point when you click a row's link.

**It doesn't:**
- Send anything by itself. You click **Attack** and **Confirm** on the game screen.
- Click, open the rally point, open tabs or reload the page on its own.
- Have a "send all" button. One click opens one rally point.
- Use Premium Points.
- Play sounds.

**Requirements:** reading the troops of many villages uses the **Troops overview**, which needs a **Premium Account**. Without it, only the current village is listed and you type its troops.

## Installation

**On normal worlds:** install it from the in-game **Script Library** once it is approved. Scripts in the library are hosted by the game itself, and externally hosted scripts are not allowed there.

**Testing on the beta world (ZZ1, `zz1.tribalwars.works`):** until approval, you can load it from the CDN through the quick bar:

1. In the game, open the **quick bar** settings and add an entry.
2. Fill in the fields:
   - **Name:** `Attack Planner`, or any name you like.
   - **Target URL:**
     ```
     javascript:$.getScript('https://cdn.jsdelivr.net/gh/desdiogo/attack-planner@main/script.js');
     ```
   - **Image:** can be left empty.
   - **Open in new tab/window:** leave it **unchecked**.
3. Save.

**Pinned version (no cache):** `@main` can stay cached for up to 12 hours. To always load an exact version, replace `@main` with a commit hash or a version tag (`@v1.0.0`). Those links never change content.

**Game rules:** on normal worlds, only use scripts approved in the Script Library. The CDN link above is only for testing on the beta server.

## Quick start

1. Click the quick bar entry. The panel opens at the top of the page. If you are on the target's village info screen, the target is already filled in.
2. Type the target coordinate and the **arrival time** (server time).
3. Check the villages and troops. Use **Full offensive**, **Full defensive** or **All**, or tick the unit boxes yourself. To send fewer troops from a village, change the numbers in its row.
4. Click **Calculate**. The plan appears. Nothing has been sent.
5. When a village's countdown reaches zero, click **Open rally point** on its row, then **Attack** and **Confirm** in the game.

## The panel, part by part

### Next departure

At the top of the panel: the next village that has to leave, with a big countdown and the departure time.

### Target and arrival time

- **Target:** coordinate `xxx|yyy`. Filled in when the script runs on the target's village info screen.
- **Arrival:** date and time in **server time**. Milliseconds are optional.
- A wrong coordinate or date shows an error under the field, and the plan is not built.

### Villages and troops

One row per village of the selected group, with a box to include or exclude it and one field per unit, already filled with the troops at home. You can change any number.

The shortcuts fill **every** village at once:

| Shortcut | Units |
|---|---|
| **Full offensive** | Axeman, Scout, Light cavalry, Mounted archer, Ram, Catapult |
| **Full defensive** | Spear fighter, Swordsman, Archer, Heavy cavalry |
| **All** | Every unit |

To pick other units, tick or untick the boxes under the unit icons. Then no shortcut stays highlighted, because the selection is yours.

- Each row starts with **all the troops at home**, because the usual goal is to send everything. To send fewer from a village, type other numbers in its row.
- **Shortcuts and Reload troops refill the rows.** Clicking a shortcut or **Reload troops** puts the troops at home back in every row, and ticking or unticking a unit does the same in that column. What you typed there is lost, so adjust the numbers last.
- With many villages, the table scrolls inside a box (about 400 px tall), and the unit icons and boxes stay visible at the top.
- **With rams or catapults, the attack leaves earlier.** **Full offensive** and **All** include them, so the whole village moves at the ram's speed. To send fast troops on their own, untick the ram and catapult boxes or plan them separately.
- Archers and mounted archers only appear on worlds that have them.
- The militia can't attack, so it is not listed.

**Paladin and noblemen: your call.** They have two boxes of their own, **Send paladin** and **Send noblemen**:

- Ticked: the paladin and the noblemen a village has at home go in the attack and are pre-filled on the rally point. Unticked: they stay home.
- The shortcuts never change these two boxes. Only your click does.
- They start **unticked**, so nobody sends them by accident the first time. After that, your choice is saved like the other settings.
- To keep some at home (e.g. one nobleman), change the number in the village's row.
- **With a nobleman, the attack leaves much earlier:** the nobleman is the slowest unit, so the travel time of that village follows his speed. The same goes for the paladin when he is the slowest unit.

### Plan

Built when you click **Calculate**. Sorted by departure time:

| Column | Meaning |
|---|---|
| Village | Source village. |
| Troops | What will be sent. |
| Slowest unit | The unit that sets the speed. |
| Travel time | How long the attack takes to arrive. |
| Departure | Server time when you have to send. |
| Countdown | Time left until the departure. |
| Open rally point | Opens the rally point of that village, pre-filled with the target and the troops. |

- **Missed:** a departure that has already passed is marked as missed. It can no longer arrive on time.
- **Close departures:** when two departures are only a few seconds apart, a notice tells you to open the tabs beforehand.
- If you change anything after calculating, the plan disappears until you click **Calculate** again.

### Countdown and alerts

- **30 seconds** before a departure, the row is highlighted and a notice appears in the panel and in the tab title. That is the time to open the rally point, check the troops, click **Attack** and wait on the confirm screen.
- At departure time, the notice says it is time to leave.
- Alerts **only inform**. They never click, open or send anything. No sound.
- The tab must stay open for the countdown to work.

## How the calculation works

For each included village:

1. **Troops to send** = the numbers in the row, only for the ticked units.
2. **Slowest unit:** the unit with troops whose speed (minutes per field) is the highest. With a nobleman, it is always the nobleman. With rams or catapults (and no nobleman), it is the ram or the catapult.
3. **Distance** = `sqrt(dx² + dy²)` between the village and the target.
4. **Travel time** = distance × minutes per field of the slowest unit, rounded to whole seconds.
5. **Departure** = arrival − travel time.

Unit speeds come from the game's world data, so it works on any world speed. The clock is the server clock.

## Fair play

- Every attack is sent by you, on the game screen. No timer, loop or event sends, clicks, opens or reloads anything.
- One click opens one pre-filled rally point.
- Requests to the game are at least **200 ms** apart (at most 5 per second). World data is requested at most once per hour and cached.
- No external libraries or files.
- Settings are stored only in your browser (`localStorage`, key `attackPlanner_v1`).

## Languages

| Language | Code |
|---|---|
| Português (Brasil) | `pt-BR` |
| English | `en` |

The language is picked like this:
1. your choice in the panel's **Language** selector, if you made one (it is saved);
2. otherwise, Portuguese on the Brazilian server (address ending in `.com.br`);
3. otherwise, English, on every other server, the beta world ZZ1 included.

You can switch the language any time in the **Language** selector at the top of the panel.

## Troubleshooting

| Symptom | What to do |
|---|---|
| The panel doesn't open | Check that the quick bar entry has the full link, starts with `javascript:` and has **Open in new tab/window** unchecked. Open the Console (F12) and look for messages starting with `[Attack Planner]`. |
| The troops are not loaded | Reading the troops of many villages uses the **Troops overview**, which needs a **Premium Account**. Without it, only the current village is listed: type its troops in the row. If you have Premium, check that the selected group has villages. |
| The countdown stopped or is late | The tab must stay open and visible enough for the browser to run it. Some browsers slow down timers in background tabs. Click the tab to bring it back; the countdown always follows the server clock, so it catches up. |
| The rally point didn't open pre-filled | Check that the target coordinate is right and that the village has troops in the row. If the game changed the rally point address, open an issue with the server and world. |
| The arrival time doesn't match the rally point | Compare the arrival shown on the rally point confirm screen with the plan. A difference of up to one second can come from rounding. A bigger difference means a speed the script doesn't know about (e.g. paladin items): open an issue with both times, the units and the coordinates. |
| A departure shows as **Missed** | The departure time has already passed, so that village can no longer arrive on time. Change the arrival time or exclude the village. |
| The old link keeps loading the previous version | `@main` is cached. Use the link with the commit hash or the version tag. |

## Development

See [`CLAUDE.md`](CLAUDE.md) for the full specification, rules and testing checklist.
