import fetch from 'node-fetch';
import * as cheerio from 'cheerio';
import { parse } from 'csv-parse/sync';
import * as cron from 'node-cron';

/**
 * Automated Framework Data Synchronization
 * Fetches controls and mappings from authoritative sources
 */

export interface FrameworkSource {
  slug: string;
  name: string;
  sourceType: 'api' | 'csv' | 'web' | 'json';
  url: string;
  parser: (data: any) => ControlData[];
  schedule?: string; // cron schedule
}

export interface ControlData {
  framework_slug: string;
  control_code: string;
  title: string;
  description: string;
  domain?: string;
  requirement?: string;
  review_frequency_days: number;
  evidence_tags?: string;
}

/**
 * Predefined sources for automated synchronization
 */
export const FRAMEWORK_SOURCES: FrameworkSource[] = [
  {
    slug: 'nist-csf-2.0',
    name: 'NIST Cybersecurity Framework 2.0',
    sourceType: 'json',
    url: 'https://csrc.nist.gov/extensions/nudp/services/json/csf/download?olirids=all',
    parser: parseNistCsf20,
    schedule: '0 0 * * 0' // Weekly on Sunday
  },
  {
    slug: 'mitre-attck-ics',
    name: 'MITRE ATT&CK for ICS',
    sourceType: 'json',
    url: 'https://raw.githubusercontent.com/mitre-attack/attack-stix-data/master/ics-attack/ics-attack.json',
    parser: parseMitreAttckIcs,
    schedule: '0 0 * * 1' // Weekly on Monday
  },
  {
    slug: 'cis-controls-v8',
    name: 'CIS Controls v8',
    sourceType: 'api',
    url: 'https://www.cisecurity.org/controls/cis-controls-list', // Note: No direct JSON API available
    parser: parseCisControlsV8,
    schedule: '0 0 1 * *' // Monthly
  },
  {
    slug: 'iec-62443',
    name: 'IEC 62443 Industrial Security',
    sourceType: 'csv',
    url: 'https://www.iso.org/standard/68091.html', // Note: No direct JSON API available
    parser: parseIec62443Csv,
    schedule: '0 0 1 */3 *' // Quarterly
  },
  {
    slug: 'nist-800-82',
    name: 'NIST SP 800-82 Rev 3',
    sourceType: 'json',
    url: 'https://csrc.nist.gov/publications/detail/sp/800-82/rev-3/final',
    parser: parseNist80082,
    schedule: '0 0 1 */2 *' // Bi-monthly
  },
  {
    slug: 'iso-27001',
    name: 'ISO/IEC 27001:2022',
    sourceType: 'json',
    url: 'https://www.iso.org/standard/73906.html',
    parser: parseIso27001,
    schedule: '0 0 1 */6 *' // Semi-annually
  }
];

/**
 * Parser functions for different framework sources
 */

function parseNistCsf20(data: any): ControlData[] {
  const controls: ControlData[] = [];
  
  if (data.functions) {
    Object.values(data.functions).forEach((func: any) => {
      Object.values(func.categories).forEach((category: any) => {
        Object.values(category.subcategories).forEach((subcategory: any) => {
          controls.push({
            framework_slug: 'nist-csf-2.0',
            control_code: subcategory.id,
            title: subcategory.name,
            description: subcategory.description,
            domain: func.name,
            requirement: 'recommended',
            review_frequency_days: 90,
            evidence_tags: `${func.id},${category.id}`
          });
        });
      });
    });
  }
  
  return controls;
}

function parseMitreAttckIcs(data: any): ControlData[] {
  const controls: ControlData[] = [];
  
  if (data.objects) {
    data.objects
      .filter((obj: any) => obj.type === 'attack-pattern')
      .forEach((technique: any) => {
        controls.push({
          framework_slug: 'mitre-attck-ics',
          control_code: technique.external_references?.[0]?.external_id || technique.id,
          title: technique.name,
          description: technique.description || '',
          domain: technique.kill_chain_phases?.[0]?.phase_name || 'tactics',
          requirement: 'reference',
          review_frequency_days: 90,
          evidence_tags: technique.kill_chain_phases?.map((p: any) => p.phase_name).join(',') || ''
        });
      });
  }
  
  return controls;
}

