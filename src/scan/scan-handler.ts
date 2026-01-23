import * as core from '@actions/core';
import { Octokit } from '@octokit/rest';
import * as dastService from './dast-service';
import { Inputs } from '../inputs';

/**
 * Handles the start-scan action type
 */
export async function handleStartScan(inputs: Inputs): Promise<void> {
  const token = core.getInput('token');
  const owner = core.getInput('owner');
  const repo = core.getInput('repo');
  const vid = core.getInput('vid');
  const vkey = core.getInput('vkey');

  try {
    const dast_input_file_name = inputs.dast_config_file_name!;
    const octokit = new Octokit({ auth: `token ${token}` });
    // read the file from the source code repo
    const response = await octokit.rest.repos.getContent({
      owner,
      repo,
      path: dast_input_file_name
    });
    if (response.status === 200 && response.data && 'content' in response.data) {
      // Decode Base64 content
      const content = Buffer.from(response.data.content, 'base64').toString('utf-8');
      const jsonContent = JSON.parse(content);
      await dastService.createDastProfileAndKickOffScan(vid, vkey, jsonContent);
    }
  } catch (error) {
    core.setFailed('File not found');
    throw error;
  }
}
