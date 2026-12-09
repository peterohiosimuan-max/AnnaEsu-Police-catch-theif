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
const countdownBanner = document.querySelector("#get-ready");
const countdownNumber = document.querySelector("#get-ready-number");
const countdownSr = document.querySelector("#countdown-sr");
const gameEvents = document.querySelector("#game-events");
const createButton = createForm.querySelector('button[type="submit"]');
const joinButton = joinForm.querySelector('button[type="submit"]');
let currentMatch = null;
let myPlayerId = null;
let moveSequence = 0;
let countdownTimer = null;
let countdownLastValue = null;
let renderedRoundStart = null;
let lastMoveAnnouncementAt = 0;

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

function renderBean(role, extraClass = "") {
  const bean = document.createElement("span");
  bean.className = `map-bean ${role.toLowerCase()} ${extraClass}`.trim();
  bean.setAttribute("aria-hidden", "true");
  bean.innerHTML = '<i></i><i></i><b class="bean-arm arm-left"></b><b class="bean-arm arm-right"></b><b class="bean-foot foot-left"></b><b class="bean-foot foot-right"></b>';
  const accessory = document.createElement("b");
  if (role === "Police") {
    accessory.className = "police-cap";
    bean.append(accessory);
    const badge = document.createElement("b");
    badge.className = "badge";
    badge.textContent = "★";
    bean.append(badge);
  } else {
    accessory.className = "thief-mask";
    bean.append(accessory);
  }
  return bean;
}

function startCountdown(until) {
  if (countdownTimer) window.clearInterval(countdownTimer);
  countdownLastValue = null;
  const update = () => {
    const seconds = Math.max(0, Math.ceil((until - Date.now()) / 1000));
    if (seconds > 0) {
      countdownBanner.hidden = false;
      countdownNumber.textContent = String(seconds);
      if (countdownLastValue !== seconds) {
        countdownSr.textContent = `Police are frozen for ${seconds} second${seconds === 1 ? "" : "s"}. Thieves can move.`;
        countdownLastValue = seconds;
      }
      return;
    }
    countdownBanner.hidden = true;
    if (countdownLastValue !== 0) {
      countdownSr.textContent = "Police are ready. Everyone can move.";
      countdownLastValue = 0;
    }
    window.clearInterval(countdownTimer);
    countdownTimer = null;
  };
  update();
  if (countdownLastValue !== 0) countdownTimer = window.setInterval(update, 100);
}

