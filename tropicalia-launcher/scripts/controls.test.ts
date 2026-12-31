import { expect, test } from 'bun:test';
import { CONTROL_IDS, defaultControls, normalizeControls, fitControl, horizonTouch, pojavLayout, keyHint, keyHintHeight } from '../src/lib/controls';
import { validLayout } from '../src/lib/layout-schema';

test('restoring defaults returns an independent valid layout with transparent buttons', () => {
    const custom = defaultControls();
    custom.items.jump.opacity = 1;
    custom.style.fillOpacity = 1;
    custom.items.attack.visible = false;
    const restored = defaultControls();
    expect(validLayout(restored)).toBe(true);
    expect(CONTROL_IDS.every(id => restored.items[id].opacity <= 0.3)).toBe(true);
    expect(restored.style.fillOpacity).toBe(0.3);
    expect(restored.items.attack.visible).toBe(true);
    expect(normalizeControls(custom).items.jump.opacity).toBe(1);
    expect(normalizeControls({version: 1, items: {} as any}).items.jump).toEqual(restored.items.jump);
});

test('large buttons stay fully inside the screen at each edge', () => {
    const button = defaultControls().items.jump;
    Object.assign(button, {x: 0, y: 1, size: 0.4});
    fitControl(button, 1, 2);
    expect(button.x).toBe(0.1);
    expect(button.y).toBe(0.8);
});

test('key hints are on by default, also for layouts saved before they existed', () => {
    const old = defaultControls() as any;
    delete old.keyHints;
    expect(validLayout(old)).toBe(true);
    expect(normalizeControls(old).keyHints).toBe(true);
    expect(normalizeControls({...defaultControls(), keyHints: false}).keyHints).toBe(false);
});

test('each key hint names the key the Java engine sends', () => {
    const ANDROID_KEYS: Record<number, string> = {113: 'Ctrl', 59: 'Shift', 33: 'E', 48: 'T', 111: 'Esc', 133: 'F3', 135: 'F5', 34: 'F'};
    const sent = Object.fromEntries(pojavLayout(normalizeControls({version: 1, items: Object.fromEntries(CONTROL_IDS.map(id => [id, {visible: true}])) as any}), 400)
        .mControlDataList.map(b => [b.bitmapTag.replace('.png', ''), b.keycodes[0]]));
    for (const [id, code] of Object.entries(sent)) {
        const hint = keyHint(id as any) as any;
        if (ANDROID_KEYS[code]) expect(hint.text).toBe(ANDROID_KEYS[code]);
        else if (code === -3) expect(hint.mouse).toBe('left');
        else if (code === -4) expect(hint.mouse).toBe('right');
        else if (code === 62) expect(hint.text.length).toBeGreaterThan(3);
        else expect(hint).toBeNull();
    }
    expect(Object.keys(sent)).toHaveLength(14);
});

test('the badge stays small on big buttons and never takes over a tiny one', () => {
    expect(keyHintHeight(64) * 64).toBeCloseTo(11);
    expect(keyHintHeight(20)).toBeLessThanOrEqual(0.34);
});

test('a visible button can never be fully transparent, whatever was imported', () => {
    const faint = defaultControls();
    faint.items.jump.opacity = 0;
    expect(normalizeControls(faint).items.jump.opacity).toBeGreaterThanOrEqual(0.1);
});

test('hidden and visible buttons reach both engines as chosen', () => {
    const cfg = defaultControls();
    cfg.items.chat.visible = false;
    const horizon = horizonTouch(cfg);
    expect(horizon.button_visibility[6]).toBe(2);
    expect(horizon.button_visibility[13]).toBe(1); // shield: shown together with "use"
    expect(pojavLayout(cfg, 400).mControlDataList.some(b => b.bitmapTag === 'chat.png')).toBe(false);
});

test('per-button shape and colours are kept, and bad ones refused', () => {
    const cfg = defaultControls();
    Object.assign(cfg.items.jump, {shape: 'circle', border: '#ff0000', fill: '#00ff00', iconColor: '#0000ff'});
    expect(validLayout(cfg)).toBe(true);
    expect(normalizeControls(JSON.parse(JSON.stringify(cfg))).items.jump).toEqual(cfg.items.jump);
    expect(validLayout({...cfg, items: {...cfg.items, jump: {...cfg.items.jump, border: 'url(x)'}}})).toBe(false);
    expect(validLayout({...cfg, items: {...cfg.items, jump: {...cfg.items.jump, shape: 'star'}}})).toBe(false);
});
