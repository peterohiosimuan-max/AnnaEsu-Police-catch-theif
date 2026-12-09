"use strict";

const socket = window.io();
const roomCode = document.querySelector("#room-code");
const playerList = document.querySelector("#player-list");
const playerCount = document.querySelector("#player-count");
const status = document.querySelector("#lobby-status");
const lobbyStatus = document.querySelector("#lobby-status-lobby");
const createForm = document.querySelector("#create-form");
const joinForm = document.querySelector("#join-form");
const startButton = document.querySelector("#start-button");
const createName = document.querySelector("#create-name");
const joinName = document.querySelector("#join-name");
const joinCode = document.querySelector("#join-code");
const playerName = document.querySelector("#player-name");
const homeScreen = document.querySelector("#home-screen");
const lobbyScreen = document.querySelector("#lobby-screen");
const gameScreen = document.querySelector("#game-screen");
const waitingNote = document.querySelector("#waiting-note");
const copyButton = document.querySelector("#copy-button");
const mapChoiceWrap = document.querySelector("#map-choice-wrap");
const mapChoice = document.querySelector("#map-choice");
const boardFrame = document.querySelector("#board-frame");
const matchPlayersList = document.querySelector("#match-players");
const mapTitle = document.querySelector("#map-title");
const mapWaiting = document.querySelector("#map-waiting");
const roundAnnouncement = document.querySelector("#round-announcement");
const roundAnnouncementSr = document.querySelector("#round-announcement-sr");
const createButton = createForm.querySelector('button[type="submit"]');
const joinButton = joinForm.querySelector('button[type="submit"]');

function updateFormButtons() {
  createName.value = playerName.value;
  joinName.value = playerName.value;
  createButton.disabled = !playerName.value.trim();
  joinButton.disabled = !playerName.value.trim() || !joinCode.value.trim();
}

playerName.addEventListener("input", updateFormButtons);
joinCode.addEventListener("input", updateFormButtons);

function showError(message) {
  status.textContent = message;
  lobbyStatus.textContent = message;
}

createForm.addEventListener("submit", (event) => {
  event.preventDefault();
  socket.emit("create-room", playerName.value, (result) => {
    if (result.error) showError(result.error);
  });
});

joinForm.addEventListener("submit", (event) => {
  event.preventDefault();
  socket.emit("join-room", { name: playerName.value, code: joinCode.value }, (result) => {
    if (result.error) showError(result.error);
  });
});

startButton.addEventListener("click", () => {
  socket.emit("start-game", mapChoice.value, (result) => {
    if (result.error) showError(result.error);
  });
});

