import * as pc from '../vendor/playcanvas.min.mjs';
import { createGame } from './game.js';

const canvas = document.getElementById('game-canvas');
const loading = document.getElementById('loading');

try {
    const app = new pc.Application(canvas, { graphicsDeviceOptions: { antialias: true, alpha: false, powerPreference: 'high-performance' } });
    app.setCanvasFillMode(pc.FILLMODE_NONE, window.innerWidth, window.innerHeight);
    app.setCanvasResolution(pc.RESOLUTION_AUTO);
    window.__game = createGame(app, canvas);
    app.start();
    loading.hidden = true;
} catch (error) {
    console.error(error);
    loading.textContent = 'Sorry, NARLYA Aloft needs a browser with WebGL to fly.';
}
