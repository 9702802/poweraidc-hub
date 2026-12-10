import { execSync } from 'node:child_process';
import { loadDailyItems } from './daily';

export interface VersionPayload {
  version: string;
  builtAt: string;
  itemCount: number;
  latestFingerprint: string;
}

function resolveGitSha(): string {
  const fromEnv = process.env.GITHUB_SHA?.trim();
  if (fromEnv) return fromEnv;
  try {
    return execSync('git rev-parse HEAD', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return 'local';
  }
}

function resolveRunId(): string {
  const fromEnv = process.env.GITHUB_RUN_ID?.trim();
  return fromEnv || 'local';
}

let cachedBuiltAt: string | undefined;

export function getVersionPayload(): VersionPayload {
  const items = loadDailyItems();
  const explicitVersion = process.env.BUILD_VERSION?.trim();
  const version = explicitVersion || `${resolveGitSha()}-${resolveRunId()}`;
  cachedBuiltAt ??= new Date().toISOString();

  return {
    version,
    builtAt: cachedBuiltAt,
    itemCount: items.length,
    latestFingerprint: items[0]?.data.fingerprint ?? '',
  };
}
