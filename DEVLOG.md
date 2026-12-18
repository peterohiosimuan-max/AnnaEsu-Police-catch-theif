# DevChallenge3 - Development Log

## Project idea
Multiplayer Police Catch Thief, a Nigerian childhood game, with a shared map, a jail and rescue mechanic.

## Game spec
- 2–6 players; the host creates a room and shares its code.
- The server assigns roles and a randomized shared map.
- Police tag free thieves into jail. A free thief can open jail after 2 seconds; released thieves get 3 seconds of protection.
- Police win when every thief is jailed. Thieves win when the 120-second round ends with a free thief, or when all Police leave.
- Server validates movement, tags, rescues, disconnect grace and round results.

## Session 1 - 01/12/2026
- Goal: Set up the repository and development log.
- Prompt (short version): Manual setup; no AI prompt.
- What I built: Initial repository and development log.
- What I could NOT verify: No application existed to test.
- My test result: Not recorded.
- Commit: `4a02eec Create DEVLOG.md`

## Session 2 - 01/12/2026
- Goal: Choose a game idea that fits the brief.
- Prompt (short version): Suggest game ideas, then Nigerian outdoor games.
- What I built: Chose Police Catch Thief and documented jail, rescue, tagging during rescue and temporary protection rules.
- What I could NOT verify: No playable game existed yet.
- My test result: Not recorded.
- Commit: `e37212c Update devlog with game spec`

## Session 3 - (date not recorded)
- Goal: Plan the architecture and technology before implementation.
- Prompt (short version): Explain the stack, client/server messages, build steps and risks for the supplied game spec.
- What I built: Architecture planning; no code was recorded for this session.
- What I could NOT verify: The planned architecture had not yet been implemented or tested.
- My test result: Not recorded.
- Commit: `71e7dea Initial commit` (repository baseline; no separate session commit is recorded)

## Session 4 - 04/12/2026
- Goal: Build the first styled lobby and keyboard movement prototype.
- Prompt (short version): Make a bright responsive party game prototype in plain HTML/CSS/JS with wall-blocked keyboard and touch movement; commit and stop.
- What I built: Styled lobby, practice grid, labeled Police bean, keyboard/touch controls and later viewport/bean polish.
- What I could NOT verify: Multiplayer play was not part of this prototype.
- My test result: Not recorded.
- Commit: `375aef2 Build styled lobby and movement prototype`; `6100062 Polish viewport grid and bean movement`

## Session 5 - 04/12/2026
- Goal: Add a live room lobby and fix its interaction issues.
- Prompt (short version): Add Express/Socket.IO rooms, live player lists and host start; document how to run and test.
- What I built: Room creation/joining and live roster; fixed the shared module scope clash, inactive-looking buttons, missing favicon and keyboard keys being blocked in text fields.
- What I could NOT verify: No personal test result was recorded for the multi-window steps in the notes.
- My test result: Not recorded.
- Commit: `8919e4d Add Express and Socket.IO room lobby`; `e327d60 Fix practice map and lobby button states`; `dc80815 Allow typing while preserving map movement`

## Session 6 - 09/12/2026
- Goal: Redesign the client as a bright, playful three-screen party game.
- Prompt (short version): Visual redesign only; keep server behavior, add responsive Home/Lobby/Game screens and accessibility, no installs, commit and stop.
- What I built: Saturated outlined design, responsive lobby and game placeholder, room-code copy and accessible labels/states.
- What I could NOT verify: The game screen was still a placeholder; live gameplay was not implemented.
- My test result: Not recorded.
- Commit: `34a96f9 Redesign party game screens`

## Session 7 - 09/12/2026
- Goal: Start matches with server-assigned roles and a randomized shared map.
- Prompt (short version): Add four map templates, host selection/Random, shared roles and spawns; no movement yet.
- What I built: Four maps, randomized layouts/spawns and role assignment. The existing log records syntax checks and 400 generated-match/path checks.
- What I could NOT verify: Personal browser testing was not recorded.
- My test result: Not recorded.
- Commit: `d253c45 Generate randomized match maps and roles`

## Session 8 - 09/12/2026
- Goal: Add server-authoritative networked movement.
- Prompt (short version): Add distant role spawns, Police freeze countdown, keyboard/touch controls, validated movement and disconnect/reconnect support.
- What I built: Validated shared movement and accessible event announcements; thieves spawn at least five tested path tiles from Police. The existing log records checks across 500 generated matches.
- What I could NOT verify: Personal browser testing was not recorded; the reconnect test was only written as a test plan.
- My test result: Not recorded.
- Commit: `20027b2 Add server-authoritative player movement`

## Session 9 - 10/12/2026
- Goal: Add tagging, jail state and Police win condition.
- Prompt (short version): Tag thieves on overlap, send them to jail, show state/scores and end the round when all are jailed.
- What I built: Server-authoritative tagging, jailed state, scoreboard and Police game-over screen.
- What I could NOT verify: Rescue and protection were not part of this session; the reason text duplication was observed and is fixed in Session 11.
- My test result: Tagging worked and the Police win screen appeared; the reason text appeared twice.
- Commit: `41b3727 Add tagging and police win condition`

## Session 10 - 10/12/2026
- Goal: Add a timed jail rescue and temporary protection.
- Prompt (short version): Let a free thief hold jail for a 2-second rescue, release jailed thieves and protect them for 3 seconds.
- What I built: Server-validated rescue, cancellation rules, release positions, protection and shared status displays.
- What I could NOT verify: Rescue cancellation and tagging after protection ends have not yet been tested.
- My test result: Rescue worked: Open jail released the jailed thief next to the jail with a shield, Protected label and 3-second countdown, and the scoreboard updated. Protection blocked tagging. Not yet tested: rescue cancellation and tagging after protection ends. Issues: the Protected label covers the bean and the labels on beans are too small.
- Commit: `e066bd1 Add jail rescue and protection`

