import { localPlayer, triggerHit } from './player.js';

export function updateNPCs(dt, state) {
    if (state.inAlternateArea) return; // Disable Shop NPCs in Lava Mode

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

export function updateMonsters(dt, state) {
    // Determine target (Local Player only for now in this simple implementation)
    const target = localPlayer;
    if (!target) return;

    state.monsters.forEach(m => {
        // Simple Chase AI
        const dx = target.x - m.x;
        const dy = target.y - m.y;
        const dist = Math.hypot(dx, dy);
        
        // Movement
        if (dist > 0.8) {
            m.x += (dx / dist) * m.speed * dt;
            m.y += (dy / dist) * m.speed * dt;
            m.isMoving = true;
        } else {
            m.isMoving = false;
            // Attack logic (Touch damage)
            if (dist < 0.8) {
               // Only apply hit if player isn't already in hit anim? 
               // For simplicity, just push player
               // In a real game we'd have HP. Here we just knock them around.
               // Or trigger a hit anim on the player
               if (!target.hitAnim && Math.random() < 0.05) { // Random chance to hit per frame to avoid stunlock
                   triggerHit(target, dx, dy);
               }
            }
        }

        // Facing
        if (Math.abs(dx) > Math.abs(dy)) {
            m.facing = dx > 0 ? 'right' : 'left';
        } else {
            m.facing = dy > 0 ? 'down' : 'up';
        }
    });
}

// Backwards-compatible wrapper used by game-loop
export function updateNPCsWrapper(dt, state) {
    updateNPCs(dt, state);
}

export { updateNPCs as updateNPCsImpl };

