import { EnemyType, PhaseConfig, PickupType } from './types';

export interface GridPos {
  col: number;
  row: number;
}

export interface SpawnPickup {
  type: PickupType;
  col: number;
  row: number;
  offsetX?: number;
  offsetZ?: number;
  secretRoomId?: number;
}

export interface SpawnPlate {
  col: number;
  row: number;
  offsetX?: number;
  offsetZ?: number;
  secretRoomId?: number;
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

export interface SecretDoorSpawn {
  id: number;
  doorCol: number;
  doorRow: number;
  chamberCol: number;
  chamberRow: number;
  // Direction pointing from corridor into the secret door
  dirCol: number;
  dirRow: number;
}

export interface MazeData {
  cols: number;
  rows: number;
  cellSize: number;
  // 1 = solid wall, 0 = open floor, 2 = secret door wall (blocks until opened)
  grid: number[][];
  start: GridPos;
  plates: SpawnPlate[];
  traps: GridPos[];
  secretDoors: SecretDoorSpawn[];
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

// Always deterministic per phase (attemptSeed = 0) so traps & secret rooms stay in the exact same places per mission!
export function generateMaze(phase: PhaseConfig): MazeData {
  const innerCols = phase.mazeCols % 2 === 0 ? phase.mazeCols + 1 : phase.mazeCols;
  const innerRows = phase.mazeRows % 2 === 0 ? phase.mazeRows + 1 : phase.mazeRows;
  // Pad by 2 solid rings around the maze so Secret Chambers can always be carved cleanly behind corridor walls
  const pad = 2;
  const cols = innerCols + pad * 2;
  const rows = innerRows + pad * 2;

  const rand = seededRandom((phase.index + 1) * 7919 + 1337);
  const grid: number[][] = Array.from({ length: rows }, () => Array(cols).fill(1));

  // Recursive backtracker inside inner area [pad+1 .. pad+innerCols-2]
  const startCol = pad + 1;
  const startRow = pad + 1;
  const stack: GridPos[] = [{ col: startCol, row: startRow }];
  grid[startRow][startCol] = 0;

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
      if (
        nc > pad &&
        nc < pad + innerCols - 1 &&
        nr > pad &&
        nr < pad + innerRows - 1 &&
        grid[nr][nc] === 1
      ) {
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

  // Braid / carve tactical loops so players can flank mobs and dodge Creepers
  for (let r = pad + 1; r < pad + innerRows - 1; r++) {
    for (let c = pad + 1; c < pad + innerCols - 1; c++) {
      if (grid[r][c] === 1) {
        const horizOpen =
          grid[r][c - 1] === 0 && grid[r][c + 1] === 0 && grid[r - 1][c] === 1 && grid[r + 1][c] === 1;
        const vertOpen =
          grid[r - 1][c] === 0 && grid[r + 1][c] === 0 && grid[r][c - 1] === 1 && grid[r][c + 1] === 1;
        if ((horizOpen || vertOpen) && rand() < phase.loopFactor) {
          grid[r][c] = 0;
        }
      }
    }
  }

  const start: GridPos = { col: startCol, row: startRow };

  // BFS distances from start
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

  const openCells: GridPos[] = [];
  for (let r = pad + 1; r < pad + innerRows - 1; r++) {
    for (let c = pad + 1; c < pad + innerCols - 1; c++) {
      if (grid[r][c] === 0 && !(c === start.col && r === start.row)) {
        openCells.push({ col: c, row: r });
      }
    }
  }

  const shuffle = <T>(arr: T[]) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  const usedKey = new Set<string>([`${start.col},${start.row}`]);
  const plates: SpawnPlate[] = [];
  const traps: GridPos[] = [];
  const secretDoors: SecretDoorSpawn[] = [];
  const pickups: SpawnPickup[] = [];
  const enemies: SpawnEnemy[] = [];
  const props: SpawnProp[] = [];

  // 1. Place 8 Normal Pressure Plates evenly spread across main maze
  const plateCandidates = shuffle(openCells.filter((p) => dist[p.row][p.col] >= 2));
  if (plateCandidates.length > 0) {
    plates.push({ col: farthest.col, row: farthest.row });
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
        const score = minD + rand() * 0.45;
        if (score > bestMinDist) {
          bestMinDist = score;
          best = cand;
        }
      }
      if (!best) break;
      plates.push({ col: best.col, row: best.row });
      usedKey.add(`${best.col},${best.row}`);
    }
  }

