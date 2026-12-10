# DevChallenge3 - Development Log

## Project idea
Multiplayer "Police Catch Thief" (Nigerian childhood game) with a jail
mechanic. Players join from their own devices, share one random map, and
play as police or thieves. Built with AI agents.

## Game spec (v1)
- Players: 2-6, each on their own device. Host creates a room with a code
  and presses Start.
- Roles: 1 police per 3 players (rounded up), the rest are thieves.
  Assigned randomly by the server.
- Map: random grid with walls, bushes (hiding spots) and a jail in the
  middle. Players spawn at random points.
- Police tag a thief by touching them -> thief goes to jail.
- Rescue: a free thief stands on the jail for 2 s and clicks "Open" to
  free all jailed thieves. The click prevents accidental rescues.
- Police can still tag a thief while they are opening the jail, which
  makes rescues risky.
- Freed thieves get 3 s of protection so they cannot be caught straight
  away.
- Police win if all thieves are in jail at the same time.
- Thieves win if the 120 s timer ends and at least one is free.
- Server is authoritative: it validates movement, tags, rescues and
  decides the winner.

## Accessibility
- Roles differ by color AND shape AND label (not color alone).
- Keyboard and touch controls.
- Text announcements of game events (screen reader friendly).
- Sound on/off toggle.
- Good contrast and readable font sizes.

## Stretch goals (only after the core game works)
- Background music (afrobeats style). Must start only after a user click
  because browsers block autoplay, and needs a mute button.
- Use royalty-free / CC0 music or generated sounds, not copyrighted songs.
- Power-ups, bots when a single player joins, saved match results.

## Ideas considered
| Idea | Decision | Why |
|------|----------|-----|
| Geography quiz (flags, capitals) | Rejected | Little use of a shared map, brief wants players moving toward an objective |
| Territory Grab | Rejected | Fine, but less personal |
| Police Catch Thief with jail | Chosen | Fits the brief, comes from my own childhood, easy to explain |

## Tools used
- (agent name, version)
- Claude (chat) for brainstorming and planning

## Technologies (to research / have explained)
- (filled in after the agent proposes the architecture)

## Session 1 - 01/12/2026
- Goal: Set up repo and devlog
- Prompt (short version): none, manual setup
- AI result: n/a
- What I had to change or research: created DEVLOG.md with PowerShell
- Commit: Add development log

## Session 2 - 01/12/2026
- Goal: Choose the game idea
- Prompt (short version): asked for game ideas that fit the brief, then
  for Nigerian outdoor games
- AI result: worked (list of ideas, Police Catch Thief picked)
- What I had to change or research: dropped the geography quiz because it
  did not fit the "shared map" requirement; added a jail mechanic to the
  traditional game; added the "Open" click for rescues, tagging during
  rescue and 3 s protection after being freed
- Commit: Update devlog with game spec
## Session 3 - (date)
- Goal: Ask the agent for architecture and tech stack (no code yet)
- Prompt (short version): pasted the game spec, asked for architecture,
  a two-sentence explanation of each technology, client/server messages,
  a testable build plan and risks
- AI result: worked / partly / failed
- What I had to change or research:
- Commit:

## Session 4 - 04/12/2026
- Goal: Build the first local prototype: styled lobby and a keyboard-controlled player blocked by walls
- Prompt (short version): requested a bright, original party-game style lobby and grid using plain HTML/CSS/JS, with separate small files, no installs, commit locally, and stop after step 1
- AI result: implemented a responsive lobby preview and accessible practice grid with a single labelled police bean, arrow/WASD movement, wall blocking, and touch movement controls
- What I had to change or research: none yet
- Commit: Build styled lobby and movement prototype
- Session 4 polish: scaled the practice grid to viewport height, enlarged the
  moving bean with a soft shadow and reduced-motion-friendly hop, and
  strengthened the floor tile color.
