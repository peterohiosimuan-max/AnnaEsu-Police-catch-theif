"use strict";

const socket = window.io();
const roomCode = document.querySelector("#room-code");
const playerList = document.querySelector("#player-list");
const playerCount = document.querySelector("#player-count");
const status = document.querySelector("#lobby-status");
const createForm = document.querySelector("#create-form");
const joinForm = document.querySelector("#join-form");
const startButton = document.querySelector("#start-button");
const createName = document.querySelector("#create-name");
const joinName = document.querySelector("#join-name");
const joinCode = document.querySelector("#join-code");
const createButton = createForm.querySelector('button[type="submit"]');
const joinButton = joinForm.querySelector('button[type="submit"]');
let currentRoom = null;

function updateFormButtons() {
  createButton.disabled = !createName.value.trim();
  joinButton.disabled = !joinName.value.trim() || !joinCode.value.trim();
}

[createName, joinName, joinCode].forEach((input) => input.addEventListener("input", updateFormButtons));

function showError(message) {
  status.textContent = message;
}

createForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = createName.value;
  socket.emit("create-room", name, (result) => {
    if (result.error) showError(result.error);
  });
});

joinForm.addEventListener("submit", (event) => {
  event.preventDefault();
  socket.emit("join-room", {
    name: joinName.value,
    code: joinCode.value
  }, (result) => {
    if (result.error) showError(result.error);
  });
});

startButton.addEventListener("click", () => {
  socket.emit("start-game", (result) => {
    if (result.error) showError(result.error);
  });
});

socket.on("lobby", (room) => {
  currentRoom = room;
  roomCode.textContent = room.code;
  playerCount.innerHTML = `${room.players.length} <span>/ 6</span>`;
  playerList.replaceChildren();
  room.players.forEach((player) => {
    const row = document.createElement("li");
    row.className = "player-row";
    const name = document.createElement("span");
    name.className = "player-name";
    name.textContent = player.name;
    if (player.id === room.me) {
      const you = document.createElement("small");
      you.textContent = "You";
      name.append(you);
    }
    row.append(name);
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
    slot.textContent = i === room.players.length ? "Waiting for a friend..." : "Room for more players";
    playerList.append(slot);
  }
  createForm.hidden = true;
  joinForm.hidden = true;
  startButton.hidden = room.hostId !== room.me;
  startButton.disabled = room.players.length < 2 || room.started;
  if (room.started) {
    startButton.textContent = "Game started";
    status.textContent = "The room is ready. Game play will be added in a later step.";
  } else {
    startButton.innerHTML = 'Start game <span aria-hidden="true">→</span>';
    status.textContent = room.hostId === room.me
      ? room.players.length < 2 ? "Share the room code; you need 2 players to start." : "Everyone is here. Start when ready."
      : "Waiting for the host to start the game.";
  }
});

socket.on("connect_error", () => showError("Could not connect to the server. Refresh to try again."));
