// Lightweight orchestrator - moved heavy logic into modules for clarity

import { Input } from './input.js';
import { Renderer } from './renderer.js';
import { CONFIG, MAP_DATA } from './config.js';
import { ASSETS, loadAssets, playSound } from './assets.js';
import { interactWithNPC } from './ai.js';

import { initPlayerLogic, updateLocalPlayer, updatePeers, localPlayer, triggerHit, spawnProjectile } from './player.js';
import { updateNPCs, updateMonsters } from './npcs.js';
import { updateProjectiles } from './projectiles.js';
import { initGameLoop } from './game-loop.js';

// Shared networking room (kept minimal here for clarity)
const room = new WebsimSocket();

// Shared state (rendered by Renderer)
export const state = {
    players: {}, // Stores interpolated player states
    npcs: [
        { 
            id: 'npc_shop', 
            x: 4.5, 
            y: 4.5, 
            canTalk: true, 
            facing: 'down',
            // AI State
            aiState: 'idle',
            aiTimer: 0,
            targetX: 4.5,
            targetY: 4.5,
            patrolBounds: { x1: 2.5, x2: 6.5, y1: 4.5, y2: 6.5 }
        }
    ],
    monsters: [],
    projectiles: [],
    myId: null,
    lastUpdate: 0,
    time: 1440 * 0.25, // Start at Sunrise (0.25 of 1440)
    inAlternateArea: false,
    wave: 0,
    waveTimer: 0
};

// Local player object (moved to player.js, exported)
export { localPlayer };

// Tombstones for removed/relocated code (keeps history searchable)
// removed function updateFacingFromMouse() {}
// removed function triggerHit() {}  -- moved to player.js
// removed function spawnProjectile() {} -- moved to player.js
// removed large procedural gameLoop logic {} -- moved to game-loop.js

let renderer;
let animationFrame;

// Initialize wiring and start loop
async function init() {
    const canvas = document.getElementById('gameCanvas');
    renderer = new Renderer(canvas);
    Input.init(canvas);

    await loadAssets();
    await room.initialize();

    state.myId = room.clientId;
    document.getElementById('loading').style.display = 'none';

    // Ensure local player is present in the renderable players list immediately
    // so the renderer can center on you even before other network presence arrives.
    state.players[state.myId] = {
        ...localPlayer,
        id: state.myId,
        username: room.peers[state.myId]?.username || 'Me'
    };

    // Initialize player networking & local logic
    initPlayerLogic(room, state, renderer);

    // Subscribe to presence updates from the room
    room.subscribePresence((presence) => {
        // Sync other players
        for (const id in presence) {
            if (id === state.myId) continue;
            const p = presence[id];

            if (!state.players[id]) {
                state.players[id] = { ...p, id, username: room.peers[id]?.username || "Cat" };
            } else {
                state.players[id].targetX = p.x;
                state.players[id].targetY = p.y;
                state.players[id].facing = p.facing;
                state.players[id].aimAngle = p.aimAngle || 0;
                state.players[id].isMoving = p.isMoving;
            }
        }

        // Remove disconnected
        for (const id in state.players) {
            if (!presence[id]) delete state.players[id];
        }
    });

    room.onmessage = (e) => {
        if (e.data.type === 'shoot') {
            if (e.data.ownerId === state.myId) return;
            spawnProjectile(e.data.x, e.data.y, e.data.dx, e.data.dy, e.data.ownerId, state);
            playSound('shoot', 0.3);
        }
    };

    // Start the main loop (module)
    initGameLoop({
        room,
        state,
        renderer,
        updateLocalPlayer,
        updatePeers,
        updateNPCs,
        updateMonsters,
        updateProjectiles
    });
}

init();