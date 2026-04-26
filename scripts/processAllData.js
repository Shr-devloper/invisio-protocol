const { spawnSync } = require('child_process');
const path = require('path');

const script = path.join(__dirname, '..', 'server', 'scripts', 'processAllData.js');
const r = spawnSync(process.execPath, [script], { stdio: 'inherit', cwd: path.join(__dirname, '..') });
process.exit(r.status === null ? 1 : r.status);