  // 2. Carve SECRET DOORS + SECRET TREASURE ROOMS (1 in Phase 1-2, 2 in Phase 3-4)
  // Inside each Secret Room: 2 Bonus Pressure Plates + 5 Bonus Qubits!
  const targetSecrets = phase.index >= 2 ? 2 : 1;
  const secretCandidates: {
    corridorCol: number;
    corridorRow: number;
    doorCol: number;
    doorRow: number;
    chamberCol: number;
    chamberRow: number;
    dirCol: number;
    dirRow: number;
  }[] = [];

  const cardinal = [
    { dc: 0, dr: -1 },
    { dc: 0, dr: 1 },
    { dc: -1, dr: 0 },
    { dc: 1, dr: 0 }
  ];

  for (const cell of openCells) {
    if (dist[cell.row][cell.col] < 3) continue;
    for (const d of cardinal) {
      const doorC = cell.col + d.dc;
      const doorR = cell.row + d.dr;
      const chC = cell.col + d.dc * 2;
      const chR = cell.row + d.dr * 2;
      if (chC <= 0 || chC >= cols - 1 || chR <= 0 || chR >= rows - 1) continue;
      if (grid[doorR][doorC] !== 1 || grid[chR][chC] !== 1) continue;
      // Ensure chamber is surrounded by solid walls on all sides (except door)
      let isolated = true;
      for (const n of cardinal) {
        const nc = chC + n.dc;
        const nr = chR + n.dr;
        if (nc === doorC && nr === doorR) continue;
        if (grid[nr][nc] !== 1) {
          isolated = false;
          break;
        }
      }
      // Also ensure door only touches our corridor on the front
      if (isolated) {
        secretCandidates.push({
          corridorCol: cell.col,
          corridorRow: cell.row,
          doorCol: doorC,
          doorRow: doorR,
          chamberCol: chC,
          chamberRow: chR,
          dirCol: d.dc,
          dirRow: d.dr
        });
      }
    }
  }

  const shuffledSecrets = shuffle(secretCandidates);
  let nextSecretId = 1;
  for (const sc of shuffledSecrets) {
    if (secretDoors.length >= targetSecrets) break;
    // Keep secret doors spaced apart
    const tooClose = secretDoors.some(
      (ex) => Math.hypot(ex.doorCol - sc.doorCol, ex.doorRow - sc.doorRow) < 5
    );
    if (tooClose) continue;
    if (grid[sc.doorRow][sc.doorCol] !== 1 || grid[sc.chamberRow][sc.chamberCol] !== 1) continue;

    const sid = nextSecretId++;
    grid[sc.doorRow][sc.doorCol] = 2; // 2 = secret door (blocks until opened)
    grid[sc.chamberRow][sc.chamberCol] = 0; // open floor chamber behind door!

    secretDoors.push({
      id: sid,
      doorCol: sc.doorCol,
      doorRow: sc.doorRow,
      chamberCol: sc.chamberCol,
      chamberRow: sc.chamberRow,
      dirCol: sc.dirCol,
      dirRow: sc.dirRow
    });

    // Place 2 bonus Pressure Plates + 5 bonus Qubits inside the Secret Chamber!
    plates.push({
      col: sc.chamberCol,
      row: sc.chamberRow,
      offsetX: -0.78,
      offsetZ: 0,
      secretRoomId: sid
    });
    plates.push({
      col: sc.chamberCol,
      row: sc.chamberRow,
      offsetX: 0.78,
      offsetZ: 0,
      secretRoomId: sid
    });

    const qubitOffsets: [number, number][] = [
      [0, 0],
      [-0.85, -0.85],
      [0.85, -0.85],
      [-0.85, 0.85],
      [0.85, 0.85]
    ];
    for (const [ox, oz] of qubitOffsets) {
      pickups.push({
        type: 'qubit',
        col: sc.chamberCol,
        row: sc.chamberRow,
        offsetX: ox,
        offsetZ: oz,
        secretRoomId: sid
      });
    }
  }

