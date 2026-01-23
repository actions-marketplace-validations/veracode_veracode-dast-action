import { Octokit } from '@octokit/rest';
import { IssueOptions } from './issue-service';

export interface Annotation {
  action: string;
  comment: string;
  created: string;
  user_name: string;
}

/**
 * Format annotation as comment
 */
export function formatAnnotationComment(annotation: Annotation): string {
  const date = new Date(annotation.created).toISOString().replace('T', ' ').replace('Z', ' UTC');
  const displayAction = (annotation.action !== 'APPROVED' && annotation.action !== 'REJECTED')
    ? 'PROPOSAL'
    : annotation.action;
  
  let comment = `## Veracode Mitigation - ${displayAction}

**Action:** ${annotation.action}
**Comment:** ${annotation.comment}
**Date:** ${date}
**User:** ${annotation.user_name}`;
  
  if (annotation.action !== 'APPROVED' && annotation.action !== 'REJECTED') {
    comment += `

> **Note:** This is a proposed mitigation, please talk to your security team for approval.`;
  }
  
  return comment;
}

/**
 * Check if annotation comment already exists
 */
export async function annotationCommentExists(
  octokit: Octokit,
  issueNumber: number,
  annotation: Annotation,
  options: IssueOptions
): Promise<boolean> {
  try {
    const response = await octokit.rest.issues.listComments({
      owner: options.owner,
      repo: options.repo,
      issue_number: issueNumber,
      per_page: 100,
    });
    
    const expectedComment = formatAnnotationComment(annotation);
    
    // Check for exact match first
    const exactMatch = response.data.some(comment => comment.body && comment.body === expectedComment);
    if (exactMatch) {
      return true;
    }
    
    // Check for field-based match
    const fieldMatch = response.data.some(comment => {
      if (!comment.body || !comment.body.includes('**User:**') || comment.body.includes('**User:** Veracode Automation')) {
        return false;
      }
      
      const existingAction = comment.body.match(/\*\*Action:\*\* (.+)/)?.[1];
      const existingComment = comment.body.match(/\*\*Comment:\*\* (.+)/)?.[1];
      const existingUser = comment.body.match(/\*\*User:\*\* (.+)/)?.[1];
      const existingDate = comment.body.match(/\*\*Date:\*\* (.+)/)?.[1];
      
      const expectedAction = expectedComment.match(/\*\*Action:\*\* (.+)/)?.[1];
      const expectedCommentText = expectedComment.match(/\*\*Comment:\*\* (.+)/)?.[1];
      const expectedUser = expectedComment.match(/\*\*User:\*\* (.+)/)?.[1];
      const expectedDate = expectedComment.match(/\*\*Date:\*\* (.+)/)?.[1];
      
      return (
        existingAction === expectedAction &&
        existingComment === expectedCommentText &&
        existingUser === expectedUser &&
        existingDate === expectedDate
      );
    });
    
    return fieldMatch;
  } catch (error) {
    console.error(`Error checking for existing annotation comment: ${error}`);
    return false;
  }
}

/**
 * Process annotations and determine action
 */
export function processAnnotations(annotations: Annotation[]): {
  action: 'close' | 'reopen' | 'update' | 'none';
  annotations: Annotation[];
  mostRecent?: Annotation;
} {
  if (!annotations || annotations.length === 0) {
    return { action: 'none', annotations: [] };
  }
  
  // Sort by created date (most recent first)
  const sortedAnnotations = annotations.sort(
    (a, b) => new Date(b.created).getTime() - new Date(a.created).getTime()
  );
  
  // Find most recent APPROVED or REJECTED
  const mostRecentApprovedOrRejected = sortedAnnotations.find(
    ann => ann.action === 'APPROVED' || ann.action === 'REJECTED'
  );
  
  if (mostRecentApprovedOrRejected) {
    if (mostRecentApprovedOrRejected.action === 'APPROVED') {
      return {
        action: 'close',
        annotations: sortedAnnotations,
        mostRecent: mostRecentApprovedOrRejected,
      };
    } else if (mostRecentApprovedOrRejected.action === 'REJECTED') {
      return {
        action: 'reopen',
        annotations: sortedAnnotations,
        mostRecent: mostRecentApprovedOrRejected,
      };
    }
  }
  
  // Use most recent annotation for update
  const mostRecent = sortedAnnotations[0];
  return {
    action: 'update',
    annotations: sortedAnnotations,
    mostRecent,
  };
}

/**
 * Add annotation comments to issue
 */
export async function addAnnotationComments(
  octokit: Octokit,
  issueNumber: number,
  annotations: Annotation[],
  options: IssueOptions
): Promise<void> {
  for (const annotation of annotations) {
    const exists = await annotationCommentExists(octokit, issueNumber, annotation, options);
    if (!exists) {
      console.log(`Adding comment for annotation: ${annotation.action} by ${annotation.user_name}`);
      await octokit.rest.issues.createComment({
        owner: options.owner,
        repo: options.repo,
        issue_number: issueNumber,
        body: formatAnnotationComment(annotation),
      });
    } else {
      console.log(`Skipping duplicate comment for annotation: ${annotation.action} by ${annotation.user_name}`);
    }
  }
}
