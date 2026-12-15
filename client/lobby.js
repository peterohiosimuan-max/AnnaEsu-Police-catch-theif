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
const openJailButton = document.querySelector("#open-jail");
const rescueWidget = document.querySelector("#rescue-widget");
const rescueTitle = document.querySelector("#rescue-title");
const rescueProgress = document.querySelector("#rescue-progress");
const rescueCountdown = document.querySelector("#rescue-countdown");
const policeScore = document.querySelector("#police-score");
const thiefScore = document.querySelector("#thief-score");
const roundTimer = document.querySelector("#round-timer");
const gameCard = document.querySelector("#game-card");
const gameHeading = document.querySelector("#game-heading");
const gameOverPanel = document.querySelector("#game-over-panel");
const gameOverTitle = document.querySelector("#game-over-title");
const gameOverSummary = document.querySelector("#game-over-summary");
const gameOverStats = document.querySelector("#game-over-stats");
const gameOverAnnouncement = document.querySelector("#game-over-announcement");
const roomNotice = document.querySelector("#room-notice");
const roomNoticeSr = document.querySelector("#room-notice-sr");
const backToLobbyButton = document.querySelector("#back-to-lobby");
const gameOverWaiting = document.querySelector("#game-over-waiting");
const sprintButton = document.querySelector("#sprint-button");
const sprintCooldown = document.querySelector("#sprint-cooldown");
const createButton = createForm.querySelector('button[type="submit"]');
const joinButton = joinForm.querySelector('button[type="submit"]');
let currentMatch = null;
let myPlayerId = null;
let moveSequence = 0;
let countdownTimer = null;
let countdownLastValue = null;
let renderedRoundStart = null;
let lastMoveAnnouncementAt = 0;
let isHost = false;
let currentHostId = null;
let pendingTagNames = [];
let tagAnnouncementTimer = null;
let rescueTimer = null;
let rescueKey = null;
let rescueLastSecond = null;
let roundTimerInterval = null;
let noticeQueue = [];
let noticeTimer = null;
let sprintTimer = null;
let sprintPending = false;
let previousPositions = new Map();
let activeDirection = null;
let heldMoveTimer = null;
let lastMoveDirection = "right";

function showRoomNotice(message) {
  if (!message) return;
  noticeQueue.push(message);
  if (noticeTimer) return;
  const displayNext = () => {
    const next = noticeQueue.shift();
    if (!next) {
      roomNotice.hidden = true;
      roomNotice.textContent = "";
      noticeTimer = null;
      return;
    }
    roomNotice.textContent = next;
    roomNotice.hidden = false;
    roomNoticeSr.textContent = next;
    noticeTimer = window.setTimeout(displayNext, 6000);
  };
  displayNext();
}

function renderHostChange({ oldHost, newHost, newHostId } = {}) {
  if (!newHostId) return;
  currentHostId = newHostId;
  isHost = newHostId === myPlayerId;
  backToLobbyButton.hidden = !isHost;
  gameOverWaiting.hidden = isHost;
  const message = isHost
    ? `${oldHost} left. ${newHost} is now the host. You are now the host.`
    : `${oldHost} left. ${newHost} is now the host.`;
  showRoomNotice(message);
  if (currentMatch) renderMatch(currentMatch, myPlayerId);
}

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

openJailButton.addEventListener("click", () => {
  socket.emit("open-jail", (result) => {
    if (result.error) gameEvents.textContent = result.error;
  });
});

function addShieldIcon(parent) {
  const icon = document.createElement("span");
  icon.className = "shield-icon";
  icon.setAttribute("aria-hidden", "true");
  parent.append(icon);
}

function addProtectionCountdown(parent, until) {
  const countdown = document.createElement("small");
  countdown.className = "protection-countdown";
  countdown.dataset.protectionUntil = String(until);
  parent.append(countdown);
  updateProtectionCountdowns();
}

function updateProtectionCountdowns() {
  document.querySelectorAll("[data-protection-until]").forEach((node) => {
    const seconds = Math.max(0, Math.ceil((Number(node.dataset.protectionUntil) - Date.now()) / 1000));
    node.textContent = `${seconds}s`;
    node.setAttribute("aria-label", `${seconds} seconds of protection remaining`);
  });
}

window.setInterval(updateProtectionCountdowns, 250);

