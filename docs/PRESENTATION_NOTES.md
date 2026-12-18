# Presentation Notes

Live game: https://annaesu-pct.onrender.com/ (open it about one minute
before presenting: the free instance sleeps and takes about a minute to
wake up). Repo: AnnaEsu-Police-catch-theif on GitHub.

## Slide 1 - The idea
- Brief: a multiplayer game on a shared random map, built with AI agents.
- First idea: a geography quiz (flags and capitals). I dropped it because
  it barely used the shared map the brief asks for.
- Chosen idea: Police Catch Thief, a Nigerian childhood game, with a jail.
  Police tag thieves, thieves can rescue each other, and the server
  decides the winner.
- I added the rescue rules myself: stand on the jail for 2 seconds and
  press Open, 3 seconds of protection after being freed, and police can
  still tag a rescuer.

## Slide 2 - AI tools used
- Claude (chat): brainstorming the game, planning the steps, writing and
  reviewing my prompts, debugging from my screenshots and error messages.
- Codex CLI (OpenAI): the development agent that wrote and committed the
  code, step by step.
- Gemini CLI: tried first as the agent, but Google rejected the login, so
  I switched to Codex.
- Gemini (chat): used in the final phase, after my Claude daily limit ran
  out, for the deployment steps and the last features.
- Git + GitHub Desktop: a checkpoint after every step, so I could roll
  back.

## Slide 3 - How I worked
- Small steps, each with a clear stop point and a commit.
- First prompt: plan the architecture and messages, no code yet.
- Constraints in every prompt: server decides everything, accessible
  behavior, "ask before installing".
- When something broke: give the agent the exact error and ask for the
  root cause before changing code.
- Test after every step, in several windows and later on two real
  devices.

## Slide 4 - Did the first result work?
| Step | First result | What I had to do |
|------|--------------|------------------|
| Step 1: lobby and moving bean | Worked | Nothing |
| Step 2: Express + Socket.IO rooms | Lobby worked, but the map and buttons broke | Found the console error (duplicate `status` declaration), asked for root cause, agent switched to ES modules |
| Visual redesign | Worked, much better than my first version | Noted small issues (label sizes, contrast) |
| Maps and roles | Worked, 4 map templates | Noticed the thief spawned too close to police |
| Movement | Worked | Fixed the spawn distance and added a police countdown |
| Tagging and jail | Worked | Reason text appeared twice on the game over screen |
| Rescue and protection | Worked | Noted labels too small |
| Timer, disconnects | Timer and rejoin worked | Host handoff worked but gave no message to other players, so I asked for a fix; I re-tested it live and it works |
| Deployment on Render | Worked | Needed the hotspot while building with Codex |

## Slide 5 - What I researched and what the AI chose
- The AI chose the stack (Node.js, Express, Socket.IO, plain HTML/CSS/JS).
  I did not study these before starting.
- Before approving the plan, I asked the agent to explain each technology
  in two plain sentences.
- I verified the behaviour by testing: several windows, then two real
  devices, and watching the browser console.
- Decisions I made myself: the game and its rules, the jail click, the
  protection time, bush hiding at 2 tiles, the map themes, and moving
  to a phone-friendly layout after classmates tested it.
- Where I ended up learning something: why the server must own the game
  state (so clients cannot cheat), and how a duplicate global variable
  can stop a whole script.

## Slide 6 - Failures and fixes
- Duplicate `status` variable stopped a client script, so the map did not
  render. Found in the browser console. Fix: ES modules.
- Buttons had no visible active state. Fix: clear disabled, enabled,
  hover, pressed and focus styles.
- The movement keys blocked typing W, A, S, D in the name field. Fix:
  ignore keys when an input has focus.
- Thieves spawned too close to the police. Fix: far spawns plus a
  3-second police countdown.
- When the host left, another player became host but nobody was told.
  Found by testing with three windows. Fix: a host-change message for
  everyone and the new host. Re-tested live: works.
- Classmate playtest: names should be shown under the characters, long
  names must stay inside the tile, and the map was too small on mobile.
  Fixed with centered larger beans, a 12-character name limit and a better
  mobile layout.
- Tooling: Gemini CLI login rejected (switched to Codex); Codex timed out
  on my home network (fixed by using a phone hotspot).

## Slide 7 - Architecture
- Browser: HTML, CSS and JavaScript. Sends actions only: join, start,
  move, open jail, emote, sprint.
- Node.js + Express: serves the client and a /health check.
- Socket.IO: live rooms and updates.
- The server owns everything: rooms, roles, map, positions, tags, jail,
  rescue and protection timers, the round timer and the winner. Clients
  only draw the result, so players cannot cheat.
- Hosting: one free Render web service. Rooms live in memory, so they
  disappear if the server restarts.

## Slide 8 - Accessibility and usability
- Roles shown by color, shape and text label, never color alone.
- Keyboard (arrows, WASD) and touch controls, including hold-to-move.
- Screen reader announcements for key events.
- Reduced motion respected; visible focus rings.
- Known limits: some text contrast and the small status labels still
  need work.

## Slide 9 - Live demo
- Open the link a minute early; keep `npm start` ready as a backup.
- Laptop plus phone (and a classmate if possible).
- Create a room, join, start, show roles and the map.
- Show movement, a tag, a rescue with protection, bush hiding, an emote
  and the sprint cooldown.
- Show the win screen, then Back to lobby.
- Disconnect and rejoin, and the host leaving, if time permits.

## Slide 10 - Lessons and next steps
- Small milestones made bugs easy to find and easy to roll back.
- Exact error messages gave better fixes than describing the symptom.
- The agent's code often worked but had gaps it did not mention, such as
  the spawn distance and the missing host message, so manual testing was
  essential.
- Real players found problems I missed (names, mobile size).
- Next: better text contrast, smaller or clearer status labels, smoother
  movement, more map themes and saved match results.