## Session 11 - 10/12/2026
- Goal: Add the 120-second round timer, disconnect grace and team win rules; clean lobby reset and game-over announcement.
- Prompt (short version): Add server timer, thief win, 20-second same-name reconnect, team wins on departures, host handoff, clean reset, fix duplicate reason and update the devlog/presentation notes.
- What I built: Server-owned deadline and win result; client countdown; 20-second bean retention and same-name/code reconnect; expiry and host notifications; timer/rescue/protection/disconnect reset; one visible game-over reason with a screen-reader-only announcement.
- What I could NOT verify: The requested visible notices, their live-region announcements, HOST badge/button refresh and round-summary values have not been tested after this fix.
- My test result: Thieves win by timer worked (reason shown once; Back to lobby worked). Host leaving worked technically (another player became host) but no message told the other players. Found by testing with three windows; fix requested. Not yet tested: visible host/disconnect/rejoin/expiry notices, screen-reader announcements, badge/button transfer across lobby/game/game over, and round-summary accuracy.
- Bug found: When the host disconnected, the next player became host but the rest of the room was not told.
- Cause: The server changed `hostId` and included it with a generic match update; it did not send a `hostChanged` event. The client used the host ID to reveal host-only controls but put disconnect text only in the visually hidden live region. The match disconnect path also skipped the lobby refresh, leaving its HOST badge stale.
- Fix: Broadcast `hostChanged` with both host names and the new host ID, refresh lobby state, and show host/disconnect/rejoin/expiry messages in a six-second visible banner that is also a live region. Add caught players, free-thief count and elapsed time to the game-over summary.
- Commit: `91fe805 Add timer and disconnect rules`; `6c05420 Announce host changes and round summary`

## Session 12 - 15/12/2026
- Goal: Prepare the project for free deployment on Render.
- Prompt (short version): Configure the server for Render, add a health endpoint, document local play and deployment, and commit without changing game logic.
- What I built: Bound the server to `0.0.0.0` using Render's `PORT` (default 3000), added `/health`, declared the Node engine range, and documented gameplay, local startup, and Render's free service setup and sleep behavior.
- What I could NOT verify: Other deployment environments were not part of this live test.
- My test result: AnnaEsu_PCT is deployed live on Render at https://annaesu-pct.onrender.com/. Verified across two real devices: room creation and joining, movement, tagging, jail rescue, and win conditions all worked live.
- Commit: Deployment preparation (this session)

## Session 13 - 15/12/2026
- Goal: Apply playtest feedback, improve mobile play and add party-game features while preserving server-authoritative match rules.
- Prompt (short version): Improve character alignment and names, responsive mobile controls, bush stealth, emotes and sprint; document the changes and commit.
- What I built: Limited names to 12 characters; enlarged centered tile characters with contained player names and jailed labels; expanded the mobile board and added held touch movement and short movement interpolation. Added bush hiding for distant Police, room-wide rate-limited emotes and a server-validated two-tile sprint with an eight-second cooldown.
- What I could NOT verify: Interaction of the new features with disconnect/reconnect and host handoff was not included in this feature test.
- My test result: Classmate playtest feedback and the new features were verified live. Characters are centered and enlarged inside tiles with contained 12-character player names; mobile framing and hold-to-move controls work cleanly; bush stealth conceals thieves in bushes from distant Police; quick-chat emotes display cleanly; and the eight-second cooldown sprint works properly.
- Commit: (this session)

## Session 14 - 18/12/2026
- Goal: Run a complete live end-to-end playtest across a laptop and phone.
- Test environment: Live Render deployment at https://annaesu-pct.onrender.com/; laptop + phone.
- My test result: Every checklist item passed: create and join by room code; start with assigned roles and a random map; movement on both devices using keyboard and on-screen pad; wall blocking; tagging and jail; Police win; Back to lobby and a clean second round; jail rescue with 3-second protection; rescue cancellation; Thieves win on the timer; names inside tiles; bush stealth; emotes; sprint cooldown; rejoin within 20 seconds; host leaving; and an error message for a wrong room code.

## Problems and fixes

| Problem | Cause | How it was found | Fix |
|---|---|---|---|
| Module scope clash | Two classic scripts declared the same top-level `const` in one page scope. | The client script failed to parse and the map appeared as a thin bar. | Load the client scripts as ES modules. |
| Buttons without active state | Button disabled/enabled styling did not respond clearly to form values. | Lobby visual check after entering fields. | Update disabled state from input and add enabled, hover, pressed and focus styling. |
| WASD not typeable | The global movement handler prevented defaults while a text field was focused. | Typing W/A/S/D and moving the caret in the name/code fields. | Ignore movement keys in inputs and other controls; prevent defaults only for handled movement. |
| Thief spawn too close to Police | Initial spawn selection did not maximize separation. | Match-map review found role starts too close. | Choose reachable thief starts farthest from Police; later checks recorded minimum path distance of five tiles. |
| Codex connection timeouts | The home network blocked/timed out an HTTPS request while the websocket worked. | `codex doctor` showed the HTTPS timeout and the service status page showed no outage. | Switched to a phone hotspot; the connection worked. |

## Prompting lessons
- Work in small steps and stop at a clear checkpoint.
- Include the exact error message and what action caused it.
- Ask for the root cause before asking for a fix.
- State what must stay unchanged and what is out of scope.
- Give concrete acceptance checks and ask for unknowns to be recorded instead of guessed.
