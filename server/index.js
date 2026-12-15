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
  endProtection,
  thievesWinResult
} = require("./match-rules");

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer);
const rooms = new Map();
const clientPath = path.join(__dirname, "..", "client");

app.use(express.static(clientPath));

app.get("/health", (_request, response) => {
  response.status(200).type("text/plain").send("OK");
});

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

function clearDisconnectTimers(room) {
  room.disconnectTimers.forEach((timer) => clearTimeout(timer));
  room.disconnectTimers.clear();
}

function finishRound(room, result, endedAt = Date.now()) {
  room.roundRunning = false;
  clearTimeout(room.roundTimer);
  room.roundTimer = null;
  clearDisconnectTimers(room);
  room.match.gameOver = result;
  room.match.roundEndedAt = endedAt;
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
  const roomPlayer = room.players.get(socket.id);
  const matchPlayer = room.match?.players.find((player) => player.id === socket.id);
  const oldHostName = roomPlayer?.name || matchPlayer?.name || "A player";
  if (matchPlayer) matchPlayer.connected = false;
  room.players.delete(socket.id);
  if (room.players.size === 0 && !room.match) {
    rooms.delete(code);
    return;
  }
  const wasHost = room.hostId === socket.id;
  if (wasHost) room.hostId = room.players.keys().next().value;
  const newHost = room.hostId ? room.players.get(room.hostId) : null;
  if (wasHost && newHost) {
    io.to(code).emit("hostChanged", { oldHost: oldHostName, newHost: newHost.name, newHostId: newHost.id });
  }
  if (room.match) {
    const cancelledRescue = matchPlayer && room.match.rescue?.playerId === matchPlayer.id ? cancelRoomRescue(room) : null;
    const expiresAt = Date.now() + 20000;
    if (matchPlayer) {
      matchPlayer.disconnectExpiresAt = expiresAt;
      const expiry = setTimeout(() => {
        const currentRoom = rooms.get(code);
        if (!currentRoom?.roundRunning) return;
        const playerIndex = currentRoom?.match?.players.findIndex((player) => player.id === matchPlayer.id && !player.connected && player.disconnectExpiresAt === expiresAt);
        if (playerIndex === undefined || playerIndex < 0) return;
        const [expired] = currentRoom.match.players.splice(playerIndex, 1);
        currentRoom.players.delete(expired.id);
        const noThieves = !currentRoom.match.players.some((player) => player.role === "Thief");
        const noPolice = !currentRoom.match.players.some((player) => player.role === "Police");
        const gameOver = noThieves
          ? { winner: "Police", reason: "All thieves left the game." }
          : noPolice
            ? { winner: "Thieves", reason: "All Police players left the game." }
            : policeWinResult(currentRoom.match) || thievesWinResult(currentRoom.match);
        if (gameOver) {
          finishRound(currentRoom, gameOver);
          io.to(code).emit("gameOver", { winner: gameOver.winner, reason: gameOver.reason, match: currentRoom.match, event: { type: "disconnect-expired", name: expired.name, gameOver }, hostId: currentRoom.hostId });
        } else {
          sendMatchUpdate(currentRoom, { type: "disconnect-expired", name: expired.name });
        }
        sendLobby(code);
      }, 20000);
      room.disconnectTimers.set(matchPlayer.id, expiry);
    }
    sendMatchUpdate(room, { type: "disconnect", name: oldHostName, expiresAt, cancelledRescue: cancelledRescue?.playerName || null });
    sendLobby(code);
    return;
  }
  sendLobby(code);
}

