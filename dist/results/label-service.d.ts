import { Octokit } from '@octokit/rest';
import { IssueOptions } from './issue-service';
export declare function createLabels(octokit: Octokit, options: IssueOptions): Promise<void>;
export declare function ensureCWELabel(octokit: Octokit, cweId: number, options: IssueOptions): Promise<void>;
