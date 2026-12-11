import {execFile} from 'node:child_process';
import {access, readFile, stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs, parseEnv, promisify} from 'node:util';
import {discover} from './discovery.mjs';
import {redact, remoteOrigin, runBridge} from './agent.mjs';

const exec = promisify(execFile);
const keyFrom = env => env.HERDR_BRIDGE_KEY || env.BRIDGE_KEY;

async function loadBridgeKey() {
  const envKey = keyFrom(process.env);
  if (envKey) return envKey;

  let contents;
  try {
    contents = await readFile(new URL('../.env', import.meta.url), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw new Error('Could not read the bridge root .env file');
  }
  return keyFrom(parseEnv(contents.replace(/^\uFEFF/, '')));
}

export async function start(args = process.argv.slice(2)) {
  if (Number(process.versions.node.split('.')[0]) < 22) {
    throw new Error('Node.js 22 or newer is required');
  }

  const {values} = parseArgs({
    args,
    options: {
      url: {type: 'string'},
      workspace: {type: 'string'},
      hc: {type: 'string'},
      check: {type: 'boolean'},
    },
  });
  const workspaceArg = values.workspace ?? process.env.WORKSPACE_DIR;
  if (!workspaceArg) throw new Error('Set WORKSPACE_DIR or pass --workspace');
  const workspace = path.resolve(workspaceArg);
  if (!(await stat(workspace)).isDirectory() || !path.basename(workspace)) {
    throw new Error('Workspace must be a project directory');
  }
  const hc = values.hc ? path.resolve(values.hc) : 'hc';
  if (values.hc) await access(hc);

  if (values.check) {
    const hcCall = async args => (await exec(hc, args, {
      cwd: workspace, windowsHide: true, timeout: 20000, maxBuffer: 3 * 1024 * 1024,
    })).stdout;
    const sessions = await discover({hcCall, workspace, visible: new Set()});
    console.log(JSON.stringify({
      workspace,
      sessions: sessions.map(({id, name, agent}) => ({id, name, agent})),
      ready: true,
    }));
    return;
  }

  const url = values.url ?? process.env.MONITOR_URL;
  if (!url) throw new Error('Set MONITOR_URL or pass --url');
  const bridgeKey = await loadBridgeKey();
  if (!bridgeKey) throw new Error('Set HERDR_BRIDGE_KEY or BRIDGE_KEY in the environment or bridge root .env');
  await runBridge({url: remoteOrigin(url).origin, bridgeKey, workspace, hc});
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  start().catch(error => {
    console.error(redact(error.message));
    process.exitCode = 1;
  });
}