  // 3. Place FIXED LAVA TRAPS in straight corridors (always in the same spot per mission, jumpable!)
  const trapTargetCount = [3, 4, 6, 8][phase.index] ?? 4;
  const straightCorridorCells = shuffle(
    openCells.filter((p) => {
      if (usedKey.has(`${p.col},${p.row}`)) return false;
      if (dist[p.row][p.col] < 3) return false;
      const horiz =
        grid[p.row][p.col - 1] === 0 &&
        grid[p.row][p.col + 1] === 0 &&
        grid[p.row - 1][p.col] === 1 &&
        grid[p.row + 1][p.col] === 1;
      const vert =
        grid[p.row - 1][p.col] === 0 &&
        grid[p.row + 1][p.col] === 0 &&
        grid[p.row][p.col - 1] === 1 &&
        grid[p.row][p.col + 1] === 1;
      return horiz || vert;
    })
  );

  for (const tc of straightCorridorCells) {
    if (traps.length >= trapTargetCount) break;
    const tooClose = traps.some((ex) => Math.hypot(ex.col - tc.col, ex.row - tc.row) < 3);
    if (tooClose) continue;
    traps.push(tc);
    usedKey.add(`${tc.col},${tc.row}`);
  }

  // 4. Place SWORD close to start (distance 2..6)
  const nearCells = shuffle(
    openCells.filter((p) => !usedKey.has(`${p.col},${p.row}`) && dist[p.row][p.col] >= 2 && dist[p.row][p.col] <= 6)
  );
  const swordCell = nearCells[0] || openCells.find((p) => !usedKey.has(`${p.col},${p.row}`));
  if (swordCell) {
    pickups.push({ type: 'sword', col: swordCell.col, row: swordCell.row });
    usedKey.add(`${swordCell.col},${swordCell.row}`);
  }

  // 5. Place SOCOM Pistol at medium distance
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

  // 6. Place QUBITS, AMMO & RATIONS across the maze
  const freeForPickups = shuffle(openCells.filter((p) => !usedKey.has(`${p.col},${p.row}`)));
  for (let i = 0; i < phase.qubitCount && freeForPickups.length > 0; i++) {
    const cell = freeForPickups.pop()!;
    pickups.push({ type: 'qubit', col: cell.col, row: cell.row });
    usedKey.add(`${cell.col},${cell.row}`);
  }
  for (let i = 0; i < phase.ammoCrates && freeForPickups.length > 0; i++) {
    const cell = freeForPickups.pop()!;
    pickups.push({ type: 'ammo', col: cell.col, row: cell.row });
    usedKey.add(`${cell.col},${cell.row}`);
  }
  for (let i = 0; i < phase.rationCount && freeForPickups.length > 0; i++) {
    const cell = freeForPickups.pop()!;
    pickups.push({ type: 'ration', col: cell.col, row: cell.row });
    usedKey.add(`${cell.col},${cell.row}`);
  }

  // 7. Place Enemies away from player spawn & traps
  const enemyPool = shuffle(
    openCells.filter(
      (p) =>
        dist[p.row][p.col] >= 5 &&
        !traps.some((t) => t.col === p.col && t.row === p.row)
    )
  );
  const enemyTypes: EnemyType[] = ['zombie', 'creeper', 'skeleton'];
  for (const et of enemyTypes) {
    const count = phase.enemyCounts[et];
    for (let i = 0; i < count && enemyPool.length > 0; i++) {
      const cell = enemyPool.pop()!;
      enemies.push({ type: et, col: cell.col, row: cell.row });
    }
  }

  // 8. Decorative Shadow Moses Props
  const propCells = shuffle(openCells.filter((p) => !usedKey.has(`${p.col},${p.row}`))).slice(0, 8);
  for (let i = 0; i < propCells.length; i++) {
    const cell = propCells[i];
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
    traps,
    secretDoors,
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
