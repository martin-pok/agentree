// Upozornění na telefon (Web Push, src/push.js). Počítač ukazuje, které telefony odběr mají, a dají
// se vyzkoušet a zrušit. Nový odběr telefon nezapne: prohlížeče push dovolí jen přes HTTPS a přístup
// z domácí sítě ho nemá.
import { request } from './api.js';

const naMacu = () => Boolean(window.agenteeqDesktop) || ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);

/** Odběry ze serveru; `naHostiteli` = okno na počítači s Agenteeq, odkud se dají spravovat. */
export const nactiPush = async () => ({ ...await request('GET', '/api/push'), naHostiteli: naMacu() });
export const zkusPush = () => request('POST', '/api/push/test', {});
export const zrusOdber = (id) => request('POST', '/api/push/unsubscribe', { id });
