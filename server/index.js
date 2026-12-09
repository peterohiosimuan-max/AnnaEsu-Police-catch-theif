"use strict";

const path = require("node:path");
const express = require("express");
const { createServer } = require("node:http");
const { Server } = require("socket.io");
const { makeMatch } = require("./map-generator");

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

function leaveRoom(socket) {
  const code = socket.data.roomCode;
  if (!code) return;
  const room = rooms.get(code);
  socket.data.roomCode = null;
  if (!room) return;
  room.players.delete(socket.id);
  if (room.players.size === 0) {
    rooms.delete(code);
    return;
  }
  if (room.hostId === socket.id) room.hostId = room.players.keys().next().value;
  sendLobby(code);
}

io.on("connection", (socket) => {
  socket.on("create-room", (rawName, reply = () => {}) => {
    if (socket.data.roomCode) return reply({ error: "Leave your current room first." });
    const name = String(rawName || "").trim().slice(0, 20);
    if (!name) return reply({ error: "Enter your name." });
    const code = makeCode();
    const room = { hostId: socket.id, players: new Map([[socket.id, { id: socket.id, name }]]), started: false, match: null };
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
    if (room.started) return reply({ error: "That room has already started." });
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
    room.started = true;
    reply({ match: room.match });
    sendLobby(code);
  });

  socket.on("disconnect", () => leaveRoom(socket));
});

const port = process.env.PORT || 3000;
httpServer.listen(port, () => console.log(`Jellybean Yard is running at http://localhost:${port}`));
