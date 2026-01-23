import { Octokit } from '@octokit/rest';
import { DASTFinding } from './findings-service';
export interface IssueOptions {
    token: string;
    owner: string;
    repo: string;
}
export declare function createVeracodeFindingID(finding: DASTFinding): string;
export declare function getVeracodeFindingID(title: string): string | null;
export declare function parseVeracodeFindingID(vid: string): {
    prefix: string;
    findingNum: string;
};
export declare function createOrUpdateIssue(octokit: Octokit, finding: DASTFinding, options: IssueOptions): Promise<number>;
export declare function updateIssue(octokit: Octokit, issueNumber: number, finding: DASTFinding, options: IssueOptions): Promise<void>;
export declare function closeIssue(octokit: Octokit, issueNumber: number, reason: string, options: IssueOptions): Promise<void>;
export declare function getAllVeracodeIssues(octokit: Octokit, options: IssueOptions): Promise<Map<number, {
    issueNumber: number;
    state: string;
}>>;
