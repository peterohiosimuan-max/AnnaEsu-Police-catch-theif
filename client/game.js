"use strict";

const layout = [
  "#########",
  "#.......#",
  "#..#....#",
  "#..#.#..#",
  "#....#..#",
  "#.#.....#",
  "#...#...#",
  "#.......#",
  "#########"
];
const position = { row: 1, col: 1 };
const grid = document.querySelector("#game-grid");
const status = document.querySelector("#game-status");
const playerLabel = "Police player. Use the arrow keys or W A S D to move.";

function render() {
  grid.replaceChildren();
  layout.forEach((line, row) => {
    [...line].forEach((kind, col) => {
      const tile = document.createElement("div");
      const isPlayer = row === position.row && col === position.col;
      tile.className = `tile${kind === "#" ? " wall" : ""}${isPlayer ? " player-tile" : ""}`;
      tile.setAttribute("role", "gridcell");
      if (kind === "#") {
        tile.setAttribute("aria-label", `Wall, row ${row + 1}, column ${col + 1}`);
      } else {
        tile.setAttribute("aria-label", isPlayer ? `Open path, ${playerLabel}` : `Open path, row ${row + 1}, column ${col + 1}`);
      }
      if (isPlayer) {
        const bean = document.createElement("span");
        bean.className = "bean";
        bean.setAttribute("aria-hidden", "true");
        bean.innerHTML = '<i class="bean-eye"></i><i class="bean-eye"></i>';
        tile.append(bean);
      }
      grid.append(tile);
    });
  });
}

function move(direction) {
  const steps = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
  if (!steps[direction]) return false;
  const [rowStep, colStep] = steps[direction];
  const nextRow = position.row + rowStep;
  const nextCol = position.col + colStep;
  if (layout[nextRow]?.[nextCol] !== ".") {
    status.textContent = "Bop! A bouncy wall is in the way.";
    return true;
  }
  position.row = nextRow;
  position.col = nextCol;
  render();
  status.textContent = `Police player moved to row ${nextRow + 1}, column ${nextCol + 1}.`;
  return true;
}

document.addEventListener("keydown", (event) => {
  const directions = {
    ArrowUp: "up", w: "up", W: "up",
    ArrowDown: "down", s: "down", S: "down",
    ArrowLeft: "left", a: "left", A: "left",
    ArrowRight: "right", d: "right", D: "right"
  };
  const direction = directions[event.key];
  if (!direction || ["Tab", "Enter", " "].includes(event.key)) return;
  if (event.ctrlKey || event.altKey || event.metaKey) return;
  const target = event.target;
  if (target instanceof Element && (target.closest("input, textarea, select, button") || target.isContentEditable)) return;
  if (move(direction)) event.preventDefault();
});

document.querySelectorAll("[data-direction]").forEach((button) => {
  button.addEventListener("click", () => move(button.dataset.direction));
});

grid.addEventListener("click", (event) => {
  const target = event.target.closest(".tile");
  if (!target) return;
  const cellIndex = [...grid.children].indexOf(target);
  const row = Math.floor(cellIndex / layout[0].length);
  const col = cellIndex % layout[0].length;
  const rowDiff = row - position.row;
  const colDiff = col - position.col;
  if (Math.abs(rowDiff) + Math.abs(colDiff) !== 1) return;
  if (rowDiff === -1) move("up");
  else if (rowDiff === 1) move("down");
  else if (colDiff === -1) move("left");
  else move("right");
});

render();
