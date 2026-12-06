import { EnemyType, PhaseConfig, PickupType } from './types';

export interface GridPos {
  col: number;
  row: number;
}

export interface SpawnPickup {
  type: PickupType;
  col: number;
  row: number;
}

export interface SpawnEnemy {
  type: EnemyType;
  col: number;
  row: number;
}

export interface SpawnProp {
  kind: 'cardboard' | 'crate';
  col: number;
  row: number;
  offsetX: number;
  offsetZ: number;
}

export interface MazeData {
  cols: number;
  rows: number;
  cellSize: number;
  // 1 = wall, 0 = floor
  grid: number[][];
  start: GridPos;
  plates: GridPos[];
  pickups: SpawnPickup[];
  enemies: SpawnEnemy[];
  props: SpawnProp[];
}

function seededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function generateMaze(phase: PhaseConfig, attemptSeed = 0): MazeData {
  // Ensure odd dimensions for crisp maze corridors
  const cols = phase.mazeCols % 2 === 0 ? phase.mazeCols + 1 : phase.mazeCols;
  const rows = phase.mazeRows % 2 === 0 ? phase.mazeRows + 1 : phase.mazeRows;
  const rand = seededRandom((phase.index + 1) * 7919 + attemptSeed * 104729);

  const grid: number[][] = Array.from({ length: rows }, () => Array(cols).fill(1));

  // Recursive backtracker from (1, 1)
  const stack: GridPos[] = [{ col: 1, row: 1 }];
  grid[1][1] = 0;

  const dirs = [
    { dc: 0, dr: -2 },
    { dc: 2, dr: 0 },
    { dc: 0, dr: 2 },
    { dc: -2, dr: 0 }
  ];

  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const neighbors: { col: number; row: number; wc: number; wr: number }[] = [];

    for (const d of dirs) {
      const nc = cur.col + d.dc;
      const nr = cur.row + d.dr;
      if (nc > 0 && nc < cols - 1 && nr > 0 && nr < rows - 1 && grid[nr][nc] === 1) {
        neighbors.push({
          col: nc,
          row: nr,
          wc: cur.col + d.dc / 2,
          wr: cur.row + d.dr / 2
        });
      }
    }

    if (neighbors.length === 0) {
      stack.pop();
    } else {
      const next = neighbors[Math.floor(rand() * neighbors.length)];
      grid[next.wr][next.wc] = 0;
      grid[next.row][next.col] = 0;
      stack.push({ col: next.col, row: next.row });
    }
  }

  // Braid / carve tactical loops so players can flank mobs and dodge Creepers!
  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      if (grid[r][c] === 1) {
        const horizOpen = grid[r][c - 1] === 0 && grid[r][c + 1] === 0 && grid[r - 1][c] === 1 && grid[r + 1][c] === 1;
        const vertOpen = grid[r - 1][c] === 0 && grid[r + 1][c] === 0 && grid[r][c - 1] === 1 && grid[r][c + 1] === 1;
        if ((horizOpen || vertOpen) && rand() < phase.loopFactor) {
          grid[r][c] = 0;
        }
      }
    }
  }

  const start: GridPos = { col: 1, row: 1 };

  // BFS from start to compute distances for smart item/exit/enemy placement
  const dist: number[][] = Array.from({ length: rows }, () => Array(cols).fill(-1));
  const queue: GridPos[] = [start];
  dist[start.row][start.col] = 0;
  let farthest: GridPos = start;

  while (queue.length > 0) {
    const p = queue.shift()!;
    if (dist[p.row][p.col] > dist[farthest.row][farthest.col]) {
      farthest = p;
    }
    for (const [dc, dr] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ]) {
      const nc = p.col + dc;
      const nr = p.row + dr;
      if (nc >= 0 && nc < cols && nr >= 0 && nr < rows && grid[nr][nc] === 0 && dist[nr][nc] === -1) {
        dist[nr][nc] = dist[p.row][p.col] + 1;
        queue.push({ col: nc, row: nr });
      }
    }
  }

  // Collect all walkable cells excluding start
  const openCells: GridPos[] = [];
  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      if (grid[r][c] === 0 && !(c === start.col && r === start.row)) {
        openCells.push({ col: c, row: r });
      }
    }
  }

  // Shuffle helper
  const shuffle = <T>(arr: T[]) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  const usedKey = new Set<string>([`${start.col},${start.row}`]);
  const plates: GridPos[] = [];
  const pickups: SpawnPickup[] = [];
  const enemies: SpawnEnemy[] = [];
  const props: SpawnProp[] = [];

  // Place 8 PRESSURE PLATES well spread across the maze (greedy farthest-point sampling!)
  const plateCandidates = shuffle(openCells.filter((p) => dist[p.row][p.col] >= 2));
  if (plateCandidates.length > 0) {
    // Seed first plate at farthest cell so maze exploration reaches deep corners
    plates.push(farthest);
    usedKey.add(`${farthest.col},${farthest.row}`);

    while (plates.length < phase.plateCount) {
      let best: GridPos | null = null;
      let bestMinDist = -1;
      for (const cand of plateCandidates) {
        if (usedKey.has(`${cand.col},${cand.row}`)) continue;
        let minD = Infinity;
        for (const pl of plates) {
          const d = Math.hypot(cand.col - pl.col, cand.row - pl.row);
          if (d < minD) minD = d;
        }
        // Slight randomness so layouts stay fresh
        const score = minD + rand() * 0.45;
        if (score > bestMinDist) {
          bestMinDist = score;
          best = cand;
        }
      }
      if (!best) break;
      plates.push(best);
      usedKey.add(`${best.col},${best.row}`);
    }
  }

  // Place SWORD close to start (distance 2..6) so player finds melee weapon early!
  const nearCells = shuffle(
    openCells.filter((p) => !usedKey.has(`${p.col},${p.row}`) && dist[p.row][p.col] >= 2 && dist[p.row][p.col] <= 6)
  );
  const swordCell = nearCells[0] || openCells.find((p) => !usedKey.has(`${p.col},${p.row}`));
  if (swordCell) {
    pickups.push({ type: 'sword', col: swordCell.col, row: swordCell.row });
    usedKey.add(`${swordCell.col},${swordCell.row}`);
  }

  // Place SOCOM Pistol at medium distance (distance 5..12)
  const midCells = shuffle(
    openCells.filter(
      (p) => !usedKey.has(`${p.col},${p.row}`) && dist[p.row][p.col] >= 4 && dist[p.row][p.col] <= 12
    )
  );
  const socomCell = midCells[0] || openCells.find((p) => !usedKey.has(`${p.col},${p.row}`));
  if (socomCell) {
    pickups.push({ type: 'socom', col: socomCell.col, row: socomCell.row });
    usedKey.add(`${socomCell.col},${socomCell.row}`);
  }

  // Place QUBITS spread across the maze
  const freeForPickups = shuffle(openCells.filter((p) => !usedKey.has(`${p.col},${p.row}`)));
  for (let i = 0; i < phase.qubitCount && freeForPickups.length > 0; i++) {
    const cell = freeForPickups.pop()!;
    pickups.push({ type: 'qubit', col: cell.col, row: cell.row });
    usedKey.add(`${cell.col},${cell.row}`);
  }

  // Place Ammo Crates
  for (let i = 0; i < phase.ammoCrates && freeForPickups.length > 0; i++) {
    const cell = freeForPickups.pop()!;
    pickups.push({ type: 'ammo', col: cell.col, row: cell.row });
    usedKey.add(`${cell.col},${cell.row}`);
  }

  // Place Rations
  for (let i = 0; i < phase.rationCount && freeForPickups.length > 0; i++) {
    const cell = freeForPickups.pop()!;
    pickups.push({ type: 'ration', col: cell.col, row: cell.row });
    usedKey.add(`${cell.col},${cell.row}`);
  }

  // Place Enemies away from player spawn (dist >= 5)
  const enemyPool = shuffle(openCells.filter((p) => dist[p.row][p.col] >= 5));
  const enemyTypes: EnemyType[] = ['zombie', 'creeper', 'skeleton'];
  for (const et of enemyTypes) {
    const count = phase.enemyCounts[et];
    for (let i = 0; i < count && enemyPool.length > 0; i++) {
      const cell = enemyPool.pop()!;
      enemies.push({ type: et, col: cell.col, row: cell.row });
    }
  }

  // Place Shadow Moses decorative props (Cardboard boxes & Military crates tucked into cell corners)
  const propCells = shuffle(openCells.filter((p) => !usedKey.has(`${p.col},${p.row}`))).slice(0, 8);
  for (let i = 0; i < propCells.length; i++) {
    const cell = propCells[i];
    // Push into a corner next to a wall so it doesn't block movement
    const ox = grid[cell.row][cell.col - 1] === 1 ? -1.25 : 1.25;
    const oz = grid[cell.row - 1][cell.col] === 1 ? -1.25 : 1.25;
    props.push({
      kind: i % 2 === 0 ? 'cardboard' : 'crate',
      col: cell.col,
      row: cell.row,
      offsetX: ox,
      offsetZ: oz
    });
  }

  return {
    cols,
    rows,
    cellSize: phase.cellSize,
    grid,
    start,
    plates,
    pickups,
    enemies,
    props
  };
}

export function cellToWorld(col: number, row: number, cellSize: number): { x: number; z: number } {
  return {
    x: col * cellSize,
    z: row * cellSize
  };
}

export function worldToCell(x: number, z: number, cellSize: number): GridPos {
  return {
    col: Math.round(x / cellSize),
    row: Math.round(z / cellSize)
  };
}
