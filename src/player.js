import { Input } from './input.js';
import { CONFIG, MAP_DATA } from './config.js';
import { playSound } from './assets.js';
import { interactWithNPC } from './ai.js';

// Local player tracked here and exported
export const localPlayer = {
    x: 10.5,
    y: 5.5,
    vx: 0,
    vy: 0,
    facing: 'right',
    aimAngle: 0,
    lastShot: 0,
    talking: false,
    hitAnim: null,
    isMoving: false,
    wasMoving: false
};

let roomRef;
let stateRef;
let rendererRef;

// Initialize any hooks that need room/state/renderer
export function initPlayerLogic(room, state, renderer) {
    roomRef = room;
    stateRef = state;
    rendererRef = renderer;
    
    // Debug helper
    window.localPlayer = localPlayer;

    // Initial spawn presence
    room.updatePresence({
        x: localPlayer.x,
        y: localPlayer.y,
        facing: localPlayer.facing,
        aimAngle: localPlayer.aimAngle,
        isMoving: false,
        lastSeq: 0
    });
}

// Helper to update facing from mouse (kept internal)
function updateFacingFromMouse() {
    if (!Input.mouse.moved || !rendererRef) return;

    const tileSize = CONFIG.TILE_SIZE * CONFIG.SCALE;
    const originX_Screen = rendererRef.canvas.width / 2;
    const originY_Screen = rendererRef.canvas.height / 2;

    const dx = Input.mouse.x - originX_Screen;
    const dy = Input.mouse.y - originY_Screen;

    localPlayer.aimAngle = Math.atan2(dy, dx);

    const len = Math.hypot(dx, dy);
    if (len < 0.01) return;

    if (Math.abs(dx) > Math.abs(dy)) {
        localPlayer.facing = dx > 0 ? 'right' : 'left';
    } else {
        localPlayer.facing = dy > 0 ? 'down' : 'up';
    }
}

