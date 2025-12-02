import { CONFIG, MAP_DATA } from './config.js';
import { triggerHit } from './player.js';

export function updateProjectiles(dt, state) {
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
        const p = state.projectiles[i];
        p.x += p.dx * CONFIG.PROJECTILE_SPEED * dt;
        p.y += p.dy * CONFIG.PROJECTILE_SPEED * dt;
        p.life -= dt;

        const gx = Math.floor(p.x);
        const gy = Math.floor(p.y);
        const gateX = Math.floor(CONFIG.GRID_W / 2);
        const gateY = Math.floor(CONFIG.GRID_H / 2);
        const isGate = (gx === gateX && (gy === 0 || gy === CONFIG.GRID_H - 1)) || 
                       (gy === gateY && (gx === 0 || gx === CONFIG.GRID_W - 1));

        if (gx >= 0 && gx < CONFIG.GRID_W && gy >= 0 && gy < CONFIG.GRID_H) {
            if (MAP_DATA[gy][gx] === 1 && !isGate) p.life = 0;
        }

        if (p.life > 0) {
            const hitRadius = 0.5;

            if (p.ownerId !== state.myId) {
                const dx = state.players[state.myId]?.x ? state.players[state.myId].x - p.x : 0;
                const dy = state.players[state.myId]?.y ? state.players[state.myId].y - p.y : 0;
                if (dx*dx + dy*dy < hitRadius*hitRadius) {
                    triggerHit(state.players[state.myId], p.dx, p.dy);
                    p.life = 0;
                }
            }

            if (p.life > 0) {
                for (const npc of state.npcs) {
                    // Skip shop NPC collision if hidden
                    if (state.inAlternateArea) break;
                    
                    const dx = npc.x - p.x;
                    const dy = npc.y - p.y;
                    if (dx*dx + dy*dy < hitRadius*hitRadius) {
                        triggerHit(npc, p.dx, p.dy);
                        p.life = 0;
                        break;
                    }
                }
            }

            // Monster Collision
            if (p.life > 0 && state.monsters) {
                for (let j = state.monsters.length - 1; j >= 0; j--) {
                    const m = state.monsters[j];
                    const dx = m.x - p.x;
                    const dy = m.y - p.y;
                    if (dx*dx + dy*dy < hitRadius*hitRadius) {
                        triggerHit(m, p.dx, p.dy);
                        p.life = 0;
                        
                        // Damage Monster
                        m.hp -= 10;
                        if (m.hp <= 0) {
                            state.monsters.splice(j, 1);
                        }
                        break;
                    }
                }
            }

            if (p.life > 0) {
                for (const id in state.players) {
                    if (id === p.ownerId) continue;
                    const target = state.players[id];
                    const dx = target.x - p.x;
                    const dy = target.y - p.y;
                    if (dx*dx + dy*dy < hitRadius*hitRadius) {
                        triggerHit(target, p.dx, p.dy);
                        p.life = 0;
                        break;
                    }
                }
            }
        }

        if (p.life <= 0) state.projectiles.splice(i, 1);
    }
}