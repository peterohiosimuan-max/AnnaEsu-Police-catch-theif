# Jellybean Yard

Jellybean Yard is a browser-based multiplayer version of Police Catch Thief, a Nigerian childhood chase game. Players meet in a shared room, get assigned to Police or Thieves, and chase across a randomly selected map. Police win by catching every thief. Thieves win if at least one remains free when the two-minute round ends.

## How to play

1. Enter a player name and create a room. Share the room code with 1–5 other players, who can join using that code.
2. The host starts the game and chooses a map (or Random).
3. Move with the arrow keys or W, A, S, D. On touch screens, hold an on-screen arrow to keep moving.
4. Use Sprint to dash up to two tiles in your last movement direction; it recharges after eight seconds. Tap a quick-chat emote to send it to the room (emotes have a short rate limit).
5. Thieves standing in bushes are hidden from Police more than two tiles away; teammates and nearby Police can still see them.
6. Police tag thieves by moving onto their tile. A free thief can hold at the jail for two seconds to release jailed teammates; released thieves have three seconds of protection.
7. The round lasts two minutes. Police win if every thief is jailed; otherwise the thieves win when time runs out.

## Run locally

Install the dependencies and start the server:

```sh
npm install
npm start
```

Open <http://localhost:3000> in a browser. The server uses `PORT` when provided and otherwise defaults to port 3000.

## Deploy on Render

1. Push this project to a GitHub or GitLab repository.
2. In Render, choose **New → Web Service** and connect the repository.
3. Select the **Free** instance type.
4. Set the build command to `npm install`.
5. Set the start command to `npm start`.
6. Create the Web Service and wait for its deploy to finish. Open the live game at <https://annaesu-pct.onrender.com/>.

Free instances can sleep after inactivity and may take about a minute to wake up. Open <https://annaesu-pct.onrender.com/> about one minute before playing so the service has time to start.
