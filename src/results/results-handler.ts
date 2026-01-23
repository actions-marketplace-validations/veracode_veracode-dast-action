import * as core from '@actions/core';
import { Octokit } from '@octokit/rest';
import {
  getAllDASTFindings,
  getApplicationGuidByProfileName,
  DASTFinding,
} from './findings-service';
import {
  createVeracodeFindingID,
  getAllVeracodeIssues,
  createOrUpdateIssue,
  updateIssue,
  closeIssue,
  IssueOptions,
} from './issue-service';
import {
  processAnnotations,
  addAnnotationComments,
} from './annotation-service';
import { createLabels, ensureCWELabel } from './label-service';
import { Inputs } from '../inputs';

/**
 * Handles the load-results action type
 */
export async function handleLoadResults(inputs: Inputs): Promise<void> {
  const token = core.getInput('token');
  const owner = core.getInput('owner');
  const repo = core.getInput('repo');
  const vid = core.getInput('vid');
  const vkey = core.getInput('vkey');
  const profileName = inputs.profile_name!;
  
  const octokit = new Octokit({ auth: `token ${token}` });
  const issueOptions: IssueOptions = {
    token,
    owner,
    repo,
  };
  
  try {
    // Step 0: Create labels
    console.log('Creating/ensuring labels exist...');
    await createLabels(octokit, issueOptions);
    
    // Step 1: Get application GUID from profile name
    console.log(`Finding application profile: ${profileName}`);
    const applicationGuid = await getApplicationGuidByProfileName(vid, vkey, profileName);
    console.log(`Found application GUID: ${applicationGuid}`);
    
    // Step 2: Get all DAST findings
    console.log('Fetching DAST findings...');
    const findingsResponse = await getAllDASTFindings(vid, vkey, applicationGuid);
    const findings = findingsResponse._embedded.findings;
    console.log(`Found ${findings.length} DAST findings`);
    
    // Step 3: Get all existing issues
    console.log('Getting existing GitHub issues...');
    const existingIssues = await getAllVeracodeIssues(octokit, issueOptions);
    console.log(`Found ${existingIssues.size} existing issues`);
    
    // Step 4: Process each finding
    const processedFindingIds = new Set<number>();
    
    for (const finding of findings) {
      const findingId = finding.issue_id;
      processedFindingIds.add(findingId);
      
      const vid = createVeracodeFindingID(finding);
      const existingIssue = existingIssues.get(findingId);
      
      if (existingIssue) {
        // Update existing issue
        console.log(`Processing existing issue ${existingIssue.issueNumber} for finding ${findingId}`);
        await processExistingIssue(finding, existingIssue.issueNumber, existingIssue.state, octokit, issueOptions);
      } else {
        // Create new issue
        if (finding.finding_status.resolution_status === 'APPROVED') {
          console.log(`Skipping mitigated finding ${findingId}`);
          continue;
        }
        
        console.log(`Creating new issue for finding ${findingId}`);
        // Ensure CWE label exists before creating issue
        await ensureCWELabel(octokit, finding.finding_details.cwe.id, issueOptions);
        const issueNumber = await createOrUpdateIssue(octokit, finding, issueOptions);
        
        // Process annotations for new issue
        if (finding.annotations && finding.annotations.length > 0) {
          const annotationResult = processAnnotations(finding.annotations);
          if (annotationResult.action === 'close') {
            await closeIssue(
              octokit,
              issueNumber,
              'This issue has been automatically closed because the finding has been approved.',
              issueOptions
            );
          }
          await addAnnotationComments(octokit, issueNumber, annotationResult.annotations, issueOptions);
        }
      }
    }
    
    // Step 5: Close issues for findings that no longer exist
    console.log('Checking for findings that no longer exist...');
    for (const [findingId, issueInfo] of existingIssues.entries()) {
      if (!processedFindingIds.has(findingId) && issueInfo.state === 'open') {
        console.log(`Closing issue ${issueInfo.issueNumber} - finding ${findingId} no longer exists`);
        await closeIssue(
          octokit,
          issueInfo.issueNumber,
          'This issue has been automatically closed because the finding is no longer present in the latest scan results.',
          issueOptions
        );
      }
    }
    
    console.log('Finished processing DAST findings');
  } catch (error) {
    core.setFailed(`Failed to load results: ${error}`);
    throw error;
  }
}

/**
 * Process existing issue with finding
 */
async function processExistingIssue(
  finding: DASTFinding,
  issueNumber: number,
  issueState: string,
  octokit: Octokit,
  options: IssueOptions
): Promise<void> {
  // Check if finding is mitigated (APPROVED resolution status)
  if (finding.finding_status.resolution_status === 'APPROVED') {
    console.log(`Finding ${finding.issue_id} is mitigated, closing issue ${issueNumber}`);
    await closeIssue(
      octokit,
      issueNumber,
      'This issue has been automatically closed because the finding has been mitigated (APPROVED status).',
      options
    );
    
    // Add annotations as comments even if mitigated
    if (finding.annotations && finding.annotations.length > 0) {
      await addAnnotationComments(octokit, issueNumber, finding.annotations, options);
    }
    return;
  }
  
  // Check if finding status is CLOSED
  if (finding.finding_status.status === 'CLOSED') {
    if (issueState === 'open') {
      console.log(`Closing issue ${issueNumber} - finding status is CLOSED`);
      await closeIssue(
        octokit,
        issueNumber,
        'This issue has been automatically closed because the finding status is CLOSED.',
        options
      );
    }
    
    // Add annotations as comments
    if (finding.annotations && finding.annotations.length > 0) {
      await addAnnotationComments(octokit, issueNumber, finding.annotations, options);
    }
    return;
  }
  
  // Process annotations if they exist
  if (finding.annotations && finding.annotations.length > 0) {
    const annotationResult = processAnnotations(finding.annotations);
    
    if (annotationResult.action === 'close') {
      console.log(`Closing issue ${issueNumber} - most recent annotation is APPROVED`);
      await closeIssue(
        octokit,
        issueNumber,
        'This issue has been automatically closed because the finding has been approved.',
        options
      );
      await addAnnotationComments(octokit, issueNumber, annotationResult.annotations, options);
    } else if (annotationResult.action === 'reopen') {
      console.log(`Reopening issue ${issueNumber} - most recent annotation is REJECTED`);
      if (issueState === 'closed') {
        await octokit.rest.issues.update({
          owner: options.owner,
          repo: options.repo,
          issue_number: issueNumber,
          state: 'open',
        });
      }
      await addAnnotationComments(octokit, issueNumber, annotationResult.annotations, options);
    } else {
      // Update: just add annotation comments
      console.log(`Updating issue ${issueNumber} - adding annotation comments`);
      await addAnnotationComments(octokit, issueNumber, annotationResult.annotations, options);
    }
  } else {
    // No annotations, update issue state based on finding status
    if (finding.finding_status.status === 'OPEN') {
      if (issueState === 'closed') {
        console.log(`Reopening issue ${issueNumber} - finding status is OPEN`);
        await updateIssue(octokit, issueNumber, finding, options);
      }
    } else if (finding.finding_status.resolution_status === 'REJECTED' && issueState === 'closed') {
      // If resolution status is REJECTED, reopen the issue
      console.log(`Reopening issue ${issueNumber} - resolution status is REJECTED`);
      await octokit.rest.issues.update({
        owner: options.owner,
        repo: options.repo,
        issue_number: issueNumber,
        state: 'open',
      });
    }
  }
}
