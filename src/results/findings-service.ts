import appConfig from '../app-config';
import * as http from '../api/http-request';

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
    application?: { href: string };
    sca?: { href: string; templated: boolean };
    self?: { href: string; templated: boolean };
  };
  page: {
    number: number;
    size: number;
    total_elements: number;
    total_pages: number;
  };
}

/**
 * Get application GUID by profile name
 */
export async function getApplicationGuidByProfileName(
  vid: string,
  vkey: string,
  profileName: string
): Promise<string> {
  // Use getResourceByAttribute which was working for previous API calls
  const resource = {
    resourceUri: appConfig.api.veracode.applicationUri,
    queryAttribute: 'name',
    queryValue: profileName,
  };
  
  const response = await http.getResourceByAttribute<{
    _embedded: {
      applications: Array<{
        guid: string;
        profile: { name: string };
      }>;
    };
  }>(vid, vkey, resource);
  
  if (!response._embedded || !response._embedded.applications) {
    throw new Error(`No applications found for profile name: ${profileName}`);
  }
  
  // Find exact match
  const exactMatch = response._embedded.applications.find(
    app => app.profile.name === profileName
  );
  
  if (!exactMatch) {
    const foundNames = response._embedded.applications.map(app => app.profile.name).join(', ');
    throw new Error(
      `No exact match found for profile name: ${profileName}. Found ${response._embedded.applications.length} profile(s): ${foundNames}`
    );
  }
  
  return exactMatch.guid;
}

/**
 * Get all DAST findings for an application (handles pagination)
 */
export async function getAllDASTFindings(
  vid: string,
  vkey: string,
  applicationGuid: string
): Promise<DASTFindingsResponse> {
  const size = 20;
  let page = 0;
  let allFindings: DASTFinding[] = [];
  let totalPages = 1;
  
  do {
    const resource = {
      resourceUri: `${appConfig.api.veracode.findingsUri}/${applicationGuid}/findings`,
      queryParams: {
        scan_type: 'DYNAMIC',
        violates_policy: 'TRUE',
        include_annot: 'TRUE',
        page: page.toString(),
        size: size.toString(),
      },
    };
    
    const response = await http.getResource<DASTFindingsResponse>(vid, vkey, resource);
    
    if (page === 0) {
      totalPages = response.page?.total_pages || 1;
    }
    
    if (response._embedded && response._embedded.findings) {
      allFindings = allFindings.concat(response._embedded.findings);
    }
    
    page++;
  } while (page < totalPages);
  
  // Return in the same format as a single page response
  return {
    _embedded: {
      findings: allFindings,
    },
    page: {
      size: allFindings.length,
      total_elements: allFindings.length,
      total_pages: 1,
      number: 0,
    },
    _links: {},
  };
}
