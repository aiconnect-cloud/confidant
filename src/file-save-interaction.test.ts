import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventEmitter } from 'events';
import { mkdtemp, readFile, rm, writeFile } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';
import readline from 'readline';
import { promptOverwrite, saveSecret } from './file-save.js';

afterEach(() => vi.restoreAllMocks());

function terminal() {
  vi.spyOn(process, 'stdin', 'get').mockReturnValue({ isTTY: true } as any);
  vi.spyOn(process, 'stdout', 'get').mockReturnValue({ isTTY: true } as any);
}

// Model readline's close event, including EOF without an answer.
function mockPrompt(answer?: string) {
  const rl = new EventEmitter() as EventEmitter & { question: Function; close: Function };
  rl.close = () => rl.emit('close');
  rl.question = (_: string, callback: (answer: string) => void) => {
    queueMicrotask(() => answer === undefined ? rl.close() : callback(answer));
  };
  vi.spyOn(readline, 'createInterface').mockReturnValue(rl as any);
}

describe('overwrite confirmation', () => {
  it.each([['yes', true], ['y', true], ['n', false], ['', false], [undefined, false]])(
    'handles answer/EOF %s without hanging', async (answer, expected) => {
      terminal();
      mockPrompt(answer);
      await expect(promptOverwrite('/fictitious/key')).resolves.toBe(expected);
    },
  );

  it('refuses non-TTY input without opening readline', async () => {
    vi.spyOn(process, 'stdin', 'get').mockReturnValue({ isTTY: false } as any);
    const create = vi.spyOn(readline, 'createInterface');
    await expect(promptOverwrite('/fictitious/key')).rejects.toThrow('interactive terminal');
    expect(create).not.toHaveBeenCalled();
  });

  it('preserves the file on cancellation and saves on confirmation', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'confidant-prompt-'));
    try {
      const path = join(dir, 'key');
      await writeFile(path, 'old-fictional-key');
      terminal();
      mockPrompt('n');
      await expect(saveSecret('new-fictional-key', { path })).rejects.toThrow('cancelled');
      expect(await readFile(path, 'utf8')).toBe('old-fictional-key');
      mockPrompt('yes');
      await saveSecret('new-fictional-key', { path });
      expect(await readFile(path, 'utf8')).toBe('new-fictional-key');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
