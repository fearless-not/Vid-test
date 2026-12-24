/** Touch, mouse and keyboard mapped to game intents. */
export function createInput({ surface, isPlaying, onBoost, onPause, onConfirm, onNavigate, onAnyInput }) {
    surface.addEventListener('pointerdown', (e) => {
        onAnyInput();
        if (e.button > 0) return;
        e.preventDefault();
        if (isPlaying()) onBoost();
    });
    surface.addEventListener('contextmenu', (e) => e.preventDefault());
    // Touch browsers only unlock audio on release, so listen for both.
    for (const type of ['pointerdown', 'pointerup', 'click']) window.addEventListener(type, onAnyInput);

    window.addEventListener('keydown', (e) => {
        onAnyInput();
        if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) onPause(); e.preventDefault(); return; }
        if (isPlaying()) {
            if (['Space', 'ArrowUp', 'Enter', 'NumpadEnter'].includes(e.code)) {
                e.preventDefault();
                if (!e.repeat) onBoost();
            }
            return;
        }
        if (e.code === 'Enter' || e.code === 'NumpadEnter') {
            // A focused button already clicks itself on Enter.
            if (!(document.activeElement instanceof HTMLButtonElement)) { e.preventDefault(); onConfirm(); }
        } else if (e.code.startsWith('Arrow') && !(document.activeElement instanceof HTMLInputElement)) {
            e.preventDefault();
            onNavigate(e.code === 'ArrowUp' || e.code === 'ArrowLeft' ? -1 : 1);
        }
    });
}