export function updateLocalPlayer(dt) {
    const isFrozen = localPlayer.talking;

    if (!isFrozen) {
        const move = Input.getMovementVector();
        const speed = CONFIG.PLAYER_SPEED * dt;

        let nextX = localPlayer.x + move.x * speed;
        let nextY = localPlayer.y + move.y * speed;

        const checkCollision = (x, y) => {
            const gx = Math.floor(x);
            const gy = Math.floor(y);
            if (gy < 0 || gy >= CONFIG.GRID_H || gx < 0 || gx >= CONFIG.GRID_W) return true;

            // Shop collision footprint
            if (gx >= 3 && gx <= 5 && gy >= 2 && gy <= 3) return true;

            const gateX = Math.floor(CONFIG.GRID_W / 2);
            const gateY = Math.floor(CONFIG.GRID_H / 2);

            if (gx === gateX && (gy === 0 || gy === CONFIG.GRID_H - 1)) return false;
            if (gy === gateY && (gx === 0 || gx === CONFIG.GRID_W - 1)) return false;

            if (gy === 1 && (gx === gateX - 1 || gx === gateX + 1)) return false;
            if (gy === CONFIG.GRID_H - 2 && (gx === gateX - 1 || gx === gateX + 1)) return false;

            return MAP_DATA[gy][gx] === 1;
        };

        const margin = 0.3;
        if (!checkCollision(nextX - margin, localPlayer.y - margin) && 
            !checkCollision(nextX + margin, localPlayer.y + margin) &&
            !checkCollision(nextX + margin, localPlayer.y - margin) && 
            !checkCollision(nextX - margin, localPlayer.y + margin)) {
            localPlayer.x = nextX;
        }

        if (!checkCollision(localPlayer.x - margin, nextY - margin) && 
            !checkCollision(localPlayer.x + margin, nextY + margin) &&
            !checkCollision(localPlayer.x + margin, nextY - margin) && 
            !checkCollision(localPlayer.x - margin, nextY + margin)) {
            localPlayer.y = nextY;
        }

        if (move.y < 0) {
            localPlayer.facing = 'up';
        } else if (move.x !== 0) {
            localPlayer.facing = move.x > 0 ? 'right' : 'left';
        } else if (move.y > 0) {
            localPlayer.facing = 'down';
        }

        localPlayer.isMoving = (move.x !== 0 || move.y !== 0);

        updateFacingFromMouse();
    }

    // Network Sync (throttle)
    const now = Date.now();
    const movingChanged = localPlayer.isMoving !== localPlayer.wasMoving;

    if (now - stateRef.lastUpdate > 50) {
        if (localPlayer.isMoving || movingChanged || now - stateRef.lastUpdate > 1000) {
            roomRef.updatePresence({
                x: localPlayer.x,
                y: localPlayer.y,
                facing: localPlayer.facing,
                aimAngle: localPlayer.aimAngle,
                isMoving: localPlayer.isMoving
            });
            stateRef.lastUpdate = now;
            localPlayer.wasMoving = localPlayer.isMoving;
        }
    }

    // Shooting
    if (!isFrozen && Input.isShooting() && (now/1000) - localPlayer.lastShot > CONFIG.FIRE_RATE) {
        localPlayer.lastShot = now/1000;

        const angle = localPlayer.aimAngle;
        const dx = Math.cos(angle);
        const dy = Math.sin(angle);

        const offsetDist = 0.5;
        const muzzleX = localPlayer.x + dx * offsetDist;
        const muzzleY = localPlayer.y + dy * offsetDist;

        spawnProjectile(muzzleX, muzzleY, dx, dy, stateRef.myId, stateRef);
        playSound('shoot');

        roomRef.send({
            type: 'shoot',
            x: muzzleX,
            y: muzzleY,
            dx: dx,
            dy: dy,
            ownerId: stateRef.myId
        });
    }

    // Interaction with NPCs
    let nearbyNPC = null;
    stateRef.npcs.forEach(npc => {
        const dist = Math.hypot(npc.x - localPlayer.x, npc.y - localPlayer.y);
        if (dist < 1.5) nearbyNPC = npc;
    });

    const prompt = document.getElementById('interaction-label');
    if (nearbyNPC) {
        if (!localPlayer.talking) {
            prompt.style.display = 'block';
            const screenPos = rendererRef.gridToScreen(nearbyNPC.x, nearbyNPC.y, localPlayer.x, localPlayer.y);
            prompt.style.left = screenPos.x + 'px';
            prompt.style.top = (screenPos.y - 40) + 'px';

            if (Input.keys['KeyT'] || Input.keys['t']) {
                localPlayer.talking = true;
                Input.keys['KeyT'] = false;
                Input.keys['t'] = false;
                prompt.style.display = 'none';
                interactWithNPC(nearbyNPC, () => {
                    localPlayer.talking = false;
                });
            }
        } else {
            prompt.style.display = 'none';
        }
    } else {
        prompt.style.display = 'none';
    }

    if (!localPlayer.talking && Input.mouse.leftDown && nearbyNPC) {
        localPlayer.talking = true;
        Input.mouse.leftDown = false;
        interactWithNPC(nearbyNPC, () => {
             localPlayer.talking = false;
        });
    }
}

// Simple interpolation for peers
export function updatePeers() {
    for (const id in stateRef.players) {
        const p = stateRef.players[id];
        if (p.targetX !== undefined) {
            p.x += (p.targetX - p.x) * 0.2;
            p.y += (p.targetY - p.y) * 0.2;
        }
    }
}

// Hit animation trigger (exported)
export function triggerHit(entity, dx, dy) {
    entity.hitAnim = {
        vx: dx * 0.5,
        vy: dy * 0.5,
        startTime: Date.now(),
        duration: 500
    };
}

// Spawn projectile helper (exported)
export function spawnProjectile(x, y, dx, dy, ownerId, stateObj) {
    stateObj.projectiles.push({ x, y, dx, dy, ownerId, life: 0.5 });
}