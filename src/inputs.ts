import { InputOptions } from '@actions/core';

type GetInput = (name: string, options?: InputOptions | undefined) => string;

export type ActionType = 'start-scan' | 'load-results';

export type Inputs = {
  action_type: ActionType;
  vid: string;
  vkey: string;
  dast_config_file_name?: string;
  profile_name?: string;
  token: string;
  owner: string;
  repo: string;
};

export const parseInputs = (getInput: GetInput): Inputs => {
  const action_type = getInput('action_type') as ActionType;
  
  if (action_type !== 'start-scan' && action_type !== 'load-results') {
    throw new Error(`Invalid action_type: ${action_type}. Must be 'start-scan' or 'load-results'`);
  }
  
  const vid = getInput('vid');
  const vkey = getInput('vkey');
  const token = getInput('token');
  const owner = getInput('owner');
  const repo = getInput('repo');
  
  let dast_config_file_name: string | undefined;
  let profile_name: string | undefined;
  
  if (action_type === 'start-scan') {
    dast_config_file_name = getInput('dast_config_file_name', { required: true });
  } else if (action_type === 'load-results') {
    profile_name = getInput('profile_name', { required: true });
  }
  
  return {
    action_type,
    vid,
    vkey,
    dast_config_file_name,
    profile_name,
    token,
    owner,
    repo,
  } as Inputs;
};
