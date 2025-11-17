/**
 * Utility functions for command execution and operations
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
 * Check if a command is available in the system
 */
export async function isCommandAvailable(command: string): Promise<boolean> {
  try {
    const result = await executeCommand(`which ${command}`);
    return result.success;
  } catch {
    return false;
  }
}

/**
 * Format error messages for user display
 */
export function formatError(error: any): string {
  if (typeof error === 'string') {
    return error;
  }
  if (error.message) {
    return error.message;
  }
  return JSON.stringify(error);
}

/**
 * Parse YAML safely
 */
export function parseYAML(content: string): any {
  try {
    const yaml = require('yaml');
    return yaml.parse(content);
  } catch (error) {
    throw new Error(`Failed to parse YAML: ${formatError(error)}`);
  }
}

/**
 * Sanitize command arguments to prevent injection
 */
export function sanitizeArg(arg: string): string {
  // Remove potentially dangerous characters
  return arg.replace(/[;&|`$()]/g, '');
}

/**
 * Generate timestamp for logging
 */
export function timestamp(): string {
  return new Date().toISOString();
}
