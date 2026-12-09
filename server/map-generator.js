"use strict";

const fs = require("node:fs");
const path = require("node:path");

const mapsDirectory = path.join(__dirname, "maps");
const templates = fs.readdirSync(mapsDirectory)
  .filter((file) => file.endsWith(".json"))
  .map((file) => JSON.parse(fs.readFileSync(path.join(mapsDirectory, file), "utf8")));
const byId = new Map(templates.map((template) => [template.id, template]));
const randomItem = (items) => items[Math.floor(Math.random() * items.length)];

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function transform(grid) {
  let result = grid.map((line) => [...line]);
  if (Math.random() < 0.5) result = result.map((row) => row.reverse());
  const turns = Math.floor(Math.random() * 4);
  for (let turn = 0; turn < turns; turn += 1) {
    const size = result.length;
    result = Array.from({ length: size }, (_, row) =>
      Array.from({ length: size }, (_, col) => result[size - 1 - col][row]));
  }
  return result;
}

function reachesJail(grid, spawn) {
  const size = grid.length;
  const jail = grid.flatMap((line, row) => line.map((cell, col) => cell === "J" ? { row, col } : null)).find(Boolean);
  if (!jail) return false;
  const pending = [spawn];
  const visited = new Set([`${spawn.row},${spawn.col}`]);
  while (pending.length) {
    const point = pending.shift();
    if (point.row === jail.row && point.col === jail.col) return true;
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const row = point.row + dr;
      const col = point.col + dc;
      const key = `${row},${col}`;
      if (row >= 0 && col >= 0 && row < size && col < size && grid[row][col] !== "#" && !visited.has(key)) {
        visited.add(key);
        pending.push({ row, col });
      }
    }
  }
  return false;
}

function makeMatch(players, requestedMap = "random") {
  if (requestedMap !== "random" && !byId.has(requestedMap)) throw new Error("Choose a listed map template or Random.");

  for (let attempt = 0; attempt < 100; attempt += 1) {
    const template = requestedMap === "random" ? randomItem(templates) : byId.get(requestedMap);
    const grid = transform(template.grid).map((row) => [...row]);
    const open = [];
    grid.forEach((line, row) => line.forEach((cell, col) => {
      if (cell === "." || cell === "B") {
        open.push({ row, col });
        grid[row][col] = ".";
      }
    }));

    const spawnPoints = shuffle(open).slice(0, players.length);
    const bushPoints = shuffle(open.filter((point) => !spawnPoints.some((spawn) => spawn.row === point.row && spawn.col === point.col)))
      .slice(0, Math.min(5, Math.max(2, Math.floor(open.length / 10))));
    bushPoints.forEach(({ row, col }) => { grid[row][col] = "B"; });

    if (spawnPoints.length !== players.length || !spawnPoints.every((spawn) => reachesJail(grid, spawn))) continue;

    const shuffledPlayers = shuffle(players);
    const policeCount = Math.ceil(players.length / 3);
    const roles = new Map(shuffledPlayers.map((player, index) => [player.id, index < policeCount ? "Police" : "Thief"]));
    const randomizedSpawns = shuffle(spawnPoints);
    const assignedPlayers = players.map((player, index) => ({
      id: player.id,
      name: player.name,
      role: roles.get(player.id),
      spawn: randomizedSpawns[index]
    }));

    return {
      map: { id: template.id, name: template.name, theme: template.theme, grid: grid.map((row) => row.join("")) },
      players: assignedPlayers
    };
  }

  throw new Error("Could not generate a connected map. Please start the match again.");
}

module.exports = { makeMatch, templates: templates.map(({ id, name }) => ({ id, name })) };