function renderRescue(rescue) {
  if (!rescue) {
    if (rescueTimer) window.clearInterval(rescueTimer);
    rescueTimer = null;
    rescueKey = null;
    rescueLastSecond = null;
    rescueWidget.hidden = true;
    rescueProgress.value = 0;
    rescueCountdown.textContent = "";
    return;
  }
  rescueWidget.hidden = false;
  rescueTitle.textContent = `${rescue.playerName} is opening the jail`;
  const key = `${rescue.playerId}:${rescue.startedAt}`;
  if (key !== rescueKey) {
    if (rescueTimer) window.clearInterval(rescueTimer);
    rescueKey = key;
    rescueLastSecond = null;
    const update = () => {
      const remaining = Math.max(0, rescue.completesAt - Date.now());
      const seconds = Math.ceil(remaining / 1000);
      rescueProgress.value = Math.min(2000, 2000 - remaining);
      if (seconds > 0) {
        if (seconds !== rescueLastSecond) rescueCountdown.textContent = `${seconds} second${seconds === 1 ? "" : "s"} remaining`;
      } else if (rescueLastSecond !== 0) {
        rescueCountdown.textContent = "Finishing rescue…";
      }
      rescueLastSecond = seconds;
    };
    update();
    rescueTimer = window.setInterval(update, 100);
  }
}

