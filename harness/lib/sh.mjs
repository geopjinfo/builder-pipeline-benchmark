import { spawn } from 'node:child_process';

/** Run a command, capture stdout and stderr, never throw on exit code. */
export function run(cmd, args, { cwd, env, timeoutMs, input } = {}) {
  return new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '', err = '', timedOut = false;
    const timer = timeoutMs ? setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, timeoutMs) : null;
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('error', (e) => { err += String(e); });
    child.on('close', (code, signal) => {
      if (timer) clearTimeout(timer);
      resolve({ code, signal, out, err, timedOut, ms: Date.now() - started });
    });
    if (input !== undefined) child.stdin.write(input);
    child.stdin.end();
  });
}

export async function sh(cmdline, opts) {
  return run('bash', ['-lc', cmdline], opts);
}