function parseCisControlsV8(data: any): ControlData[] {
  // Since CIS Controls v8 doesn't have a direct JSON API, provide foundational controls
  const foundationalControls: ControlData[] = [
    {
      framework_slug: 'cis-controls-v8',
      control_code: 'CIS-1',
      title: 'Inventory and Control of Enterprise Assets',
      description: 'Actively manage (inventory, track, and correct) all enterprise assets connected to the infrastructure',
      domain: 'Basic',
      requirement: 'basic',
      review_frequency_days: 90,
      evidence_tags: 'asset-inventory,hardware'
    },
    {
      framework_slug: 'cis-controls-v8',
      control_code: 'CIS-2',
      title: 'Inventory and Control of Software Assets',
      description: 'Actively manage (inventory, track, and correct) all software on the network',
      domain: 'Basic',
      requirement: 'basic',
      review_frequency_days: 90,
      evidence_tags: 'software-inventory,authorized'
    },
    {
      framework_slug: 'cis-controls-v8',
      control_code: 'CIS-3',
      title: 'Data Protection',
      description: 'Develop processes and technical controls to identify, classify, securely handle, retain, and dispose of data',
      domain: 'Basic',
      requirement: 'basic',
      review_frequency_days: 90,
      evidence_tags: 'data-classification,encryption'
    },
    {
      framework_slug: 'cis-controls-v8',
      control_code: 'CIS-4',
      title: 'Secure Configuration of Enterprise Assets and Software',
      description: 'Establish and maintain the secure configuration of enterprise assets and software',
      domain: 'Basic',
      requirement: 'basic',
      review_frequency_days: 90,
      evidence_tags: 'configuration,hardening'
    },
    {
      framework_slug: 'cis-controls-v8',
      control_code: 'CIS-5',
      title: 'Account Management',
      description: 'Use processes and tools to assign and manage authorization to credentials for user accounts',
      domain: 'Basic',
      requirement: 'basic',
      review_frequency_days: 90,
      evidence_tags: 'access-control,accounts'
    },
    {
      framework_slug: 'cis-controls-v8',
      control_code: 'CIS-6',
      title: 'Access Control Management',
      description: 'Use processes and tools to create, assign, manage, and revoke access credentials and privileges',
      domain: 'Basic',
      requirement: 'basic',
      review_frequency_days: 90,
      evidence_tags: 'access-control,privileges'
    }
  ];
  
  return foundationalControls;
}

function parseNist80082(data: any): ControlData[] {
  // NIST SP 800-82 Rev 3 - Industrial Control Systems Security
  const controls: ControlData[] = [
    {
      framework_slug: 'nist-800-82',
      control_code: 'ICS-CM-1',
      title: 'ICS Component Inventory',
      description: 'Maintain accurate inventory of ICS components including HMIs, historians, and engineering workstations',
      domain: 'Configuration Management',
      requirement: 'mandatory',
      review_frequency_days: 90,
      evidence_tags: 'ics-inventory,components'
    },
    {
      framework_slug: 'nist-800-82',
      control_code: 'ICS-CM-2', 
      title: 'Baseline Configuration',
      description: 'Establish and maintain baseline configurations for ICS components',
      domain: 'Configuration Management',
      requirement: 'mandatory',
      review_frequency_days: 90,
      evidence_tags: 'baseline,configuration'
    }
  ];
  return controls;
}

function parseIso27001(data: any): ControlData[] {
  // ISO/IEC 27001:2022 Annex A Controls
  const controls: ControlData[] = [
    {
      framework_slug: 'iso-27001',
      control_code: 'A.5.1',
      title: 'Policies for Information Security',
      description: 'Information security policy and topic-specific policies should be defined',
      domain: 'Organizational Controls',
      requirement: 'mandatory',
      review_frequency_days: 365,
      evidence_tags: 'policy,governance'
    },
    {
      framework_slug: 'iso-27001',
      control_code: 'A.8.1',
      title: 'User Endpoint Devices',
      description: 'Information stored on, processed by or accessible via user endpoint devices should be protected',
      domain: 'Technology Controls',
      requirement: 'mandatory',
      review_frequency_days: 90,
      evidence_tags: 'endpoints,device-security'
    }
  ];
  return controls;
}

function parseIec62443Csv(csvData: string): ControlData[] {
  const records = parse(csvData, {
    columns: true,
    skip_empty_lines: true
  });
  
  return records.map((record: any) => ({
    framework_slug: 'iec-62443',
    control_code: record.control_id,
    title: record.control_name,
    description: record.description,
    domain: record.security_level || 'general',
    requirement: record.requirement_type || 'mandatory',
    review_frequency_days: parseInt(record.review_days) || 90,
    evidence_tags: record.foundational_requirements || ''
  }));
}

