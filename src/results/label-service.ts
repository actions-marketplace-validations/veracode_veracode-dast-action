import { Octokit } from '@octokit/rest';
import { IssueOptions } from './issue-service';

/**
 * Severity labels matching veracode-flaws-to-issues format
 */
const flawLabels = [
  {
    name: 'VeracodeFlaw: Very High',
    color: 'd92b85',
    description: 'A Veracode Flaw, Very High severity',
    severity: 5,
  },
  {
    name: 'VeracodeFlaw: High',
    color: 'e61f25',
    description: 'A Veracode Flaw, High severity',
    severity: 4,
  },
  {
    name: 'VeracodeFlaw: Medium',
    color: 'fd7333',
    description: 'A Veracode Flaw, Medium severity',
    severity: 3,
  },
  {
    name: 'VeracodeFlaw: Low',
    color: 'ffcc33',
    description: 'A Veracode Flaw, Low severity',
    severity: 2,
  },
  {
    name: 'VeracodeFlaw: Very Low',
    color: 'c9da2c',
    description: 'A Veracode Flaw, Very Low severity',
    severity: 1,
  },
  {
    name: 'VeracodeFlaw: Informational',
    color: '8dbd3e',
    description: 'A Veracode Flaw, Informational severity',
    severity: 0,
  },
];

const otherLabels = [
  {
    id: 'dast',
    name: 'veracode-dast',
    color: '76a6b6',
    description: 'A Veracode DAST finding',
  },
];

/**
 * Create labels in the repository
 */
export async function createLabels(octokit: Octokit, options: IssueOptions): Promise<void> {
  console.log('Creating Veracode labels');

  const allLabels = [...flawLabels, ...otherLabels];

  for (const label of allLabels) {
    try {
      await octokit.rest.issues.createLabel({
        owner: options.owner,
        repo: options.repo,
        name: label.name,
        color: label.color,
        description: label.description,
      });
      console.log(`Label "${label.name}" successfully created`);
    } catch (error: any) {
      // 422 (Unprocessable Entity) = label already exists
      if (error.status === 422) {
        console.warn(`Label "${label.name}" probably already exists (ignored)`);
      } else {
        console.error(`Error creating label "${label.name}": ${error.message}`);
        // Don't throw - continue creating other labels
      }
    }
  }
}

/**
 * Create CWE label if it doesn't exist
 */
export async function ensureCWELabel(
  octokit: Octokit,
  cweId: number,
  options: IssueOptions
): Promise<void> {
  const labelName = `CWE-${cweId}`;
  
  try {
    await octokit.rest.issues.createLabel({
      owner: options.owner,
      repo: options.repo,
      name: labelName,
      color: '0366d6', // Blue color for CWE labels
      description: `CWE-${cweId} vulnerability`,
    });
    console.log(`CWE label "${labelName}" created`);
  } catch (error: any) {
    // 422 = label already exists, which is fine
    if (error.status !== 422) {
      console.warn(`Could not create CWE label "${labelName}": ${error.message}`);
    }
  }
}
