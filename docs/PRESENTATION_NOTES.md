# Presentation Notes

## Slide 1 — The idea
- Police Catch Thief, inspired by a Nigerian childhood game.
- Shared map, jail, risky rescue and teamwork make it a multiplayer game.

## Slide 2 — Tools and technologies
- Codex for implementation support; Git for checkpoints and history.
- Browser client: HTML, CSS and JavaScript.
- Node.js server: Express serves the client; Socket.IO sends live room and match updates.

## Slide 3 — Prompt strategy
- Break the project into small sessions with a clear stop point.
- Specify constraints, accessible behavior and what counts as done.
- Report exact errors and ask for root cause before changing code.

## Slide 4 — Key prompts
- Plan architecture and client/server messages before coding.
- Build the live room, randomized shared map and server-controlled movement in steps.
- Add tagging, rescue/protection, then timer and disconnect rules.

## Slide 5 — What I researched
- How a server can own game state and validate player movement.
- How Socket.IO rooms broadcast shared state.
- Accessible keyboard/touch controls and screen-reader announcements.
- Randomized maps, reachable spawns and path distance.
- Hold-to-move touch controls, bush stealth, cooldown sprint and rate-limited quick chat.

## Slide 6 — Failures and fixes
- Duplicate module declarations stopped a client script; ES modules fixed scope.
- Movement keys blocked text input; focus checks fixed typing.
- Police/thief spawns were too close; spawn selection now favors distant reachable tiles.
- Codex connection timed out on the home network; a phone hotspot fixed it.

## Slide 7 — Architecture
- Browser sends room, movement, rescue and lobby actions over Socket.IO.
- Node server owns rooms, roles, positions, tags, rescue/protection deadlines and round result.
- Clients render the shared match and their accessible controls/announcements.

## Slide 8 — Demo
- Live game: <https://annaesu-pct.onrender.com/>. Open the link about one minute before presenting so a sleeping free instance can wake up.
- Open three browser windows; create a room and join from the other two.
- Start and identify roles; demonstrate movement, tagging, rescue/protection and score.
- Demonstrate a disconnect/rejoin and host handoff; let the timer finish only if time permits.
- Show bush hiding, quick-chat emotes and the sprint cooldown during the match.

## Slide 9 — Lessons
- Small milestones made problems easier to locate and preserve working versions.
- Exact errors and root-cause questions produced more focused fixes.
- Multi-window play and accessibility need deliberate manual checks.
- Next: live-test the new mobile controls and party features alongside the existing multiplayer rules.
