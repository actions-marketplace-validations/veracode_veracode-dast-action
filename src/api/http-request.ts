// import * as core from '@actions/core';
import { calculateAuthorizationHeader } from './veracode-hmac';
import appConfig from '../app-config';

interface Resource {
  resourceUri: string;
  queryAttribute: string;
  queryValue: string;
}

interface ResourceById {
  resourceUri: string;
  resourceId: string;
}

interface POSTResource {
  resourceUri: string;
  body: string;
}

export async function postResource<T>(vid: string, vkey: string, resource: POSTResource): Promise<T> {
  const resourceUri = resource.resourceUri;
  const body = resource.body;
  console.log(body);
  
  // Handle EU region credentials (don't modify original parameters)
  let actualVid = vid;
  let actualVkey = vkey;
  let host = appConfig.hostName.veracode.us;
  if (vid.startsWith('vera01ei-')) {
    host = appConfig.hostName.veracode.eu;
    actualVid = vid.split('-')[1] || '';  // Extract part after '-'
    actualVkey = vkey.split('-')[1] || ''; // Extract part after '-'
  }
  
  const headers = {
    Authorization: calculateAuthorizationHeader({
      id: actualVid,
      key: actualVkey,
      host: host,
      url: resourceUri,
      method: 'POST',
    }),
    'Content-Type': 'application/json',
  };
  const appUrl = `https://${host}${resourceUri}`;
  console.log(appUrl);
  const bodyString = JSON.stringify(body);
  try {
    const response = await fetch(appUrl, { method: 'POST', headers, body: bodyString });
    const data = await response.json();
    return data as T;
  } catch (error) {
    throw new Error(`Failed to post resource: ${error}`);
  }
}

export async function getResourceByAttribute<T>(vid: string, vkey: string, resource: Resource): Promise<T> {
  const resourceUri = resource.resourceUri;
  const queryAttribute = resource.queryAttribute;
  const queryValue = resource.queryValue;
  
  // Handle EU region credentials (don't modify original parameters)
  let actualVid = vid;
  let actualVkey = vkey;
  let host = appConfig.hostName.veracode.us;
  if (vid.startsWith('vera01ei-')) {
    host = appConfig.hostName.veracode.eu;
    actualVid = vid.split('-')[1] || '';  // Extract part after '-'
    actualVkey = vkey.split('-')[1] || ''; // Extract part after '-'
  }
  console.log('queryAttribute:', queryAttribute);
  console.log('queryValue:', queryValue); 
  console.log('resourceUri:', resourceUri);
  // URL encode the query value
  const encodedQueryValue = encodeURIComponent(queryValue);
  const urlQueryParams = queryAttribute !== '' ? `?${queryAttribute}=${encodedQueryValue}` : '';
  const queryUrl = resourceUri + urlQueryParams;
  const headers = {
    Authorization: calculateAuthorizationHeader({
      id: actualVid,
      key: actualVkey,
      host: host,
      url: queryUrl,
      method: 'GET',
    }),
  };
  
  const appUrl = `https://${host}${resourceUri}${urlQueryParams}`;

  console.log('queryUrl:', queryUrl);
  console.log('queryAttribute:', queryAttribute);
  console.log('queryValue:', queryValue); 
  console.log('resourceUri:', resourceUri);
  console.log('appUrl:', appUrl);
  console.log('headers:', headers);

  try {
    const response = await fetch(appUrl, { headers });
    const data = await response.json();
    console.log(data);
    return data as T;
  } catch (error) {
    throw new Error(`Failed to fetch resource: ${error}`);
  }
}

interface GETResource {
  resourceUri: string;
  queryParams?: Record<string, string>;
}

export async function getResource<T>(vid: string, vkey: string, resource: GETResource): Promise<T> {
  const resourceUri = resource.resourceUri;
  const queryParams = resource.queryParams || {};
  
  // Handle EU region credentials (don't modify original parameters)
  let actualVid = vid;
  let actualVkey = vkey;
  let host = appConfig.hostName.veracode.us;
  if (vid.startsWith('vera01ei-')) {
    host = appConfig.hostName.veracode.eu;
    actualVid = vid.split('-')[1] || '';  // Extract part after '-'
    actualVkey = vkey.split('-')[1] || ''; // Extract part after '-'
  }
  
  // Build query string with proper encoding for both URL and signature
  const queryString = Object.keys(queryParams)
    .filter(key => queryParams[key] !== undefined && queryParams[key] !== null)
    .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(queryParams[key])}`)
    .join('&');
  
  const urlQueryParams = queryString ? `?${queryString}` : '';
  // The queryUrl for HMAC signature should be the path + query params (already encoded)
  const queryUrl = resourceUri + urlQueryParams;
  console.log(queryUrl);
  console.log(queryParams);

  
  // Calculate HMAC authorization header - the url parameter should be the full path with query params
  // This must match exactly what's in the actual request URL
  const authorizationHeader = calculateAuthorizationHeader({
    id: actualVid,
    key: actualVkey,
    host: host,
    url: queryUrl,
    method: 'GET',
  });
  
  const headers: HeadersInit = {
    'Authorization': authorizationHeader,
    'Content-Type': 'application/json',
  };
  
  const appUrl = `https://${host}${resourceUri}${urlQueryParams}`;
  console.log(`Making GET request to: ${appUrl}`);
  
  try {
    const response = await fetch(appUrl, { 
      method: 'GET',
      headers: headers,
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText}`);
    }
    
    const data = await response.json();
    return data as T;
  } catch (error) {
    throw new Error(`Failed to fetch resource: ${error}`);
  }
}

export async function deleteResourceById(vid: string, vkey: string, resource: ResourceById): Promise<void> {
  const resourceUri = resource.resourceUri;
  const resourceId = resource.resourceId;
  
  // Handle EU region credentials (don't modify original parameters)
  let actualVid = vid;
  let actualVkey = vkey;
  let host = appConfig.hostName.veracode.us;
  if (vid.startsWith('vera01ei-')) {
    host = appConfig.hostName.veracode.eu;
    actualVid = vid.split('-')[1] || '';  // Extract part after '-'
    actualVkey = vkey.split('-')[1] || ''; // Extract part after '-'
  }
  
  const queryUrl = `${resourceUri}/${resourceId}`;
  const headers = {
    Authorization: calculateAuthorizationHeader({
      id: actualVid,
      key: actualVkey,
      host: host,
      url: queryUrl,
      method: 'DELETE',
    }),
  };
  const appUrl = `https://${host}${resourceUri}/${resourceId}`;
  try {
    await fetch(appUrl, { method: 'DELETE', headers });
  } catch (error) {
    console.log(error);
    throw new Error(`Failed to delete resource: ${error}`);
  }
}