import { localPlayer, updateLocalPlayer, updatePeers } from './player.js';
import { updateNPCs } from './npcs.js';
import { updateProjectiles } from './projectiles.js';

export function initGameLoop({ room, state: stateObj, renderer, updateLocalPlayer: localUpd, updatePeers: peersUpd, updateNPCs: npcsUpd, updateProjectiles: projUpd }) {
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
        projUpd(dt, stateObj);

        // Sync local player into renderable players list
        stateObj.players[stateObj.myId] = {
            ...localPlayer, 
            id: stateObj.myId,
            username: room.peers[stateObj.myId]?.username || 'Me'
        };

        // Alternate area toggle (north gate)
        if (localPlayer && localPlayer.y < 0.5) {
            stateObj.inAlternateArea = true;
            stateObj.time = (1440 * 0.6) % 1440;
        } else if (localPlayer && localPlayer.y > 1.5) {
            stateObj.inAlternateArea = false;
        }

        renderer.render(stateObj, stateObj.myId, stateObj.time);

        requestAnimationFrame(gameLoop);
    }

    requestAnimationFrame(gameLoop);
}