io.on("connection", (socket) => {
  socket.on("create-room", (rawName, reply = () => {}) => {
    if (socket.data.roomCode) return reply({ error: "Leave your current room first." });
    const name = String(rawName || "").trim().slice(0, 12);
    if (!name) return reply({ error: "Enter your name." });
    const code = makeCode();
    const room = { code, hostId: socket.id, players: new Map([[socket.id, { id: socket.id, name }]]), started: false, roundRunning: false, match: null, rescueTimer: null, roundTimer: null, disconnectTimers: new Map(), protectionTimers: new Set() };
    rooms.set(code, room);
    socket.data.roomCode = code;
    socket.join(code);
    reply({ code });
    sendLobby(code);
  });

  socket.on("join-room", ({ code: rawCode, name: rawName } = {}, reply = () => {}) => {
    if (socket.data.roomCode) return reply({ error: "Leave your current room first." });
    const code = String(rawCode || "").trim().toUpperCase();
    const name = String(rawName || "").trim().slice(0, 12);
    const room = rooms.get(code);
    if (!name) return reply({ error: "Enter your name." });
    if (!room) return reply({ error: "Room not found. Check the code." });
    if (room.started) {
      const reconnects = room.match.players.filter((player) => !player.connected && player.name.toLowerCase() === name.toLowerCase());
      if (reconnects.length !== 1) return reply({ error: "That room has already started. Reconnect with the disconnected player's name." });
      const player = reconnects[0];
      if (player.disconnectExpiresAt <= Date.now()) return reply({ error: "Your reconnect time has expired." });
      clearTimeout(room.disconnectTimers.get(player.id));
      room.disconnectTimers.delete(player.id);
      player.disconnectExpiresAt = null;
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
    room.match.roundEndsAt = now + 120000;
    room.match.caughtPlayers = [];
    room.match.policeFrozenUntil = now + 3000;
    room.started = true;
    room.roundRunning = true;
    room.roundTimer = setTimeout(() => {
      if (!room.roundRunning || !room.match) return;
      const freeThief = room.match.players.some((player) => player.role === "Thief" && player.state === "free");
      const result = freeThief
        ? { winner: "Thieves", reason: "Time ran out with at least one thief still free." }
        : policeWinResult(room.match);
      if (!result) return;
      finishRound(room, result);
      io.to(code).emit("gameOver", { ...result, match: room.match, event: { type: "gameOver", gameOver: result }, hostId: room.hostId });
    }, 120000);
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
    clearTimeout(room.roundTimer);
    room.roundTimer = null;
    cancelRoomRescue(room);
    room.protectionTimers.forEach((timer) => clearTimeout(timer));
    room.protectionTimers.clear();
    clearDisconnectTimers(room);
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

    const grid = room.match.map.grid;
    const sprint = request.sprint === true;
    if (sprint && now < player.sprintAvailableAt) return reply({ accepted: false, reason: "cooldown", sprintAvailableAt: player.sprintAvailableAt });
    const origin = { ...player.position };
    const tags = [];
    for (let count = 0; count < (sprint ? 2 : 1); count += 1) {
      const nextRow = player.position.row + step[0];
      const nextCol = player.position.col + step[1];
      if (nextRow < 0 || nextCol < 0 || nextRow >= grid.length || nextCol >= grid[nextRow].length || grid[nextRow][nextCol] === "#") break;
      player.position = { row: nextRow, col: nextCol };
      tagPlayersOnSameTile(room.match, now).forEach((tag) => {
        if (!room.match.caughtPlayers.some((caught) => caught.id === tag.id)) room.match.caughtPlayers.push(tag);
        if (!tags.some((caught) => caught.id === tag.id)) tags.push(tag);
      });
      if (policeWinResult(room.match)) break;
    }
    if (player.position.row === origin.row && player.position.col === origin.col) {
      player.lastRequestAt = now;
      return reply({ accepted: false, reason: "blocked" });
    }
    player.lastRequestAt = now;
    if (sprint) player.sprintAvailableAt = now + 8000;
    let cancelledRescue = null;
    if (room.match.rescue && !rescueIsValid(room.match)) cancelledRescue = cancelRoomRescue(room);
    const gameOver = policeWinResult(room.match);
    if (gameOver) {
      finishRound(room, gameOver, now);
    }
    reply({ accepted: true });
    const event = {
      type: gameOver ? "gameOver" : tags.length ? "tag" : sprint ? "sprint" : "move",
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

  socket.on("quick-emote", (rawEmote, reply = () => {}) => {
    const code = socket.data.roomCode;
    const room = rooms.get(code);
    const player = room?.match?.players.find((entry) => entry.id === socket.id && entry.connected);
    const allowed = ["Help!", "Over here!", "Run!", "Haha!"];
    const now = Date.now();
    if (!player || !room?.roundRunning || !allowed.includes(rawEmote)) return reply({ error: "Emote unavailable." });
    if (now < player.nextEmoteAt) return reply({ error: "Wait a moment before sending another emote." });
    player.nextEmoteAt = now + 2000;
    player.emote = { text: rawEmote, until: now + 2500 };
    reply({ accepted: true });
    sendMatchUpdate(room, { type: "emote", playerId: player.id, text: rawEmote, until: now + 2500 });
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
httpServer.listen(port, "0.0.0.0", () => console.log(`Jellybean Yard is running on port ${port}`));
