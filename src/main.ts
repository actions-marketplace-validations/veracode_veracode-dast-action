import * as core from '@actions/core';
import { parseInputs } from './inputs';
import { handleStartScan } from './scan/scan-handler';
import { handleLoadResults } from './results/results-handler';

/**
 * Runs the action.
 */
export async function run(): Promise<void> {
  try {
    const inputs = parseInputs(core.getInput);
    console.log('Inputs:', inputs);
    
    if (inputs.action_type === 'start-scan') {
      await handleStartScan(inputs);
    } else if (inputs.action_type === 'load-results') {
      await handleLoadResults(inputs);
    } else {
      throw new Error(`Unknown action_type: ${inputs.action_type}`);
    }
  } catch (error) {
    core.setFailed(`Action failed: ${error}`);
    throw error;
  }
}
