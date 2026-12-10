"use strict";

function tagPlayersOnSameTile(match) {
  const jail = match.map.grid.flatMap((line, row) => [...line].map((cell, col) => cell === "J" ? { row, col } : null)).find(Boolean);
  if (!jail) return [];
  const police = match.players.filter((player) => player.connected && player.role === "Police");
  const tagged = [];
  match.players.forEach((player) => {
    if (!player.connected || player.role !== "Thief" || player.state !== "free") return;
    const caught = police.some((officer) => officer.position.row === player.position.row && officer.position.col === player.position.col);
    if (!caught) return;
    player.state = "jailed";
    player.position = { ...jail };
    tagged.push({ id: player.id, name: player.name });
  });
  return tagged;
}

function policeWinResult(match) {
  const thieves = match.players.filter((player) => player.role === "Thief");
  if (!thieves.length || thieves.some((player) => player.state !== "jailed")) return null;
  return { winner: "Police", reason: "Every thief has been sent to jail." };
}

module.exports = { tagPlayersOnSameTile, policeWinResult };
