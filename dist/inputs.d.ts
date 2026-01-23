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
export declare const parseInputs: (getInput: GetInput) => Inputs;
export {};