function renderMatch(match, myId) {
  if (!match) return;
  const { map, players } = match;
  mapTitle.textContent = map.name;
  mapWaiting.hidden = true;
  boardFrame.replaceChildren();
  boardFrame.setAttribute("aria-label", `${map.name} match map`);
  boardFrame.style.setProperty("--map-floor", map.theme.floor);
  boardFrame.style.setProperty("--map-wall", map.theme.wall);
  boardFrame.style.setProperty("--map-bush", map.theme.bush);
  boardFrame.style.setProperty("--map-jail", map.theme.jail);

  const spawns = new Map(players.map((player) => [`${player.spawn.row},${player.spawn.col}`, player]));
  const grid = document.createElement("div");
  grid.className = "match-map-grid";
  grid.setAttribute("role", "grid");
  grid.setAttribute("aria-label", `${map.name}, walls, bushes, central jail and player spawn points`);
  map.grid.forEach((line, rowIndex) => [...line].forEach((kind, colIndex) => {
    const tile = document.createElement("div");
    const player = spawns.get(`${rowIndex},${colIndex}`);
    const tileType = kind === "#" ? "wall" : kind === "B" ? "bush" : kind === "J" ? "jail" : "floor";
    tile.className = `map-tile ${tileType}${player ? ` spawn ${player.role.toLowerCase()}` : ""}`;
    tile.setAttribute("role", "gridcell");
    const label = kind === "#" ? "Wall" : kind === "B" ? "Bush" : kind === "J" ? "Jail" : "Open path";
    tile.setAttribute("aria-label", player
      ? `${player.name}, ${player.role}, spawn row ${rowIndex + 1}, column ${colIndex + 1}`
      : `${label}, row ${rowIndex + 1}, column ${colIndex + 1}`);
    if (player) {
      const marker = document.createElement("span");
      marker.className = `spawn-marker ${player.role.toLowerCase()}`;
      marker.textContent = player.role === "Police" ? "P" : "T";
      marker.setAttribute("aria-hidden", "true");
      tile.append(marker);
    } else if (kind === "J") {
      const jailLabel = document.createElement("span");
      jailLabel.className = "jail-label";
      jailLabel.textContent = "JAIL";
      jailLabel.setAttribute("aria-hidden", "true");
      tile.append(jailLabel);
    }
    grid.append(tile);
  }));
  boardFrame.append(grid);

  matchPlayersList.replaceChildren();
  players.forEach((player) => {
    const row = document.createElement("li");
    row.className = `match-player ${player.role.toLowerCase()}`;
    const bean = document.createElement("span");
    bean.className = `avatar ${player.role.toLowerCase()}`;
    bean.setAttribute("aria-hidden", "true");
    bean.innerHTML = '<i></i><i></i><b class="bean-arm arm-left"></b><b class="bean-arm arm-right"></b><b class="bean-foot foot-left"></b><b class="bean-foot foot-right"></b>';
    const costume = document.createElement("span");
    if (player.role === "Police") {
      costume.className = "police-cap";
      bean.append(costume);
      const badge = document.createElement("span");
      badge.className = "badge";
      badge.textContent = "★";
      bean.append(badge);
    } else {
      costume.className = "thief-mask";
      bean.append(costume);
    }
    const label = document.createElement("span");
    label.className = "match-player-name";
    label.textContent = player.name;
    const role = document.createElement("strong");
    role.className = `role-chip ${player.role.toLowerCase()}`;
    role.textContent = player.role;
    const spawn = document.createElement("small");
    spawn.textContent = `Spawn ${player.spawn.row + 1}, ${player.spawn.col + 1}`;
    row.append(bean, label, role, spawn);
    matchPlayersList.append(row);
  });

  const ownPlayer = players.find((player) => player.id === myId);
  if (ownPlayer) {
    const announcement = `You are ${ownPlayer.role}!`;
    roundAnnouncement.textContent = announcement;
    roundAnnouncement.hidden = false;
    roundAnnouncementSr.textContent = announcement;
    window.setTimeout(() => { roundAnnouncement.hidden = true; }, 4500);
  }
}

socket.on("lobby", (room) => {
  homeScreen.hidden = true;
  lobbyScreen.hidden = room.started;
  gameScreen.hidden = !room.started;
  mapChoiceWrap.hidden = room.hostId !== room.me;
  roomCode.textContent = room.code;
  copyButton.textContent = "Copy code";
  playerCount.textContent = `${room.players.length} / 6`;
  playerList.replaceChildren();

  room.players.forEach((player) => {
    const row = document.createElement("li");
    row.className = "player-row";
    const avatar = document.createElement("span");
    avatar.className = "avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.innerHTML = '<i></i><i></i><b class="bean-arm arm-left"></b><b class="bean-arm arm-right"></b><b class="bean-foot foot-left"></b><b class="bean-foot foot-right"></b>';
    const name = document.createElement("span");
    name.className = "player-name";
    name.textContent = player.name;
    if (player.id === room.me) {
      const you = document.createElement("small");
      you.textContent = "You";
      name.append(you);
    }
    row.append(avatar, name);
    if (player.id === room.hostId) {
      const host = document.createElement("span");
      host.className = "host-tag";
      host.textContent = "HOST";
      row.append(host);
    }
    playerList.append(row);
  });

  for (let i = room.players.length; i < 6; i += 1) {
    const slot = document.createElement("li");
    slot.className = "empty-slot";
    const plus = document.createElement("span");
    plus.className = "plus";
    plus.setAttribute("aria-hidden", "true");
    plus.textContent = "+";
    const label = document.createElement("span");
    label.textContent = i === room.players.length ? "Waiting for a friend…" : "Room for more players";
    slot.append(plus, label);
    playerList.append(slot);
  }

  createForm.hidden = true;
  joinForm.hidden = true;
  startButton.hidden = room.hostId !== room.me;
  waitingNote.hidden = room.hostId === room.me || room.started;
  startButton.disabled = room.players.length < 2 || room.started;
  lobbyStatus.textContent = room.started
    ? "The room is ready. Game play will be added in a later step."
    : room.hostId === room.me
      ? room.players.length < 2 ? "Share the room code; you need 2 players to start." : "Everyone is here. Start when ready."
      : "Waiting for the host to start the game.";
  if (room.started) renderMatch(room.match, room.me);
});

copyButton.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(roomCode.textContent);
    copyButton.textContent = "Copied!";
  } catch {
    lobbyStatus.textContent = `Room code: ${roomCode.textContent}. Select and copy it to share.`;
  }
});

socket.on("connect_error", () => showError("Could not connect to the server. Refresh to try again."));
