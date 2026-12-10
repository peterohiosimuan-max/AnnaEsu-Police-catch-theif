"use strict";

function jailPosition(match) {
  return match.map.grid.flatMap((line, row) => [...line].map((cell, col) => cell === "J" ? { row, col } : null)).find(Boolean);
}

function tagPlayersOnSameTile(match, now = Date.now()) {
  const jail = jailPosition(match);
  if (!jail) return [];
  const police = match.players.filter((player) => player.connected && player.role === "Police");
  const tagged = [];
  match.players.forEach((player) => {
    if (!player.connected || player.role !== "Thief" || player.state !== "free" || player.protectedUntil > now) return;
    const caught = police.some((officer) => officer.position.row === player.position.row && officer.position.col === player.position.col);
    if (!caught) return;
    player.state = "jailed";
    player.position = { ...jail };
    tagged.push({ id: player.id, name: player.name });
  });
  return tagged;
}

function rescueDenial(match, playerId) {
  const player = match.players.find((entry) => entry.id === playerId && entry.connected);
  if (!player) return "Player not found.";
  if (player.role !== "Thief" || player.state !== "free") return "Only a free thief can open the jail.";
  if (match.rescue) return "A rescue is already underway.";
  if (!match.players.some((entry) => entry.role === "Thief" && entry.state === "jailed")) return "There are no jailed thieves to rescue.";
  const jail = jailPosition(match);
  if (!jail || player.position.row !== jail.row || player.position.col !== jail.col) return "Stand on the jail tile to open it.";
  return null;
}

function beginRescue(match, playerId, now = Date.now()) {
  if (rescueDenial(match, playerId)) return null;
  const player = match.players.find((entry) => entry.id === playerId);
  match.rescue = { playerId, playerName: player.name, startedAt: now, completesAt: now + 2000 };
  return match.rescue;
}

function rescueIsValid(match) {
  if (!match.rescue || match.gameOver) return false;
  const rescuer = match.players.find((player) => player.id === match.rescue.playerId);
  const jail = jailPosition(match);
  return Boolean(rescuer && jail && rescuer.role === "Thief" && rescuer.state === "free" &&
    rescuer.position.row === jail.row && rescuer.position.col === jail.col &&
    match.players.some((player) => player.role === "Thief" && player.state === "jailed"));
}

function cancelRescue(match) {
  const rescue = match.rescue;
  if (rescue) match.rescue = null;
  return rescue || null;
}

function completeRescue(match, now = Date.now()) {
  if (!rescueIsValid(match) || now < match.rescue.completesAt) return null;
  const jail = jailPosition(match);
  const exits = shuffle([
    { row: jail.row - 1, col: jail.col },
    { row: jail.row + 1, col: jail.col },
    { row: jail.row, col: jail.col - 1 },
    { row: jail.row, col: jail.col + 1 }
  ].filter((point) => point.row >= 0 && point.col >= 0 && point.row < match.map.grid.length &&
    point.col < match.map.grid[point.row].length && match.map.grid[point.row][point.col] !== "#" && match.map.grid[point.row][point.col] !== "J"));
  if (!exits.length) return null;
  const released = match.players.filter((player) => player.role === "Thief" && player.state === "jailed");
  const protectionUntil = now + 3000;
  released.forEach((player, index) => {
    player.state = "free";
    player.position = exits[index % exits.length];
    player.protectedUntil = protectionUntil;
  });
  const rescuerName = match.rescue.playerName;
  match.rescue = null;
  return { rescuerName, released: released.map(({ id, name }) => ({ id, name })), protectionUntil };
}

function endProtection(match, protectionUntil) {
  const names = [];
  match.players.forEach((player) => {
    if (player.protectedUntil !== protectionUntil) return;
    player.protectedUntil = null;
    if (player.connected && player.role === "Thief" && player.state === "free") names.push(player.name);
  });
  return names;
}

function policeWinResult(match) {
  const thieves = match.players.filter((player) => player.role === "Thief");
  if (thieves.some((player) => player.state !== "jailed")) return null;
  return { winner: "Police", reason: "Every thief has been sent to jail." };
}

function thievesWinResult(match) {
  const police = match.players.filter((player) => player.role === "Police");
  if (police.length) return null;
  return { winner: "Thieves", reason: "All Police players left the game." };
}

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

module.exports = {
  tagPlayersOnSameTile,
  policeWinResult,
  thievesWinResult,
  jailPosition,
  rescueDenial,
  beginRescue,
  rescueIsValid,
  cancelRescue,
  completeRescue,
  endProtection
};
