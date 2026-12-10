"use strict";

const path = require("node:path");
const express = require("express");
const { createServer } = require("node:http");
const { Server } = require("socket.io");
const { makeMatch } = require("./map-generator");
const {
  tagPlayersOnSameTile,
  policeWinResult,
  rescueDenial,
  beginRescue,
  rescueIsValid,
  cancelRescue,
  completeRescue,
  endProtection
} = require("./match-rules");

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer);
const rooms = new Map();
const clientPath = path.join(__dirname, "..", "client");

app.use(express.static(clientPath));

function makeCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code;
  do {
    code = Array.from({ length: 5 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
  } while (rooms.has(code));
  return code;
}

function sendLobby(code) {
  const room = rooms.get(code);
  if (!room) return;
  for (const socketId of room.players.keys()) {
    io.to(socketId).emit("lobby", {
      code,
      players: [...room.players.values()],
      hostId: room.hostId,
      me: socketId,
      started: room.started,
      match: room.match
    });
  }
}

function sendMatchUpdate(room, event) {
  if (!room?.match) return;
  io.to(room.code).emit("match-state", { match: room.match, event, hostId: room.hostId });
}

function cancelRoomRescue(room) {
  const rescue = cancelRescue(room.match);
  if (room.rescueTimer) clearTimeout(room.rescueTimer);
  room.rescueTimer = null;
  return rescue;
}

function scheduleProtectionEnd(room, protectionUntil) {
  const timer = setTimeout(() => {
    room.protectionTimers.delete(timer);
    if (!room.match) return;
    const names = endProtection(room.match, protectionUntil);
    if (names.length) sendMatchUpdate(room, { type: "protection-ended", names });
  }, Math.max(0, protectionUntil - Date.now()));
  room.protectionTimers.add(timer);
}

function finishRescue(code, playerId, completesAt) {
  const room = rooms.get(code);
  if (!room?.roundRunning || !room.match?.rescue || room.match.rescue.playerId !== playerId || room.match.rescue.completesAt !== completesAt) return;
  if (Date.now() < completesAt) {
    room.rescueTimer = setTimeout(() => finishRescue(code, playerId, completesAt), completesAt - Date.now());
    return;
  }
  const result = completeRescue(room.match, Date.now());
  room.rescueTimer = null;
  if (!result) {
    const rescue = cancelRoomRescue(room);
    if (rescue) sendMatchUpdate(room, { type: "rescue-cancelled", playerName: rescue.playerName });
    return;
  }
  sendMatchUpdate(room, { type: "rescue-complete", ...result });
  scheduleProtectionEnd(room, result.protectionUntil);
}

function leaveRoom(socket) {
  const code = socket.data.roomCode;
  if (!code) return;
  const room = rooms.get(code);
  socket.data.roomCode = null;
  if (!room) return;
  const matchPlayer = room.match?.players.find((player) => player.id === socket.id);
  if (matchPlayer) matchPlayer.connected = false;
  room.players.delete(socket.id);
  if (room.players.size === 0 && !room.match) {
    rooms.delete(code);
    return;
  }
  if (room.hostId === socket.id) room.hostId = room.players.keys().next().value;
  if (room.match) {
    sendMatchUpdate(room, { type: "disconnect", name: matchPlayer?.name || "A player" });
    return;
  }
  sendLobby(code);
}

io.on("connection", (socket) => {
  socket.on("create-room", (rawName, reply = () => {}) => {
    if (socket.data.roomCode) return reply({ error: "Leave your current room first." });
    const name = String(rawName || "").trim().slice(0, 20);
    if (!name) return reply({ error: "Enter your name." });
    const code = makeCode();
    const room = { code, hostId: socket.id, players: new Map([[socket.id, { id: socket.id, name }]]), started: false, roundRunning: false, match: null, rescueTimer: null, protectionTimers: new Set() };
    rooms.set(code, room);
    socket.data.roomCode = code;
    socket.join(code);
    reply({ code });
    sendLobby(code);
  });

  socket.on("join-room", ({ code: rawCode, name: rawName } = {}, reply = () => {}) => {
    if (socket.data.roomCode) return reply({ error: "Leave your current room first." });
    const code = String(rawCode || "").trim().toUpperCase();
    const name = String(rawName || "").trim().slice(0, 20);
    const room = rooms.get(code);
    if (!name) return reply({ error: "Enter your name." });
    if (!room) return reply({ error: "Room not found. Check the code." });
    if (room.started) {
      const reconnects = room.match.players.filter((player) => !player.connected && player.name.toLowerCase() === name.toLowerCase());
      if (reconnects.length !== 1) return reply({ error: "That room has already started. Reconnect with the disconnected player's name." });
      const player = reconnects[0];
      player.id = socket.id;
      player.connected = true;
      player.lastSequence = 0;
      player.lastRequestAt = 0;
      room.players.set(socket.id, { id: socket.id, name: player.name });
      socket.data.roomCode = code;
      socket.join(code);
      reply({ code, reconnected: true });
      socket.emit("lobby", { code, players: [...room.players.values()], hostId: room.hostId, me: socket.id, started: true, match: room.match });
      socket.to(code).emit("match-state", { match: room.match, event: { type: "reconnect", name: player.name }, hostId: room.hostId });
      return;
    }
    if (room.players.size >= 6) return reply({ error: "That room is full." });
    room.players.set(socket.id, { id: socket.id, name });
    socket.data.roomCode = code;
    socket.join(code);
    reply({ code });
    sendLobby(code);
  });

  socket.on("start-game", (requestedMap = "random", reply = () => {}) => {
    if (typeof requestedMap === "function") {
      reply = requestedMap;
      requestedMap = "random";
    }
    const code = socket.data.roomCode;
    const room = rooms.get(code);
    if (!room || room.hostId !== socket.id) return reply({ error: "Only the host can start the game." });
    if (room.started) return reply({ error: "This match has already started." });
    if (room.players.size < 2) return reply({ error: "At least 2 players are needed." });
    try {
      room.match = makeMatch([...room.players.values()], requestedMap);
    } catch (error) {
      return reply({ error: error.message });
    }
    const now = Date.now();
    room.match.roundStartedAt = now;
    room.match.policeFrozenUntil = now + 3000;
    room.started = true;
    room.roundRunning = true;
    reply({ match: room.match });
    sendLobby(code);
  });

  socket.on("back-to-lobby", (reply = () => {}) => {
    const code = socket.data.roomCode;
    const room = rooms.get(code);
    if (!room || !room.match?.gameOver) return reply({ error: "The round is still running." });
    if (room.hostId !== socket.id) return reply({ error: "Only the host can return to the lobby." });
    room.started = false;
    room.roundRunning = false;
    cancelRoomRescue(room);
    room.protectionTimers.forEach((timer) => clearTimeout(timer));
    room.protectionTimers.clear();
    room.match = null;
    reply({});
    sendLobby(code);
  });

  socket.on("move-request", (request = {}, reply = () => {}) => {
    const code = socket.data.roomCode;
    const room = rooms.get(code);
    const player = room?.match?.players.find((entry) => entry.id === socket.id && entry.connected);
    if (!player) return reply({ accepted: false, reason: "player" });
    if (!room.roundRunning) return reply({ accepted: false, reason: "round" });
    if (player.role === "Thief" && player.state === "jailed") return reply({ accepted: false, reason: "jailed" });
    if (!request || typeof request !== "object") return reply({ accepted: false, reason: "request" });
    const directions = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
    const step = directions[request.direction];
    if (!Object.hasOwn(directions, request.direction) || !Number.isSafeInteger(request.sequence) || request.sequence <= player.lastSequence) {
      return reply({ accepted: false, reason: "request" });
    }
    player.lastSequence = request.sequence;
    const now = Date.now();
    if (player.role === "Police" && now < room.match.policeFrozenUntil) {
      return reply({ accepted: false, reason: "frozen", policeFrozenUntil: room.match.policeFrozenUntil });
    }
    if (now - player.lastRequestAt < 150) return reply({ accepted: false, reason: "rate" });

    const { row, col } = player.position;
    const nextRow = row + step[0];
    const nextCol = col + step[1];
    const grid = room.match.map.grid;
    if (nextRow < 0 || nextCol < 0 || nextRow >= grid.length || nextCol >= grid[nextRow].length || grid[nextRow][nextCol] === "#") {
      player.lastRequestAt = now;
      return reply({ accepted: false, reason: "blocked" });
    }
    player.lastRequestAt = now;
    player.position = { row: nextRow, col: nextCol };
    const tags = tagPlayersOnSameTile(room.match, now);
    let cancelledRescue = null;
    if (room.match.rescue && !rescueIsValid(room.match)) cancelledRescue = cancelRoomRescue(room);
    const gameOver = policeWinResult(room.match);
    if (gameOver) {
      room.roundRunning = false;
      room.match.gameOver = gameOver;
    }
    reply({ accepted: true });
    const event = {
      type: gameOver ? "gameOver" : tags.length ? "tag" : "move",
      playerId: player.id,
      name: player.name,
      tags,
      cancelledRescue: cancelledRescue?.playerName || null,
      gameOver
    };
    if (gameOver) {
      io.to(room.code).emit("gameOver", { winner: gameOver.winner, reason: gameOver.reason, match: room.match, event, hostId: room.hostId });
    } else {
      sendMatchUpdate(room, event);
    }
  });

  socket.on("open-jail", (reply = () => {}) => {
    const code = socket.data.roomCode;
    const room = rooms.get(code);
    if (!room?.roundRunning || !room.match) return reply({ error: "The round is not running." });
    const denial = rescueDenial(room.match, socket.id);
    if (denial) return reply({ error: denial });
    const rescue = beginRescue(room.match, socket.id, Date.now());
    if (!rescue) return reply({ error: "The rescue could not be started." });
    room.rescueTimer = setTimeout(() => finishRescue(code, socket.id, rescue.completesAt), 2000);
    reply({ accepted: true });
    sendMatchUpdate(room, { type: "rescue-start", playerId: socket.id, playerName: rescue.playerName, rescue });
  });

  socket.on("disconnect", () => leaveRoom(socket));
});

const port = process.env.PORT || 3000;
httpServer.listen(port, () => console.log(`Jellybean Yard is running at http://localhost:${port}`));