- Problems: my computer restarted during the visual polish step; because
  step 1 was already committed, no work was lost. Codex then failed to
  start with 'workspace routing discovery timed out'. codex doctor showed
  the websocket worked but an HTTPS request timed out, and OpenAI's status
  page showed no outage. Switching to a phone hotspot fixed it, so my home
  network was blocking the request.

## Session 5 - 04/12/2026
- Goal: Move the client into its own folder and add a small live room lobby
- Prompt (short version): add an Express and Socket.IO server for room creation, joining, live player lists and host start; document how to run and test it
- AI result: implemented room create/join and live lobby updates for up to 6 players; host can start with at least 2 players
- What I had to change or research: npm install still needs to be run after approval
- Commit: Add Express and Socket.IO room lobby
- Problems: after moving classic scripts into `client/`, both declared a
  top-level `const status` in the shared page scope. The duplicate lexical
  declaration stopped `game.js` from parsing, leaving the map as a thin bar.
  The lobby buttons also looked flat grey even after their fields were filled,
  and the browser requested a missing favicon.
- Fixes: loaded the client scripts as ES modules (with Socket.IO loaded first),
  added input-driven disabled states and clear enabled/hover/pressed/focus
  button styling, and added `client/favicon.svg`.
- Test: run `npm start`, open `http://localhost:3000` in two windows, create a
  room in the first, join by its code in the second, and check both the live
  roster and the practice map. Type into the name and room-code fields to check
  the buttons activate immediately; use Tab and Enter to check keyboard states.
- Bug: W, A, S and D could not be typed in the name or room-code fields;
  arrow keys also could not move the caret there.
- Root cause: the document-wide movement key handler called `preventDefault()`
  for every mapped key without checking whether a text field or control had
  focus. The room-code field itself accepts letters and digits; the handler
  was suppressing the input.
- Fix: skip movement for inputs, textareas, selects, buttons and editable
  content, and whenever Ctrl, Alt or Meta is held. Leave Tab, Enter and Space
  alone, and prevent defaults only for movement commands handled by the bean.
  Made the map focusable for keyboard movement.
- Test: type W/A/S/D and letters and numbers in the name and room-code fields;
  use arrow keys to move the caret; focus the map and move with arrows/WASD.
  Confirm Tab, Enter and Space keep their normal behavior and Ctrl/Alt/Meta
  combinations do not move the bean.

## Session 6 - 09/12/2026
- Goal: Redesign the client as a bright, playful three-screen party game
- Prompt (short version): visual redesign only; keep server behavior, add
  responsive Home, Lobby and placeholder Game screens, preserve accessibility,
  do not install packages or start the server, commit, and stop
- AI result: replaced the pale lobby and practice map with a saturated,
  outlined party-game design; added room-code copying, responsive player
  cards, host/waiting states and a framed game placeholder with scoreboard,
  timer and labeled role examples
- What I had to change or research: the current server does not assign roles,
  so the lobby does not infer a player's Police or Thief role; the game screen
  shows explicitly labeled visual examples instead. Used the system rounded
  font fallback stack, so no font file is needed.
- Design system: CSS variables for theme colors (cyan, purple, pink, yellow,
  outlines and shadows), ink/surface colors, three radii, five spacing steps,
  card/button shadows and quick/bounce timing; screen components consume the
  shared tokens so a future map theme can override colors at the root.
- Commit:

## Session 7 - 09/12/2026
- Goal: Start a match with server-assigned roles and a randomized shared map
- Prompt (short version): add four original map templates, host map selection
  or Random, connected randomized map generation, shared roles/spawns, and a
  labeled map display; no movement or gameplay rules yet
- AI result: added Jellybean Yard, Compound Yard, Market Maze and Danfo Park
  templates; the server chooses a template, mirrors/rotates its layout,
  randomizes bushes and unique spawn points, validates each path to the middle
  jail, and assigns Police/Thief roles before sharing one match snapshot
- What I had to change or research: no additional packages or server startup;
  existing Socket.IO lobby updates now carry the match snapshot after Start.
  The host can choose any template or Random.
