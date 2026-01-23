export interface DASTFinding {
    build_id: number;
    context_guid: string;
    context_type: string;
    count: number;
    description: string;
    finding_details: {
        attack_vector: string;
        cwe: {
            href: string;
            id: number;
            name: string;
        };
        discovered_by_vsa: number;
        finding_category: {
            href: string;
            id: number;
            name: string;
        };
        hostname: string;
        path: string;
        plugin: string;
        port: string;
        severity: number;
        url: string;
        vulnerable_parameter: string;
    };
    finding_status: {
        first_found_date: string;
        last_seen_date: string;
        mitigation_review_status: string;
        new: boolean;
        resolution: string;
        resolution_status: string;
        status: string;
    };
    issue_id: number;
    scan_type: string;
    violates_policy: boolean;
    annotations?: Array<{
        action: string;
        comment: string;
        created: string;
        user_name: string;
    }>;
}
export interface DASTFindingsResponse {
    _embedded: {
        findings: DASTFinding[];
    };
    _links: {
        application?: {
            href: string;
        };
        sca?: {
            href: string;
            templated: boolean;
        };
        self?: {
            href: string;
            templated: boolean;
        };
    };
    page: {
        number: number;
        size: number;
        total_elements: number;
        total_pages: number;
    };
}
export declare function getApplicationGuidByProfileName(vid: string, vkey: string, profileName: string): Promise<string>;
export declare function getAllDASTFindings(vid: string, vkey: string, applicationGuid: string): Promise<DASTFindingsResponse>;