function renderBean(role, extraClass = "", state = "free", protectedUntil = null) {
  const isProtected = role === "Thief" && state === "free" && protectedUntil > Date.now();
  const bean = document.createElement("span");
  bean.className = `map-bean ${role.toLowerCase()} ${state === "jailed" ? "jailed" : ""} ${isProtected ? "protected" : ""} ${extraClass}`.trim();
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
    const bars = document.createElement("span");
    bars.className = "jail-bars";
    bars.setAttribute("aria-hidden", "true");
    bars.innerHTML = "<i></i><i></i><i></i>";
    bars.hidden = state !== "jailed";
    bean.append(bars);
    const stateLabel = document.createElement("span");
    stateLabel.className = "bean-state-label";
    if (state === "jailed") {
      stateLabel.textContent = "Jailed";
    } else if (isProtected) {
      addShieldIcon(stateLabel);
      stateLabel.append(document.createTextNode("Protected"));
      addProtectionCountdown(stateLabel, protectedUntil);
    } else {
      stateLabel.hidden = true;
    }
    bean.append(stateLabel);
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

function startRoundTimer(endsAt) {
  if (roundTimerInterval) window.clearInterval(roundTimerInterval);
  const update = () => {
    const remaining = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
    roundTimer.textContent = `${String(Math.floor(remaining / 60)).padStart(2, "0")}:${String(remaining % 60).padStart(2, "0")}`;
    if (!remaining) {
      window.clearInterval(roundTimerInterval);
      roundTimerInterval = null;
    }
  };
  update();
  if (endsAt > Date.now()) roundTimerInterval = window.setInterval(update, 250);
}

function renderMatch(match, myId, event = null) {
  if (!match) return;
  const priorPositions = previousPositions;
  previousPositions = new Map(match.players.map((player) => [player.id, { ...(player.position || player.spawn) }]));
  currentMatch = match;
  if (myId) myPlayerId = myId;
  const { map, players } = match;
  const activePlayers = players.filter((player) => player.connected !== false);
  const thieves = players.filter((player) => player.role === "Thief");
  const jail = map.grid.flatMap((line, row) => [...line].map((cell, col) => cell === "J" ? { row, col } : null)).find(Boolean);
  const ownPlayer = players.find((player) => player.id === myPlayerId && player.connected !== false);
  const ownPosition = ownPlayer?.position || ownPlayer?.spawn;
  const canOpenJail = Boolean(ownPlayer && !match.gameOver && !match.rescue && ownPlayer.role === "Thief" &&
    ownPlayer.state === "free" && ownPosition && jail && ownPosition.row === jail.row && ownPosition.col === jail.col &&
    thieves.some((player) => player.state === "jailed"));
  openJailButton.hidden = !canOpenJail;
  renderRescue(match.rescue);
  policeScore.textContent = String(thieves.filter((player) => player.state === "jailed").length);
  thiefScore.textContent = String(thieves.filter((player) => player.state !== "jailed").length);
  mapTitle.textContent = map.name;
  mapWaiting.hidden = true;
  boardFrame.replaceChildren();
  boardFrame.setAttribute("aria-label", `${map.name} match map`);
  boardFrame.style.setProperty("--map-floor", map.theme.floor);
  boardFrame.style.setProperty("--map-wall", map.theme.wall);
  boardFrame.style.setProperty("--map-bush", map.theme.bush);
  boardFrame.style.setProperty("--map-jail", map.theme.jail);

  const occupants = new Map();
  const stealthedPlayers = new Set();
  const observer = players.find((player) => player.id === myPlayerId);
  activePlayers.forEach((player) => {
    const point = player.position || player.spawn;
    if (observer?.role === "Police" && player.role === "Thief" && player.state !== "jailed" && map.grid[point.row]?.[point.col] === "B") {
      const observerPosition = observer.position || observer.spawn;
      if (Math.abs(observerPosition.row - point.row) + Math.abs(observerPosition.col - point.col) > 2) stealthedPlayers.add(player.id);
    }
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
      ? `${onTile.filter((player) => !stealthedPlayers.has(player.id)).map((player) => `${player.name}, ${player.role}${player.role === "Thief" && player.state === "jailed" ? ", Jailed" : ""}`).join(" and ") || "Quiet bush"}, row ${rowIndex + 1}, column ${colIndex + 1}`
      : `${label}, row ${rowIndex + 1}, column ${colIndex + 1}`);
    if (onTile.length) {
      const beans = document.createElement("span");
      beans.className = `tile-beans ${onTile.length > 1 ? "multiple" : "single"}`;
      onTile.forEach((player) => {
        const character = document.createElement("span");
        character.className = `map-character${stealthedPlayers.has(player.id) ? " stealthed" : ""}`;
        const bean = renderBean(player.role, event?.playerId === player.id ? "hop" : "", player.state, player.protectedUntil);
        character.append(bean);
        const name = document.createElement("span");
        name.className = "tile-player-name";
        name.textContent = player.name;
        name.title = player.name;
        if (!stealthedPlayers.has(player.id)) character.append(name);
        if (player.state === "jailed" && !stealthedPlayers.has(player.id)) {
          const jailed = document.createElement("span");
          jailed.className = "tile-jailed-label";
          jailed.textContent = "JAILED";
          character.append(jailed);
        }
        const emote = player.emote?.until > Date.now() ? player.emote.text : event?.playerId === player.id && event?.type === "emote" ? event.text : "";
        if (emote) {
          const bubble = document.createElement("span");
          bubble.className = "emote-bubble";
          bubble.textContent = emote;
          bubble.setAttribute("aria-hidden", "true");
          character.append(bubble);
        }
        const old = priorPositions.get(player.id);
        const next = player.position || player.spawn;
        if (old && (old.row !== next.row || old.col !== next.col)) {
          character.dataset.moveX = String(old.col - next.col);
          character.dataset.moveY = String(old.row - next.row);
        }
        beans.append(character);
      });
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
  const tileWidth = grid.clientWidth / map.grid[0].length;
  const tileHeight = grid.clientHeight / map.grid.length;
  grid.querySelectorAll(".map-character[data-move-x]").forEach((character) => {
    character.animate([
      { transform: `translate(${Number(character.dataset.moveX) * tileWidth}px, ${Number(character.dataset.moveY) * tileHeight}px)` },
      { transform: "translate(0, 0)" }
    ], { duration: 145, easing: "ease-out" });
    delete character.dataset.moveX;
    delete character.dataset.moveY;
  });

  matchPlayersList.replaceChildren();
  activePlayers.forEach((player) => {
    const row = document.createElement("li");
    row.className = `match-player ${player.role.toLowerCase()}`;
    const bean = renderBean(player.role, "", player.state, player.protectedUntil);
    const protectedNow = player.role === "Thief" && player.state === "free" && player.protectedUntil > Date.now();
    bean.className = `avatar ${player.role.toLowerCase()} ${player.state === "jailed" ? "jailed" : ""} ${protectedNow ? "protected" : ""}`.trim();
    const label = document.createElement("span");
    label.className = "match-player-name";
    label.textContent = player.name;
    const role = document.createElement("strong");
    role.className = `role-chip ${player.role.toLowerCase()}`;
    role.textContent = player.role;
    if (player.id === currentHostId) {
      const host = document.createElement("small");
      host.className = "host-tag";
      host.textContent = "HOST";
      row.append(host);
    }
    const spawn = document.createElement("small");
    const position = player.position || player.spawn;
    spawn.textContent = `Position ${position.row + 1}, ${position.col + 1}`;
    row.append(bean, label, role);
    if (player.role === "Thief") {
      const state = document.createElement("span");
      state.className = `player-state ${player.state === "jailed" ? "jailed" : protectedNow ? "protected" : "free"}`;
      if (player.state === "jailed") {
        const bars = document.createElement("span");
        bars.className = "cage-icon";
        bars.setAttribute("aria-hidden", "true");
        bars.innerHTML = "<i></i><i></i><i></i>";
        state.append(bars);
      } else if (protectedNow) {
        addShieldIcon(state);
      }
      const stateText = document.createElement("span");
      stateText.textContent = player.state === "jailed" ? "Jailed" : protectedNow ? "Protected" : "Free";
      state.append(stateText);
      if (protectedNow) addProtectionCountdown(state, player.protectedUntil);
      row.append(state);
    }
    row.append(spawn);
    matchPlayersList.append(row);
  });

  const gameOver = match.gameOver;
  if (gameOver) stopHeldMove();
  gameCard.hidden = Boolean(gameOver);
  gameHeading.hidden = Boolean(gameOver);
  gameOverPanel.hidden = !gameOver;
  if (gameOver) {
    if (roundTimerInterval) window.clearInterval(roundTimerInterval);
    roundTimerInterval = null;
    if (countdownTimer) window.clearInterval(countdownTimer);
    countdownTimer = null;
    countdownBanner.hidden = true;
    countdownSr.textContent = "";
    gameOverTitle.textContent = `${gameOver.winner} win!`;
    gameOverSummary.textContent = gameOver.reason;
    const caught = match.caughtPlayers || [];
    const caughtNames = caught.length ? [...new Set(caught.map((player) => player.name))].join(", ") : "nobody";
    const freeThieves = players.filter((player) => player.role === "Thief" && player.state === "free").length;
    const elapsedSeconds = Math.max(0, Math.floor(((match.roundEndedAt || Date.now()) - match.roundStartedAt) / 1000));
    const elapsed = elapsedSeconds >= 60
      ? `${Math.floor(elapsedSeconds / 60)}m ${elapsedSeconds % 60}s`
      : `${elapsedSeconds}s`;
    gameOverStats.textContent = `Caught: ${caughtNames}. Thieves who stayed free: ${freeThieves}. Round lasted: ${elapsed}.`;
    gameOverAnnouncement.textContent = `Game over. ${gameOver.winner} win. ${gameOver.reason}`;
    backToLobbyButton.hidden = !isHost;
    gameOverWaiting.hidden = isHost;
    gameScreen.setAttribute("aria-labelledby", "game-over-title");
  } else {
    gameScreen.setAttribute("aria-labelledby", "game-title");
  }
  updateSprintCooldown(ownPlayer?.sprintAvailableAt || 0);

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
    startRoundTimer(match.roundEndsAt);
  }
}

function requestMove(direction, sprint = false) {
  const player = currentMatch?.players.find((entry) => entry.id === myPlayerId && entry.connected !== false);
  if (!player || gameScreen.hidden || currentMatch.gameOver) return;
  if (player.role === "Police" && Date.now() < currentMatch.policeFrozenUntil) return;
  if (sprint && (sprintPending || (player.sprintAvailableAt || 0) > Date.now())) return;
  lastMoveDirection = direction;
  if (sprint) sprintPending = true;
  moveSequence += 1;
  socket.emit("move-request", { direction, sequence: moveSequence, sprint }, (result) => {
    if (sprint && !result?.accepted) sprintPending = false;
  });
}

function updateSprintCooldown(availableAt) {
  if (sprintTimer) window.clearInterval(sprintTimer);
  const update = () => {
    const seconds = Math.max(0, Math.ceil((availableAt - Date.now()) / 1000));
    sprintCooldown.textContent = seconds ? `${seconds}s` : "Ready";
    sprintButton.disabled = seconds > 0;
    if (!seconds) {
      sprintPending = false;
      window.clearInterval(sprintTimer);
      sprintTimer = null;
    }
  };
  update();
  if (availableAt > Date.now()) sprintTimer = window.setInterval(update, 250);
}

sprintButton.addEventListener("click", () => requestMove(lastMoveDirection, true));
document.querySelectorAll("[data-emote]").forEach((button) => {
  button.addEventListener("click", () => socket.emit("quick-emote", button.dataset.emote, (result) => {
    if (result?.error) gameEvents.textContent = result.error;
  }));
});

function stopHeldMove() {
  activeDirection = null;
  if (heldMoveTimer) window.clearInterval(heldMoveTimer);
  heldMoveTimer = null;
}
document.querySelectorAll("[data-direction]").forEach((button) => {
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    stopHeldMove();
    activeDirection = button.dataset.direction;
    requestMove(activeDirection);
    heldMoveTimer = window.setInterval(() => requestMove(activeDirection), 170);
    button.setPointerCapture?.(event.pointerId);
  });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((type) => button.addEventListener(type, stopHeldMove));
  button.addEventListener("click", (event) => event.preventDefault());
});