- Test: syntax checks passed for the server and client. Checked all four
  templates and generated 400 matches across 2–6 players; each template has a
  centered jail and each generated spawn can reach it. To test in two windows,
  run `npm start`, create a room in one window, join from the other, choose a
  map (or Random) as host and start. Confirm both show the same map, labeled
  roles and spawn positions, and each player sees their role announcement.
- Commit:

## Session 8 - 09/12/2026
- Goal: Add server-authoritative networked movement
- Prompt (short version): add far Police/Thief starts, a 3-second Police
  freeze countdown, arrow/WASD and touch controls, validated move requests,
  synchronized positions, reconnect/disconnect handling and accessible events
- AI result: thieves spawn at the farthest available reachable cells from the
  Police; the server validates directions, sequence numbers, map bounds, walls,
  the round state and a 150 ms move interval; clients render the shared state
  with role beans, movement hops and periodic live-region announcements
- What I had to change or research: reconnect uses the room code and the
  disconnected player's name, restoring that player's role and current tile.
  Police movement is blocked by the server until the shared 3-second deadline;
  Thieves can move immediately.
- Test: syntax checks passed and generated 500 matches across all four maps and
  2–6 players; role counts, distinct reachable starts and a minimum tested
  Police-to-Thief path distance of 5 tiles were confirmed. To test in two
  windows, run `npm start`, create a room in one window and join in the other.
  Start the round, check the Police countdown and that the Thief can move
  during it, then use arrows/WASD and the touch arrows. Check walls block,
  bushes allow passage, both windows show identical bean positions, and a
  disconnected player disappears and can rejoin with the same room code/name.
- Commit:

## Session 9 - 10/12/2026
- Goal: Add server-authoritative tagging, jail state and Police win condition
- Prompt (short version): tag free Thieves on tile overlap, move them to jail,
  show status and live counts, end the round when all are jailed, and provide
  an accessible game-over view with a host return-to-lobby action
- AI result: server movement now resolves overlaps in either movement order,
  marks Thieves jailed at the jail tile, ignores their later moves, broadcasts
  tag and score state, and emits `gameOver` when all Thieves are jailed
- What I had to change or research: the game board and player cards now show
  Free/Jailed labels and a bars icon; the Police score counts jailed Thieves
  and the Thief score counts free Thieves. The host can return everyone to the
  lobby after the Police win.
- Test: syntax checks passed. Direct server-rule checks passed for multi-player
  tagging, shared jail occupancy, already-jailed immunity and the Police win
  result. To test in two side-by-side windows, run `npm start`, create and join
  a room, start a match and move a bean onto the other role's tile (or move a
  free Thief onto Police). Confirm both windows show Jailed, the bars icon,
  updated counts and the result; verify the host can return to the lobby.
- Commit:

## Session 10 - 10/12/2026
- Goal: Add a server-timed jail rescue and temporary protection
- Prompt (short version): let a free Thief hold the jail for a 2-second rescue, release all jailed Thieves, and protect them for 3 seconds
- AI result: the server validates rescue requests and position for the full countdown, cancels rescues when the rescuer leaves jail or is tagged, releases jailed players to nearby tiles, and prevents Police tags while released Thieves are protected. The board and player cards show a shield, Protected label and countdown; live announcements report rescue and protection events.
- What I had to change or research: rescue and protection deadlines use server timers and are included in the shared match state. A protected Thief remains free for the Police win check.
- Test: syntax and diff checks passed; direct rule checks cover request eligibility, rescue cancellation, release positions, protection and tagging after protection ends. To test with three side-by-side windows, run `npm start`, create a room in window 1 and join from windows 2 and 3. Start with three players (one Police and two Thieves). Have a Thief stand on jail and press Open jail; check the shared 2-second countdown, then test cancellation by stepping off jail or having Police tag the rescuer. For success, jail the other Thief, return a free Thief to jail and hold the rescue through completion. Confirm every jailed Thief is released next to jail, sees Protected with a shield and countdown, cannot be tagged during protection, and can be tagged after it ends.
- Commit:
