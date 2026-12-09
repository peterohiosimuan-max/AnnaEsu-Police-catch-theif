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
  socket.emit("start-game", (result) => {
    if (result.error) showError(result.error);
  });
});

socket.on("lobby", (room) => {
  homeScreen.hidden = true;
  lobbyScreen.hidden = room.started;
  gameScreen.hidden = !room.started;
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
    avatar.innerHTML = "<i></i><i></i>";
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
