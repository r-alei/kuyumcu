import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Magaza } from './magaza';
import { ornekVeriDoldur } from './ornekVeri';

const kok = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const m = new Magaza(resolve(kok, process.env.KUYUMCU_VERI ?? 'veri', 'kuyumcu.db'));
try { console.log(JSON.stringify(ornekVeriDoldur(m), null, 2)); }
finally { m.kapat(); }