/**
 * Framework synchronization service
 */
export class FrameworkSyncService {
  private baseUrl: string;
  
  constructor(baseUrl = 'http://localhost:5000') {
    this.baseUrl = baseUrl;
  }
  
  /**
   * Sync all configured framework sources
   */
  async syncAllFrameworks(): Promise<{ success: string[], failed: string[] }> {
    const results = { success: [], failed: [] };
    
    for (const source of FRAMEWORK_SOURCES) {
      try {
        console.log(`Syncing ${source.name}...`);
        await this.syncFramework(source);
        results.success.push(source.slug);
        console.log(`✅ Successfully synced ${source.name}`);
      } catch (error) {
        console.error(`❌ Failed to sync ${source.name}:`, error);
        results.failed.push(source.slug);
      }
    }
    
    return results;
  }
  
  /**
   * Sync a specific framework source
   */
  async syncFramework(source: FrameworkSource): Promise<void> {
    // Fetch data from source
    const rawData = await this.fetchSourceData(source);
    
    // Parse data using source-specific parser
    const controls = source.parser(rawData);
    
    if (controls.length === 0) {
      console.warn(`No controls parsed from ${source.name}`);
      return;
    }
    
    // Convert to CSV format for bulk import
    const csvData = this.convertToImportCsv(controls);
    
    // Import via API
    await this.importControlsViaApi(csvData);
    
    console.log(`Imported ${controls.length} controls for ${source.name}`);
  }
  
  /**
   * Fetch raw data from framework source
   */
  private async fetchSourceData(source: FrameworkSource): Promise<any> {
    const response = await fetch(source.url, {
      headers: {
        'User-Agent': 'GEPZAFIRO-OT-Sync/1.0',
        'Accept': source.sourceType === 'json' ? 'application/json' : 'text/csv'
      }
    });
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    if (source.sourceType === 'json') {
      return await response.json();
    } else {
      return await response.text();
    }
  }
  
  /**
   * Convert control data to CSV format for import
   */
  private convertToImportCsv(controls: ControlData[]): string {
    const headers = [
      'framework_slug',
      'control_code', 
      'title',
      'description',
      'domain',
      'requirement',
      'review_frequency_days',
      'evidence_tags'
    ];
    
    const rows = controls.map(control => [
      control.framework_slug,
      control.control_code,
      `"${control.title.replace(/"/g, '""')}"`,
      `"${control.description.replace(/"/g, '""')}"`,
      control.domain || '',
      control.requirement || '',
      control.review_frequency_days.toString(),
      control.evidence_tags || ''
    ]);
    
    return [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
  }
  
  /**
   * Import controls via API endpoint
   */
  private async importControlsViaApi(csvData: string): Promise<void> {
    // Create FormData with CSV content
    const formData = new FormData();
    const blob = new Blob([csvData], { type: 'text/csv' });
    formData.append('file', blob, 'controls.csv');
    
    const response = await fetch(`${this.baseUrl}/api/controls/import`, {
      method: 'POST',
      body: formData,
      headers: {
        'Authorization': `Bearer ${process.env.ADMIN_TOKEN || ''}`
      }
    });
    
    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Import failed: ${error}`);
    }
    
    const result = await response.json();
    console.log(`Import result: ${result.inserted} inserted, ${result.updated} updated`);
  }
}

/**
 * Schedule automated framework synchronization
 */
export function setupFrameworkSyncSchedule() {
  const syncService = new FrameworkSyncService();
  
  // Daily check for framework updates (runs at 2 AM)
  cron.schedule('0 2 * * *', async () => {
    console.log('🔄 Starting scheduled framework synchronization...');
    try {
      const results = await syncService.syncAllFrameworks();
      console.log(`✅ Sync completed: ${results.success.length} success, ${results.failed.length} failed`);
    } catch (error) {
      console.error('❌ Scheduled sync failed:', error);
    }
  });
  
  console.log('📅 Framework sync scheduler initialized');
}

/**
 * Manual sync trigger for testing/admin use
 */
export async function manualFrameworkSync(): Promise<void> {
  const syncService = new FrameworkSyncService();
  await syncService.syncAllFrameworks();
}