function renderMatch(match, myId, event = null) {
  if (!match) return;
  currentMatch = match;
  if (myId) myPlayerId = myId;
  const { map, players } = match;
  const activePlayers = players.filter((player) => player.connected !== false);
  mapTitle.textContent = map.name;
  mapWaiting.hidden = true;
  boardFrame.replaceChildren();
  boardFrame.setAttribute("aria-label", `${map.name} match map`);
  boardFrame.style.setProperty("--map-floor", map.theme.floor);
  boardFrame.style.setProperty("--map-wall", map.theme.wall);
  boardFrame.style.setProperty("--map-bush", map.theme.bush);
  boardFrame.style.setProperty("--map-jail", map.theme.jail);

  const occupants = new Map();
  activePlayers.forEach((player) => {
    const point = player.position || player.spawn;
    const key = `${point.row},${point.col}`;
    if (!occupants.has(key)) occupants.set(key, []);
    occupants.get(key).push(player);
  });
  const grid = document.createElement("div");
  grid.className = "match-map-grid";
  grid.setAttribute("role", "grid");
  grid.tabIndex = 0;
  grid.setAttribute("aria-label", `${map.name}, walls, bushes, central jail and player spawn points`);
  map.grid.forEach((line, rowIndex) => [...line].forEach((kind, colIndex) => {
    const tile = document.createElement("div");
    const onTile = occupants.get(`${rowIndex},${colIndex}`) || [];
    const tileType = kind === "#" ? "wall" : kind === "B" ? "bush" : kind === "J" ? "jail" : "floor";
    tile.className = `map-tile ${tileType}${onTile.length ? " occupied" : ""}`;
    tile.setAttribute("role", "gridcell");
    const label = kind === "#" ? "Wall" : kind === "B" ? "Bush" : kind === "J" ? "Jail" : "Open path";
    tile.setAttribute("aria-label", onTile.length
      ? `${onTile.map((player) => `${player.name}, ${player.role}`).join(" and ")}, row ${rowIndex + 1}, column ${colIndex + 1}`
      : `${label}, row ${rowIndex + 1}, column ${colIndex + 1}`);
    if (onTile.length) {
      const beans = document.createElement("span");
      beans.className = "tile-beans";
      onTile.forEach((player) => beans.append(renderBean(player.role, event?.playerId === player.id ? "hop" : "")));
      tile.append(beans);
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
  activePlayers.forEach((player) => {
    const row = document.createElement("li");
    row.className = `match-player ${player.role.toLowerCase()}`;
    const bean = renderBean(player.role);
    bean.className = `avatar ${player.role.toLowerCase()}`;
    const label = document.createElement("span");
    label.className = "match-player-name";
    label.textContent = player.name;
    const role = document.createElement("strong");
    role.className = `role-chip ${player.role.toLowerCase()}`;
    role.textContent = player.role;
    const spawn = document.createElement("small");
    const position = player.position || player.spawn;
    spawn.textContent = `Position ${position.row + 1}, ${position.col + 1}`;
    row.append(bean, label, role, spawn);
    matchPlayersList.append(row);
  });

  if (match.roundStartedAt !== renderedRoundStart) {
    renderedRoundStart = match.roundStartedAt;
    const ownPlayer = players.find((player) => player.id === myPlayerId);
    if (ownPlayer) {
      const announcement = `You are ${ownPlayer.role}!`;
      roundAnnouncement.textContent = announcement;
      roundAnnouncement.hidden = false;
      roundAnnouncementSr.textContent = announcement;
      window.setTimeout(() => { roundAnnouncement.hidden = true; }, 4500);
    }
    startCountdown(match.policeFrozenUntil);
  }
}

function requestMove(direction) {
  const player = currentMatch?.players.find((entry) => entry.id === myPlayerId && entry.connected !== false);
  if (!player || gameScreen.hidden) return;
  if (player.role === "Police" && Date.now() < currentMatch.policeFrozenUntil) return;
  moveSequence += 1;
  socket.emit("move-request", { direction, sequence: moveSequence });
}

document.addEventListener("keydown", (event) => {
  if (!currentMatch || gameScreen.hidden || event.ctrlKey || event.altKey || event.metaKey) return;
  const target = event.target;
  if (target instanceof Element && (target.closest("input, textarea, select, button, [contenteditable='true']") || target.isContentEditable)) return;
  const directions = {
    ArrowUp: "up", w: "up", W: "up",
    ArrowDown: "down", s: "down", S: "down",
    ArrowLeft: "left", a: "left", A: "left",
    ArrowRight: "right", d: "right", D: "right"
  };
  const direction = directions[event.key];
  if (!direction) return;
  event.preventDefault();
  requestMove(direction);
});

document.querySelectorAll("[data-direction]").forEach((button) => {
  button.addEventListener("click", () => requestMove(button.dataset.direction));
});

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

socket.on("match-state", ({ match, event } = {}) => {
  renderMatch(match, myPlayerId, event);
  if (!event) return;
  if (event.type === "disconnect") gameEvents.textContent = `${event.name} disconnected.`;
  if (event.type === "reconnect") gameEvents.textContent = `${event.name} reconnected.`;
  if (event.type === "move" && Date.now() - lastMoveAnnouncementAt >= 2200) {
    lastMoveAnnouncementAt = Date.now();
    gameEvents.textContent = `${event.name} moved.`;
  }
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
