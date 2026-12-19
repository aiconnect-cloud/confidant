import chalk from 'chalk';
import { ApiClient } from './api-client.js';
import { saveSecret, SaveOptions, SaveResult } from './file-save.js';
import { t } from './i18n.js';

interface ReceiveRuntime {
  exitOnInterrupt?: boolean;
  onInterrupt?: () => void | Promise<void>;
  canResume: boolean;
}

export async function receiveRequestedSecret(
  client: ApiClient,
  requestId: string,
  pollInterval: number,
  options: any,
  runtime: ReceiveRuntime,
  saveOptions?: SaveOptions,
): Promise<{ secret: string; saveResult?: SaveResult }> {
  let received = false;
  let saved = false;
  let interrupted = false;
  const handleShutdown = async (signal: string) => {
    interrupted = true;
    const message = received
      ? saved
        ? 'Interrupted after the secret was saved.'
        : 'Interrupted: secret received, but saving was not confirmed. Check the destination before sending a new secret; do not poll this request again.'
      : runtime.canResume
        ? `Polling interrupted before receipt was confirmed. Resume with --poll ${requestId} and the same server and save options.`
        : 'Polling interrupted. The local server is stopping; create a new request to try again.';
    if (options.json) {
      console.error(JSON.stringify({ error: message }));
    } else {
      console.error(chalk.yellow(message));
    }
    await runtime.onInterrupt?.();
    if (runtime.exitOnInterrupt) process.exit(signal === 'SIGTERM' ? 143 : 130);
  };
  const onSigint = () => { void handleShutdown('SIGINT'); };
  const onSigterm = () => { void handleShutdown('SIGTERM'); };
  process.on('SIGINT', onSigint);
  process.on('SIGTERM', onSigterm);

  try {
    let backoff = pollInterval * 1000;
    let pollCount = 0;
    while (true) {
      if (interrupted) throw new Error('Polling interrupted');
      if (options.verbose && !options.json) {
        console.log(chalk.gray(`Polling... (attempt ${++pollCount})`));
      }
      let result;
      try {
        result = await client.pollSecretRequest(requestId);
      } catch (error) {
        if (interrupted) throw error;
        if (!(error instanceof Error)) throw error;
        const message = error.message.toLowerCase();
        if (message.includes('expired')) throw error;
        if (message.includes('already been retrieved')) {
          throw new Error('Secret already retrieved. Check the destination before requesting a new secret.');
        }
        if (message.includes('not found')) throw new Error('Request not found or already retrieved');
        if (options.verbose && !options.json) {
          console.log(chalk.yellow(`Error: ${error.message}`));
          console.log(chalk.gray(`Retrying in ${backoff / 1000} seconds...`));
        }
        backoff = Math.min(backoff * 2, 60000);
      }
      if (interrupted) throw new Error('Polling interrupted');
      if (result?.status === 'completed' || result?.status === 'retrieved') {
        received = true;
        const secret = result.secret || '';
        let saveResult;
        if (saveOptions) {
          try {
            saveResult = await saveSecret(secret, saveOptions);
            saved = true;
          } catch (error) {
            throw new Error(`${t('failedToSaveSecret').replace('%s', error instanceof Error ? error.message : String(error))} The secret was consumed. Check the destination before sending a new secret; do not poll this request again.`);
          }
        }
        if (interrupted) throw new Error('Polling interrupted');
        return { secret, saveResult };
      }
      if (result?.status === 'expired') throw new Error('Request has expired');
      if (result?.status === 'pending' && options.verbose && !options.json) {
        console.log(chalk.gray('Still waiting...'));
      }
      await new Promise(resolve => setTimeout(resolve, backoff));
    }
  } finally {
    process.removeListener('SIGINT', onSigint);
    process.removeListener('SIGTERM', onSigterm);
  }
}
