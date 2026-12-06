import { MazeData } from './maze';
import { AlertState, PickupType } from './types';

export interface RadarPickup {
  x: number;
  z: number;
  type: PickupType;
  collected: boolean;
  hidden: boolean;
}

export interface RadarPlate {
  x: number;
  z: number;
  activated: boolean;
  hidden: boolean;
}

export interface RadarWolf {
  x: number;
  z: number;
}

// Stealth Soliton Radar:
// Per game rules, TRAPS, ZOMBIES, SKELETONS, CREEPERS, and SECRET DOORS are NEVER shown on the radar!
export class SolitonRadar {
  private ctx: CanvasRenderingContext2D;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
  }

  public render(
    maze: MazeData,
    playerX: number,
    playerZ: number,
    playerYaw: number,
    plates: RadarPlate[],
    pickups: RadarPickup[],
    wolf: RadarWolf | null,
    openedSecretCells: Set<string>,
    alertState: AlertState,
    time: number
  ) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    const bgColor =
      alertState === 'ALERT'
        ? '#2a0808'
        : alertState === 'CAUTION'
        ? '#292008'
        : '#041c14';
    const gridColor =
      alertState === 'ALERT'
        ? 'rgba(255, 70, 70, 0.25)'
        : alertState === 'CAUTION'
        ? 'rgba(255, 200, 60, 0.25)'
        : 'rgba(64, 240, 175, 0.22)';
    const wallColor =
      alertState === 'ALERT'
        ? 'rgba(220, 60, 60, 0.72)'
        : alertState === 'CAUTION'
        ? 'rgba(235, 190, 60, 0.72)'
        : 'rgba(46, 204, 145, 0.68)';

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, w, h);

    const pad = 10;
    const cellW = (w - pad * 2) / maze.cols;
    const cellH = (h - pad * 2) / maze.rows;
    const cs = Math.min(cellW, cellH);
    const ox = (w - cs * maze.cols) / 2;
    const oy = (h - cs * maze.rows) / 2;

    // Radar scanlines / grid
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 18) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Build set of unopened secret chamber cells so they look like solid walls on radar!
    const hiddenChamberKeys = new Set<string>();
    for (const sd of maze.secretDoors) {
      const key = `${sd.chamberCol},${sd.chamberRow}`;
      if (!openedSecretCells.has(key)) {
        hiddenChamberKeys.add(key);
        hiddenChamberKeys.add(`${sd.doorCol},${sd.doorRow}`);
      }
    }

    // Draw maze walls (secret doors & unopened secret chambers disguised as walls!)
    ctx.fillStyle = wallColor;
    for (let r = 0; r < maze.rows; r++) {
      for (let c = 0; c < maze.cols; c++) {
        const val = maze.grid[r][c];
        const isWallOnRadar = val === 1 || val === 2 || hiddenChamberKeys.has(`${c},${r}`);
        if (isWallOnRadar) {
          ctx.fillRect(ox + c * cs, oy + r * cs, cs - 0.5, cs - 0.5);
        }
      }
    }

    const toRadar = (wx: number, wz: number) => ({
      rx: ox + (wx / maze.cellSize + 0.5) * cs,
      ry: oy + (wz / maze.cellSize + 0.5) * cs
    });

    // Pressure Plates (only visible ones — secret room plates appear once room is opened!)
    const pulse = 0.65 + 0.35 * Math.sin(time * 6);
    for (const pl of plates) {
      if (pl.hidden) continue;
      const { rx, ry } = toRadar(pl.x, pl.z);
      const sz = Math.max(7.5, cs * 0.62);
      if (pl.activated) {
        ctx.fillStyle = 'rgba(52, 211, 153, 0.35)';
        ctx.fillRect(rx - sz / 2, ry - sz / 2, sz, sz);
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(rx - sz / 2, ry - sz / 2, sz, sz);
      } else {
        ctx.fillStyle = `rgba(249, 115, 22, ${pulse})`;
        ctx.fillRect(rx - sz / 2, ry - sz / 2, sz, sz);
        ctx.strokeStyle = '#fed7aa';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(rx - sz / 2, ry - sz / 2, sz, sz);
      }
    }

    // Pickups (Qubits = purple, Sword = cyan, SOCOM = gold, Ration = green)
    for (const p of pickups) {
      if (p.collected || p.hidden) continue;
      const { rx, ry } = toRadar(p.x, p.z);
      if (p.type === 'qubit') {
        ctx.fillStyle = '#d946ef';
        ctx.fillRect(rx - 3.5, ry - 3.5, 7, 7);
      } else if (p.type === 'sword') {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(rx - 4, ry - 4, 8, 8);
      } else if (p.type === 'socom') {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(rx - 4, ry - 4, 8, 8);
      } else if (p.type === 'ration') {
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(rx - 3, ry - 3, 6, 6);
      } else {
        ctx.fillStyle = '#a3e635';
        ctx.fillRect(rx - 3, ry - 3, 6, 6);
      }
    }

    // Friendly Pet Wolf dot (if owned & alive!)
    if (wolf) {
      const { rx, ry } = toRadar(wolf.x, wolf.z);
      ctx.fillStyle = '#60a5fa';
      ctx.beginPath();
      ctx.arc(rx, ry, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Player dot + forward vision cone
    const { rx: px, ry: py } = toRadar(playerX, playerZ);
    const pAngle = Math.atan2(-Math.cos(playerYaw), -Math.sin(playerYaw));
    ctx.fillStyle = 'rgba(134, 239, 172, 0.34)';
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.arc(px, py, cs * 2.2, pAngle - 0.5, pAngle + 0.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ecfdf5';
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();

    // Radar sweep line
    const sweepY = (time * 48) % h;
    ctx.fillStyle =
      alertState === 'ALERT' ? 'rgba(255, 80, 80, 0.16)' : 'rgba(74, 222, 128, 0.14)';
    ctx.fillRect(0, sweepY, w, 3);
  }
}
