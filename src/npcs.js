import { localPlayer } from './player.js';

export function updateNPCs(dt, state) {
    state.npcs.forEach(npc => {
        let closestDist = Infinity;
        let targetPlayer = null;

        const dLocal = Math.hypot(localPlayer.x - npc.x, localPlayer.y - npc.y);
        if (dLocal < closestDist) {
            closestDist = dLocal;
            targetPlayer = localPlayer;
        }

        Object.keys(state.players).forEach(id => {
            if (id === state.myId) return;
            const p = state.players[id];
            const d = Math.hypot(p.x - npc.x, p.y - npc.y);
            if (d < closestDist) {
                closestDist = d;
                targetPlayer = p;
            }
        });

        const WATCH_DIST = 3.5;

        if (closestDist < WATCH_DIST && targetPlayer) {
            npc.aiState = 'watch';
            npc.isMoving = false;
            npc.aiTimer = 1000;

            const dx = targetPlayer.x - npc.x;
            const dy = targetPlayer.y - npc.y;
            if (Math.abs(dx) > Math.abs(dy)) {
                npc.facing = dx > 0 ? 'right' : 'left';
            } else {
                npc.facing = dy > 0 ? 'down' : 'up';
            }
        } else {
            if (npc.aiState === 'watch') {
                npc.aiState = 'idle';
            }

            if (npc.aiState === 'idle') {
                npc.aiTimer -= dt * 1000;
                npc.isMoving = false;
                if (npc.aiTimer <= 0) {
                    npc.aiState = 'wander';
                    const b = npc.patrolBounds;
                    npc.targetX = b.x1 + Math.random() * (b.x2 - b.x1);
                    npc.targetY = b.y1 + Math.random() * (b.y2 - b.y1);
                }
            } else if (npc.aiState === 'wander') {
                const speed = 0.9 * dt;
                const dx = npc.targetX - npc.x;
                const dy = npc.targetY - npc.y;
                const dist = Math.hypot(dx, dy);

                if (dist < speed) {
                    npc.x = npc.targetX;
                    npc.y = npc.targetY;
                    npc.aiState = 'idle';
                    npc.aiTimer = 2000 + Math.random() * 3000;
                } else {
                    npc.x += (dx / dist) * speed;
                    npc.y += (dy / dist) * speed;
                    npc.isMoving = true;
                    
                    if (Math.abs(dx) > Math.abs(dy)) {
                        npc.facing = dx > 0 ? 'right' : 'left';
                    } else {
                        npc.facing = dy > 0 ? 'down' : 'up';
                    }
                }
            }
        }
    });
}

// Backwards-compatible wrapper used by game-loop
export function updateNPCsWrapper(dt, state) {
    updateNPCs(dt, state);
}

export { updateNPCs as updateNPCsImpl };

