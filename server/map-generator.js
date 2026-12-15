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

function distancesFrom(grid, spawn) {
  const size = grid.length;
  const pending = [spawn];
  const distances = new Map([[`${spawn.row},${spawn.col}`, 0]]);
  for (let index = 0; index < pending.length; index += 1) {
    const point = pending[index];
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const row = point.row + dr;
      const col = point.col + dc;
      const key = `${row},${col}`;
      if (row >= 0 && col >= 0 && row < size && col < size && grid[row][col] !== "#" && !distances.has(key)) {
        distances.set(key, distances.get(`${point.row},${point.col}`) + 1);
        pending.push({ row, col });
      }
    }
  }
  return distances;
}

function reachesJail(grid, spawn) {
  const jail = grid.flatMap((line, row) => line.map((cell, col) => cell === "J" ? { row, col } : null)).find(Boolean);
  return Boolean(jail && distancesFrom(grid, spawn).has(`${jail.row},${jail.col}`));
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

    const spawnPool = shuffle(open.filter((point) => reachesJail(grid, point)));
    if (spawnPool.length < players.length) continue;

    const shuffledPlayers = shuffle(players);
    const policeCount = Math.ceil(players.length / 3);
    const police = shuffledPlayers.slice(0, policeCount);
    const thieves = shuffledPlayers.slice(policeCount);
    const roles = new Map([...police.map((player) => [player.id, "Police"]), ...thieves.map((player) => [player.id, "Thief"])]);
    const used = new Set();
    const assignedSpawns = new Map();
    shuffle(spawnPool).slice(0, policeCount).forEach((spawn, index) => {
      assignedSpawns.set(police[index].id, spawn);
      used.add(`${spawn.row},${spawn.col}`);
    });
    const policeDistances = police.map((player) => distancesFrom(grid, assignedSpawns.get(player.id)));
    thieves.forEach((player) => {
      const candidates = shuffle(spawnPool.filter((point) => !used.has(`${point.row},${point.col}`)));
      let farthest = -1;
      let farthestCandidates = [];
      candidates.forEach((point) => {
        const distance = Math.min(...policeDistances.map((distances) => distances.get(`${point.row},${point.col}`) ?? -1));
        if (distance > farthest) {
          farthest = distance;
          farthestCandidates = [point];
        } else if (distance === farthest) {
          farthestCandidates.push(point);
        }
      });
      const spawn = randomItem(farthestCandidates);
      assignedSpawns.set(player.id, spawn);
      used.add(`${spawn.row},${spawn.col}`);
    });
    const spawnPoints = [...assignedSpawns.values()];
    const bushPoints = shuffle(open.filter((point) => !spawnPoints.some((spawn) => spawn.row === point.row && spawn.col === point.col)))
      .slice(0, Math.min(5, Math.max(2, Math.floor(open.length / 10))));
    bushPoints.forEach(({ row, col }) => { grid[row][col] = "B"; });
    if (![...assignedSpawns.values()].every((spawn) => reachesJail(grid, spawn))) continue;

    const assignedPlayers = players.map((player, index) => ({
      id: player.id,
      name: player.name,
      role: roles.get(player.id),
      state: roles.get(player.id) === "Thief" ? "free" : null,
      protectedUntil: null,
      spawn: assignedSpawns.get(player.id),
      position: { ...assignedSpawns.get(player.id) },
      connected: true,
      lastSequence: 0,
      lastRequestAt: 0,
      sprintAvailableAt: 0,
      nextEmoteAt: 0,
      emote: null
    }));

    return {
      map: { id: template.id, name: template.name, theme: template.theme, grid: grid.map((row) => row.join("")) },
      players: assignedPlayers
    };
  }

  throw new Error("Could not generate a connected map. Please start the match again.");
}

module.exports = { makeMatch, templates: templates.map(({ id, name }) => ({ id, name })) };
