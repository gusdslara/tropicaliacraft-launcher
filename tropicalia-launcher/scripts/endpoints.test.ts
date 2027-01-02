import { expect, test } from 'bun:test';
import { Glob } from 'bun';
import { resolve } from 'node:path';

// O domínio tropicaliacraft.online venceu: quem o registrar responderia pelo login e pela atualização.
const root = resolve(import.meta.dir, '..');

test('o app não usa o domínio vencido', async () => {
    const achados: string[] = [];
    for (const padrao of ['src/**/*.{ts,svelte,json}', 'src-tauri/src/**/*.rs', 'src-tauri/capabilities/*.json', 'src-tauri/tauri.conf.json']) {
        for await (const arquivo of new Glob(padrao).scan(root)) {
            if ((await Bun.file(resolve(root, arquivo)).text()).includes('tropicaliacraft.online')) achados.push(arquivo);
        }
    }
    expect(achados).toEqual([]);
});

test('a atualização do desktop só vem do Apps Hub, com chave pública', async () => {
    const { plugins } = await Bun.file(resolve(root, 'src-tauri/tauri.conf.json')).json();
    expect(plugins.updater.endpoints).toEqual(['https://apps.gustavolara.pro/v1/tropicalia-launcher/tauri.json']);
    expect(plugins.updater.pubkey.length).toBeGreaterThan(50);
});