document.addEventListener("keydown", (event) => {
  if (!currentMatch || currentMatch.gameOver || gameScreen.hidden || event.ctrlKey || event.altKey || event.metaKey) return;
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

backToLobbyButton.addEventListener("click", () => {
  socket.emit("back-to-lobby", (result) => {
    if (result.error) gameEvents.textContent = result.error;
  });
});

function queueTagAnnouncement(tags) {
  if (!tags?.length) return;
  pendingTagNames.push(...tags.map((tag) => tag.name));
  if (tagAnnouncementTimer) return;
  tagAnnouncementTimer = window.setTimeout(() => {
    const names = [...new Set(pendingTagNames)];
    const last = names.pop();
    const subjects = names.length ? `${names.join(", ")} and ${last}` : last;
    gameEvents.textContent = names.length
      ? `${subjects} were caught and are in jail.`
      : `${subjects} was caught and is in jail.`;
    pendingTagNames = [];
    tagAnnouncementTimer = null;
  }, 700);
}

socket.on("lobby", (room) => {
  myPlayerId = room.me;
  currentHostId = room.hostId;
  isHost = room.hostId === room.me;
  homeScreen.hidden = true;
  lobbyScreen.hidden = room.started;
  gameScreen.hidden = !room.started;
  gameCard.hidden = false;
  gameHeading.hidden = false;
  gameOverPanel.hidden = true;
  if (!room.started) {
    stopHeldMove();
    previousPositions = new Map();
    lastMoveDirection = "right";
    if (countdownTimer) window.clearInterval(countdownTimer);
    countdownTimer = null;
    countdownBanner.hidden = true;
    if (roundTimerInterval) window.clearInterval(roundTimerInterval);
    roundTimerInterval = null;
    renderedRoundStart = null;
    moveSequence = 0;
    currentMatch = null;
    roundTimer.textContent = "02:00";
    openJailButton.hidden = true;
    renderRescue(null);
  }
  gameScreen.setAttribute("aria-labelledby", "game-title");
  mapChoiceWrap.hidden = !isHost;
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

socket.on("hostChanged", renderHostChange);

function handleMatchUpdate({ match, event, hostId } = {}) {
  if (hostId !== undefined) {
    currentHostId = hostId;
    isHost = hostId === myPlayerId;
    backToLobbyButton.hidden = !isHost;
    gameOverWaiting.hidden = isHost;
  }
  renderMatch(match, myPlayerId, event);
  if (!event) return;
  queueTagAnnouncement(event.tags);
  if (event.type === "emote") {
    const speaker = match?.players.find((player) => player.id === event.playerId);
    gameEvents.textContent = `${speaker?.name || "A player"}: ${event.text}`;
  }
  if (event.type === "disconnect") showRoomNotice(`${event.name} disconnected; they have 20 seconds to rejoin with the same room code and name.`);
  if (event.type === "disconnect-expired") showRoomNotice(`${event.name} left the game.`);
  if (event.type === "reconnect") showRoomNotice(`${event.name} rejoined.`);
  if (event.type === "rescue-start") gameEvents.textContent = `${event.playerName} is opening the jail.`;
  if (event.type === "rescue-cancelled") gameEvents.textContent = `${event.playerName}'s rescue was cancelled.`;
  if (event.cancelledRescue) gameEvents.textContent = `${event.cancelledRescue}'s rescue was cancelled.`;
  if (event.type === "rescue-complete") {
    const names = event.released.map((player) => player.name);
    const last = names.pop();
    const list = names.length ? `${names.join(", ")} and ${last}` : last;
    gameEvents.textContent = `Jail opened! ${event.rescuerName} freed ${list}. They are protected for 3 seconds.`;
  }
  if (event.type === "protection-ended") {
    const names = [...event.names];
    const last = names.pop();
    const list = names.length ? `${names.join(", ")} and ${last}` : last;
    gameEvents.textContent = `Protection ended for ${list}.`;
  }
  if (event.type === "move" && Date.now() - lastMoveAnnouncementAt >= 2200) {
    lastMoveAnnouncementAt = Date.now();
    gameEvents.textContent = `${event.name} moved.`;
  }
}

socket.on("match-state", handleMatchUpdate);
socket.on("gameOver", ({ match, event } = {}) => handleMatchUpdate({ match, event }));

copyButton.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(roomCode.textContent);
    copyButton.textContent = "Copied!";
  } catch {
    lobbyStatus.textContent = `Room code: ${roomCode.textContent}. Select and copy it to share.`;
  }
});

socket.on("connect_error", () => showError("Could not connect to the server. Refresh to try again."));
