import { Octokit } from '@octokit/rest';
import { IssueOptions } from './issue-service';
export interface Annotation {
    action: string;
    comment: string;
    created: string;
    user_name: string;
}
export declare function formatAnnotationComment(annotation: Annotation): string;
export declare function annotationCommentExists(octokit: Octokit, issueNumber: number, annotation: Annotation, options: IssueOptions): Promise<boolean>;
export declare function processAnnotations(annotations: Annotation[]): {
    action: 'close' | 'reopen' | 'update' | 'none';
    annotations: Annotation[];
    mostRecent?: Annotation;
};
export declare function addAnnotationComments(octokit: Octokit, issueNumber: number, annotations: Annotation[], options: IssueOptions): Promise<void>;
