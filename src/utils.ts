/**
 * Utility functions for command execution
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import { ExecutionResult } from './types.js';

const execAsync = promisify(exec);

/**
 * Execute a shell command safely
 */
export async function executeCommand(
  command: string,
  options?: { cwd?: string; timeout?: number; env?: Record<string, string> }
): Promise<ExecutionResult> {
  try {
    const { stdout, stderr } = await execAsync(command, {
      cwd: options?.cwd,
      timeout: options?.timeout || 300000, // 5 minutes default
      env: { ...process.env, ...options?.env },
    });

    return {
      success: true,
      output: stdout || stderr,
      exitCode: 0,
    };
  } catch (error: any) {
    return {
      success: false,
      error: error.message,
      output: error.stdout || error.stderr,
      exitCode: error.code || 1,
    };
  }
}

/**
 * Check if a command is available in the system (cross-platform)
 */
export async function isCommandAvailable(command: string): Promise<boolean> {
  try {
    const checkCmd = process.platform === 'win32' ? `where ${command}` : `which ${command}`;
    const result = await executeCommand(checkCmd);
    return result.success;
  } catch {
    return false;
  }
}

/**
 * Format error messages for user display
 */
export function formatError(error: any): string {
  if (typeof error === 'string') return error;
  if (error.response?.data?.message) return error.response.data.message;
  if (error.message) return error.message;
  return JSON.stringify(error);
}

/**
 * Sanitize command arguments to prevent injection
 */
export function sanitizeArg(arg: string): string {
  return arg.replace(/[;&|`$()]/g, '');
}
