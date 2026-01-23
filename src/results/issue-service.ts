import { Octokit } from '@octokit/rest';
import { DASTFinding } from './findings-service';

export interface IssueOptions {
  token: string;
  owner: string;
  repo: string;
}

/**
 * Create Veracode Flaw ID from finding
 */
export function createVeracodeFindingID(finding: DASTFinding): string {
  return `[VID:${finding.issue_id}]`;
}

/**
 * Extract Veracode Finding ID from issue title
 */
export function getVeracodeFindingID(title: string): string | null {
  const start = title.indexOf('[VID');
  if (start === -1) {
    return null;
  }
  const end = title.indexOf(']', start);
  if (end === -1) {
    return null;
  }
  return title.substring(start, end + 1);
}

/**
 * Parse Veracode Finding ID
 */
export function parseVeracodeFindingID(vid: string): { prefix: string; findingNum: string } {
  const parts = vid.split(':');
  return {
    prefix: parts[0],
    findingNum: parts[1].substring(0, parts[1].length - 1),
  };
}

/**
 * Get severity label name
 */
function getSeverityLabel(severity: number): string {
  if (severity >= 5) return 'severity-critical';
  if (severity >= 4) return 'severity-high';
  if (severity >= 3) return 'severity-medium';
  if (severity >= 2) return 'severity-low';
  return 'severity-informational';
}

/**
 * Create or update GitHub issue for a finding
 */
export async function createOrUpdateIssue(
  octokit: Octokit,
  finding: DASTFinding,
  options: IssueOptions
): Promise<number> {
  const vid = createVeracodeFindingID(finding);
  const title = `${finding.finding_details.cwe.name} ('${finding.finding_details.finding_category.name}') ${vid}`;
  
  // Build issue body
  let bodyText = `**URL:** ${finding.finding_details.url}\n\n`;
  bodyText += `**Path:** ${finding.finding_details.path}\n\n`;
  bodyText += `**Hostname:** ${finding.finding_details.hostname}\n\n`;
  bodyText += `**Port:** ${finding.finding_details.port}\n\n`;
  bodyText += `**Vulnerable Parameter:** ${finding.finding_details.vulnerable_parameter}\n\n`;
  bodyText += `**CWE:** ${finding.finding_details.cwe.id} (${finding.finding_details.cwe.name})\n\n`;
  bodyText += `**Category:** ${finding.finding_details.finding_category.name}\n\n`;
  bodyText += `**Plugin:** ${finding.finding_details.plugin}\n\n`;
  bodyText += `**Severity:** ${finding.finding_details.severity}\n\n`;
  bodyText += `**Attack Vector:** ${finding.finding_details.attack_vector}\n\n`;
  bodyText += `**Status:** ${finding.finding_status.status}\n\n`;
  bodyText += `**Resolution:** ${finding.finding_status.resolution}\n\n`;
  bodyText += `**Resolution Status:** ${finding.finding_status.resolution_status}\n\n`;
  bodyText += `**First Found:** ${finding.finding_status.first_found_date}\n\n`;
  bodyText += `**Last Seen:** ${finding.finding_status.last_seen_date}\n\n`;
  bodyText += `\n${finding.description}`;
  bodyText += `\n\nDon't know how to fix this? Don't know why this was reported?<br><a href="http://www.veracode.com">Get Assistance from Veracode</a>`;
  
  const labels = [
    getSeverityLabel(finding.finding_details.severity),
    'veracode-dast',
  ];
  
  const response = await octokit.rest.issues.create({
    owner: options.owner,
    repo: options.repo,
    title,
    body: bodyText,
    labels,
  });
  
  return response.data.number;
}

/**
 * Update existing issue (reopen if closed)
 */
export async function updateIssue(
  octokit: Octokit,
  issueNumber: number,
  finding: DASTFinding,
  options: IssueOptions
): Promise<void> {
  // Check if issue is closed and needs to be reopened
  const issue = await octokit.rest.issues.get({
    owner: options.owner,
    repo: options.repo,
    issue_number: issueNumber,
  });
  
  if (issue.data.state === 'closed' && finding.finding_status.status === 'OPEN') {
    await octokit.rest.issues.update({
      owner: options.owner,
      repo: options.repo,
      issue_number: issueNumber,
      state: 'open',
    });
  }
}

/**
 * Close issue
 */
export async function closeIssue(
  octokit: Octokit,
  issueNumber: number,
  reason: string,
  options: IssueOptions
): Promise<void> {
  await octokit.rest.issues.update({
    owner: options.owner,
    repo: options.repo,
    issue_number: issueNumber,
    state: 'closed',
    state_reason: 'completed',
  });
  
  // Add comment explaining closure
  await octokit.rest.issues.createComment({
    owner: options.owner,
    repo: options.repo,
    issue_number: issueNumber,
    body: reason,
  });
}

/**
 * Get all existing Veracode DAST issues
 */
export async function getAllVeracodeIssues(
  octokit: Octokit,
  options: IssueOptions
): Promise<Map<number, { issueNumber: number; state: string }>> {
  const issuesMap = new Map<number, { issueNumber: number; state: string }>();
  
  // Get all issues with veracode-dast label
  let page = 1;
  let hasMore = true;
  
  while (hasMore) {
    const response = await octokit.rest.issues.listForRepo({
      owner: options.owner,
      repo: options.repo,
      labels: 'veracode-dast',
      state: 'all',
      per_page: 100,
      page,
    });
    
    for (const issue of response.data) {
      const vid = getVeracodeFindingID(issue.title);
      if (vid) {
        const parsed = parseVeracodeFindingID(vid);
        const findingNum = parseInt(parsed.findingNum, 10);
        issuesMap.set(findingNum, {
          issueNumber: issue.number,
          state: issue.state,
        });
      }
    }
    
    hasMore = response.data.length === 100;
    page++;
  }
  
  return issuesMap;
}
