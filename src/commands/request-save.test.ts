import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtemp, readFile, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { spawn } from 'child_process';
import { ApiClient } from '../api-client.js';
import { saveSecret, getServicePath } from '../file-save.js';
import { runRequestFlow } from './request.js';
import { runServeRequestFlow } from './serve-request.js';

vi.mock('../file-save.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../file-save.js')>();
  return { ...actual, saveSecret: vi.fn(actual.saveSecret), getServicePath: vi.fn(actual.getServicePath) };
});

const secret = 'fictional-credential-for-regression';
const flows = [runRequestFlow, runServeRequestFlow];
let dir: string;
let logs: ReturnType<typeof vi.spyOn>;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'confidant-receive-'));
  logs = vi.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(async () => {
  vi.restoreAllMocks();
  vi.mocked(saveSecret).mockReset();
  const actual = await vi.importActual<typeof import('../file-save.js')>('../file-save.js');
  vi.mocked(saveSecret).mockImplementation(actual.saveSecret);
  vi.mocked(getServicePath).mockReset().mockImplementation(actual.getServicePath);
  await rm(dir, { recursive: true, force: true });
});

for (const flow of flows) {
  describe(flow.name, () => {
    function setup(extra = {}) {
      const client = new ApiClient('http://localhost:3000');
      vi.spyOn(client, 'createSecretRequest').mockResolvedValue({
        id: 'test-id', hash: 'test-hash', url: '', expiresAt: '', status: 'pending',
      });
      const poll = vi.spyOn(client, 'pollSecretRequest').mockResolvedValue({
        id: 'test-id', status: 'completed', secret,
      });
      const options = { poll: 'test-id', expiresIn: '60', pollInterval: '1', save: join(dir, 'key'), ...extra };
      return { client, poll, options };
    }

    it.each(flow === runServeRequestFlow ? [{}, { json: true }] : [{}, { json: true }, { quiet: true }])('refuses unattended overwrite, without retry or success: %j', async (mode) => {
      const { client, poll, options } = setup(mode);
      await writeFile(options.save, 'old-fictional-key');
      await expect(flow(client, options)).rejects.toThrow('interactive terminal');
      expect(poll).not.toHaveBeenCalled();
      expect(client.createSecretRequest).not.toHaveBeenCalled();
      expect(await readFile(options.save, 'utf8')).toBe('old-fictional-key');
      expect(logs.mock.calls.flat().join('\n')).not.toMatch(/Secret received|fictional-credential|https?:\/\//);
    });

    it('refuses to create or display a request when its destination needs confirmation', async () => {
      const { client, poll, options } = setup({ poll: undefined });
      await writeFile(options.save, 'old-fictional-key');
      await expect(flow(client, options)).rejects.toThrow('interactive terminal');
      expect(client.createSecretRequest).not.toHaveBeenCalled();
      expect(poll).not.toHaveBeenCalled();
      expect(logs.mock.calls.flat().join('\n')).not.toMatch(/https?:\/\//);
    });

    it('preserves the command-specific service and env file format', async () => {
      const path = join(dir, 'api_key');
      vi.mocked(getServicePath).mockReturnValue(path);
      const { client, options } = setup({ save: undefined, service: 'test-service', env: 'TEST_REQUEST_KEY' });
      try {
        await flow(client, options);
        expect(await readFile(path, 'utf8')).toBe(flow === runRequestFlow ? `TEST_REQUEST_KEY=${secret}` : secret);
      } finally {
        delete process.env.TEST_REQUEST_KEY;
      }
    });

    if (flow === runServeRequestFlow) {
      it.each([{ quiet: true }, { quiet: true, json: true }])('preserves explicit quiet overwrite authorization: %j', async (mode) => {
        const { client, options } = setup(mode);
        await writeFile(options.save, 'old-fictional-key');
        await flow(client, options);
        expect(await readFile(options.save, 'utf8')).toBe(secret);
      });
    }

    it('rejects a service collision in JSON mode before consuming the secret', async () => {
      const path = join(dir, 'api_key');
      vi.mocked(getServicePath).mockReturnValue(path);
      await writeFile(path, 'old-fictional-key');
      const { client, poll, options } = setup({ save: undefined, service: 'test-service', json: true });
      await expect(flow(client, options)).rejects.toThrow('interactive terminal');
      expect(poll).not.toHaveBeenCalled();
      expect(await readFile(path, 'utf8')).toBe('old-fictional-key');
    });

    it('refuses a destination created between preflight and saving, without retry', async () => {
      const { client, poll, options } = setup();
      poll.mockImplementationOnce(async () => {
        await writeFile(options.save, 'concurrent-fictional-key');
        return { id: 'test-id', status: 'completed', secret };
      });
      await expect(flow(client, options)).rejects.toThrow('The secret was consumed');
      expect(poll).toHaveBeenCalledTimes(1);
      expect(await readFile(options.save, 'utf8')).toBe('concurrent-fictional-key');
      expect(logs.mock.calls.flat().join('\n')).not.toContain('Secret received');
    });

    it('stops when resuming a request that was already consumed', async () => {
      const { client, poll, options } = setup();
      poll.mockRejectedValueOnce(new Error('Secret has already been retrieved'));
      await expect(flow(client, options)).rejects.toThrow('Secret already retrieved');
      expect(poll).toHaveBeenCalledTimes(1);
      expect(saveSecret).not.toHaveBeenCalled();
    });

    it('does not retry or report success on a disk error', async () => {
      const { client, poll, options } = setup();
      vi.mocked(saveSecret).mockRejectedValueOnce(new Error('disk unavailable'));
      await expect(flow(client, options)).rejects.toThrow('disk unavailable');
      expect(poll).toHaveBeenCalledTimes(1);
      expect(logs.mock.calls.flat().join('\n')).not.toContain('Secret received');
    });

    it('announces receipt only after the save completes', async () => {
      const { client, options } = setup();
      const actual = await vi.importActual<typeof import('../file-save.js')>('../file-save.js');
      let finish!: () => void;
      const gate = new Promise<void>(resolve => { finish = resolve; });
      vi.mocked(saveSecret).mockImplementationOnce(async (value, opts) => {
        expect(logs.mock.calls.flat().join('\n')).not.toContain('Secret received');
        await gate;
        return actual.saveSecret(value, opts);
      });
      const running = flow(client, options);
      await vi.waitFor(() => expect(saveSecret).toHaveBeenCalled());
      finish();
      await running;
      expect(await readFile(options.save, 'utf8')).toBe(secret);
      const output = logs.mock.calls.flat().join('\n');
      expect(output).toContain('Secret received');
      if (flow === runRequestFlow) expect(output).not.toContain(secret);
    });

    it('keeps existing JSON save fields and secret output', async () => {
      const { client, options } = setup({ json: true });
      await flow(client, options);
      const output = JSON.parse(String(logs.mock.calls.at(-1)?.[0]));
      expect(output[flow === runRequestFlow ? 'savedTo' : 'savedPath']).toBe(options.save);
      expect(output.secret).toBe(flow === runRequestFlow ? 'fict************sion' : secret);
      expect(await readFile(options.save, 'utf8')).toBe(secret);
    });

    it('reports an interrupted save without suggesting another withdrawal', async () => {
      const { client, poll, options } = setup({ json: true });
      const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.mocked(saveSecret).mockImplementationOnce(async () => {
        process.emit('SIGTERM');
        throw new Error('save interrupted');
      });
      await expect(flow(client, options)).rejects.toThrow('save interrupted');
      expect(poll).toHaveBeenCalledTimes(1);
      const output = errors.mock.calls.flat().join('\n');
      expect(output).toContain('saving was not confirmed');
      expect(output).toContain('do not poll this request again');
      expect(output).not.toContain(secret);
    });
  });
}

it.each([
  ['runRequestFlow', 'SIGTERM', 143],
  ['runServeRequestFlow', 'SIGTERM', 143],
  ['runRequestFlow', 'SIGINT', 130],
  ['runServeRequestFlow', 'SIGINT', 130],
] as const)('exits nonzero during %s on %s', async (name, signal, expected) => {
  const source = `
    import { ${name} } from './src/commands/${name === 'runRequestFlow' ? 'request' : 'serve-request'}.ts';
    const client = {
      apiUrl: 'http://localhost:3000',
      createSecretRequest: async () => ({id:'test',hash:'test',status:'pending'}),
      pollSecretRequest: async () => { process.send('ready'); return new Promise(() => {}); }
    };
    setInterval(() => {}, 1000);
    await ${name}(client, {poll:'test',expiresIn:'60',pollInterval:'1',json:true}, {exitOnInterrupt:true});
  `;
  const child = spawn(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', source], {
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });
  let errors = '';
  child.stderr!.on('data', chunk => { errors += chunk; });
  child.on('message', () => child.kill(signal));
  const timeout = setTimeout(() => child.kill('SIGKILL'), 5000);
  try {
    const code = await new Promise(resolve => child.on('exit', resolve));
    expect(code).toBe(expected);
    if (name === 'runServeRequestFlow') expect(errors).not.toContain('--poll');
    expect(errors).toContain('Polling interrupted');
  } finally {
    clearTimeout(timeout);
    child.kill('SIGKILL');
  }
});

it('serve-request CLI rejects an unattended existing file and stops its local server', async () => {
  const { createServer } = await import('net');
  const reservation = createServer();
  await new Promise<void>(resolve => reservation.listen(0, '127.0.0.1', resolve));
  const port = (reservation.address() as import('net').AddressInfo).port;
  await new Promise<void>(resolve => reservation.close(() => resolve()));
  const path = join(dir, 'existing-key');
  await writeFile(path, 'old-fictional-key');
  const child = spawn(process.execPath, ['--import', 'tsx', 'src/cli.ts',
    'serve-request', '--host', '127.0.0.1', '--port', String(port), '--save', path], {
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  let output = '';
  let errors = '';
  child.stdout.on('data', chunk => { output += chunk; });
  child.stderr.on('data', chunk => { errors += chunk; });
  const timeout = setTimeout(() => child.kill('SIGKILL'), 5000);
  try {
    const code = await new Promise(resolve => child.on('exit', resolve));
    expect(code).toBe(1);
    expect(errors).toContain('interactive terminal');
    expect(output).not.toContain('Secret received');
    expect(output).not.toMatch(/https?:\/\//);
    expect(await readFile(path, 'utf8')).toBe('old-fictional-key');
    await expect(fetch(`http://127.0.0.1:${port}/health`)).rejects.toThrow();
  } finally {
    clearTimeout(timeout);
    child.kill('SIGKILL');
  }
});

it.each(['request', 'serve-request'])('interruption during %s overwrite confirmation preserves the destination', async (command) => {
  const path = join(dir, 'existing-key');
  await writeFile(path, 'old-fictional-key');
  const source = `
    Object.defineProperty(process.stdin, 'isTTY', { value: true });
    Object.defineProperty(process.stdout, 'isTTY', { value: true });
    process.argv = [process.execPath, 'cli', ${JSON.stringify(command)}, '--save', ${JSON.stringify(path)}];
    await import('./src/cli.ts');
  `;
  const child = spawn(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', source], {
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  let output = '';
  let prompted = false;
  child.stdout.on('data', chunk => {
    output += chunk;
    if (output.includes('Overwrite?') && !prompted) {
      prompted = true;
      child.kill('SIGTERM');
    }
  });
  const timeout = setTimeout(() => child.kill('SIGKILL'), 5000);
  try {
    const result = await new Promise<{ code: number | null; signal: string | null }>(resolve => {
      child.on('exit', (code, signal) => resolve({ code, signal }));
    });
    expect(prompted).toBe(true);
    expect(result.code).not.toBe(0);
    expect(result.signal).toBe('SIGTERM');
    expect(output).not.toMatch(/Secret received|https?:\/\//);
    expect(await readFile(path, 'utf8')).toBe('old-fictional-key');
  } finally {
    clearTimeout(timeout);
    child.kill('SIGKILL');
  }
});
