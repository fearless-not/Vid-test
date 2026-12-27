import * as pc from '../vendor/playcanvas.min.mjs';
import { createGame } from './game.js';

const canvas = document.getElementById('game-canvas');
const loading = document.getElementById('loading');

try {
    const app = new pc.Application(canvas, { graphicsDeviceOptions: { antialias: true, alpha: false } });
    app.setCanvasFillMode(pc.FILLMODE_NONE, window.innerWidth, window.innerHeight);
    app.setCanvasResolution(pc.RESOLUTION_AUTO);
    window.__game = createGame(app, canvas);
    app.start();
    loading.hidden = true;
} catch (error) {
    console.error('NARLY boot failed:', error);
    const reason = String(error && error.message ? error.message : error || 'Unknown error');
    loading.innerHTML = '<span class="loading-box"><b>NARLY could not start</b><br><small>' + reason + '</small><br><span class="loading-hint">That usually means the browser is missing WebGL — try a recent Chrome or Safari with hardware acceleration on.</span></span>';
}
