import { localPlayer, updateLocalPlayer, updatePeers } from './player.js';
import { updateNPCs, updateMonsters } from './npcs.js';
import { updateProjectiles } from './projectiles.js';
import { CONFIG } from './config.js';

export function initGameLoop({ room, state: stateObj, renderer, updateLocalPlayer: localUpd, updatePeers: peersUpd, updateNPCs: npcsUpd, updateMonsters: monstersUpd, updateProjectiles: projUpd }) {
    let lastTime = 0;

    function gameLoop(timestamp) {
        if (!lastTime) lastTime = timestamp;
        let dt = (timestamp - lastTime) / 1000;
        lastTime = timestamp;
        
        // Prevent huge dt on first frame or tab switch
        if (dt > 0.1) dt = 0.1;

        // Progress time
        stateObj.time = (stateObj.time + dt) % (stateObj.CONFIG?.DAY_LENGTH || 1440);

        // Update systems
        localUpd(dt);
        peersUpd();
        npcsUpd(dt, stateObj);
        if (stateObj.inAlternateArea) {
            monstersUpd(dt, stateObj);
        }
        projUpd(dt, stateObj);

        // Sync local player into renderable players list
        stateObj.players[stateObj.myId] = {
            ...localPlayer, 
            id: stateObj.myId,
            username: room.peers[stateObj.myId]?.username || 'Me'
        };

        // Area Transition Logic
        // Check if player has exited the Town boundaries
        if (localPlayer) {
            const margin = 0.5;
            const gw = CONFIG.GRID_W;
            const gh = CONFIG.GRID_H;
            
            const outsideBounds = 
                localPlayer.x < margin || 
                localPlayer.x > gw - margin || 
                localPlayer.y < margin || 
                localPlayer.y > gh - margin;

            if (outsideBounds && !stateObj.inAlternateArea) {
                // Enter Lava Area
                stateObj.inAlternateArea = true;
                stateObj.time = (1440 * 0.6) % 1440; // Set to ominous time
                stateObj.wave = 1;
                stateObj.waveTimer = 3; // Start soon
                stateObj.monsters = [];
            } else if (!outsideBounds && stateObj.inAlternateArea) {
                // Determine if we should return to town? 
                // For now, let's keep them in the lava world if they are outside, 
                // but if they walk BACK fully inside, they return to town.
                // Use a hysteresis/buffer to prevent flickering at the edge.
                const innerMargin = 2.0;
                if (localPlayer.x > innerMargin && localPlayer.x < gw - innerMargin &&
                    localPlayer.y > innerMargin && localPlayer.y < gh - innerMargin) {
                    stateObj.inAlternateArea = false;
                    stateObj.monsters = []; // Clear monsters
                    stateObj.wave = 0;
                }
            }
        }

        // Wave Logic
        if (stateObj.inAlternateArea) {
            if (stateObj.monsters.length === 0) {
                stateObj.waveTimer -= dt;
                if (stateObj.waveTimer <= 0) {
                    // Spawn Wave
                    const count = 3 + stateObj.wave * 2;
                    for(let i=0; i<count; i++) {
                        // Spawn randomly around the perimeter
                        let mx, my;
                        if (Math.random() < 0.5) {
                            mx = Math.random() < 0.5 ? -1 : CONFIG.GRID_W + 1;
                            my = Math.random() * CONFIG.GRID_H;
                        } else {
                            mx = Math.random() * CONFIG.GRID_W;
                            my = Math.random() < 0.5 ? -1 : CONFIG.GRID_H + 1;
                        }
                        
                        stateObj.monsters.push({
                            id: `m_${stateObj.wave}_${i}`,
                            x: mx,
                            y: my,
                            speed: 2 + Math.random() * 2,
                            hp: 10 + stateObj.wave * 5,
                            type: 'monster',
                            facing: 'down'
                        });
                    }
                    stateObj.wave++;
                    stateObj.waveTimer = 5; // Delay before next wave if cleared immediately? No, logic above waits for clear.
                }
            }
        }

        renderer.render(stateObj, stateObj.myId, stateObj.time);

        requestAnimationFrame(gameLoop);
    }

    requestAnimationFrame(gameLoop);
}