import { evidenceVault } from "./evidence-vault";
import { db } from "./storage";
import { assets, incidents, events } from "../shared/schema";
import { eq } from "drizzle-orm";

export interface IntegrationStatus {
  name: string;
  status: 'connected' | 'disconnected' | 'error' | 'unauthorized';
  last_sync?: Date;
  endpoint?: string;
  version?: string;
  health?: string;
}

export interface DarktraceAlert {
  id: string;
  device: string;
  model_name: string;
  breach_score: number;
  threat_level: string;
  timestamp: Date;
  details: any;
}

export interface SMXEvent {
  id: string;
  source_ip: string;
  dest_ip: string;
  protocol: string;
  action: 'allow' | 'deny' | 'log';
  timestamp: Date;
  rule_id?: string;
}

export interface PISystemData {
  tag_name: string;
  value: number;
  timestamp: Date;
  quality: string;
  units?: string;
}

class IntegrationsService {
  private integrations: Map<string, IntegrationStatus> = new Map();

  constructor() {
    // Initialize integration statuses
    this.integrations.set('darktrace', {
      name: 'Darktrace Threat Detection',
      status: 'disconnected',
      endpoint: process.env.DARKTRACE_ENDPOINT || 'https://darktrace-demo.local',
      version: '6.2.1'
    });

    this.integrations.set('smx', {
      name: 'SMX Network Firewalls',
      status: 'disconnected', 
      endpoint: process.env.SMX_ENDPOINT || 'https://smx-gateway.local',
      version: '4.1.3'
    });

    this.integrations.set('pi_system', {
      name: 'OSIsoft PI System',
      status: 'disconnected',
      endpoint: process.env.PI_ENDPOINT || 'https://pi-server.local',
      version: '2018 SP3'
    });

    this.integrations.set('historian', {
      name: 'Process Historian',
      status: 'disconnected',
      endpoint: process.env.HISTORIAN_ENDPOINT || 'https://historian.local',
      version: '12.1'
    });

    this.integrations.set('scada_hmi', {
      name: 'SCADA/HMI Systems',
      status: 'disconnected',
      endpoint: process.env.SCADA_ENDPOINT || 'https://scada-hmi.local',
      version: 'V14.0'
    });

    this.integrations.set('ot_firewall', {
      name: 'OT Network Firewalls',
      status: 'disconnected',
      endpoint: process.env.OT_FIREWALL_ENDPOINT || 'https://ot-firewall.local',
      version: '8.4.2'
    });
  }

  /**
   * Get status of all integrations
   */
  getAllIntegrations(): IntegrationStatus[] {
    return Array.from(this.integrations.values());
  }

  /**
   * Get specific integration status
   */
  getIntegration(name: string): IntegrationStatus | null {
    return this.integrations.get(name) || null;
  }

  /**
   * Test connection to an integration
   */
  async testConnection(name: string): Promise<{ success: boolean; message: string }> {
    const integration = this.integrations.get(name);
    if (!integration) {
      return { success: false, message: "Integration not found" };
    }

    try {
      // Simulate connection test based on integration type
      switch (name) {
        case 'darktrace':
          return await this.testDarktraceConnection(integration);
        case 'smx':
          return await this.testSMXConnection(integration);
        case 'pi_system':
          return await this.testPIConnection(integration);
        default:
          return await this.testGenericConnection(integration);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      this.updateIntegrationStatus(name, 'error', message);
      return { success: false, message };
    }
  }

  /**
   * Test Darktrace connection
   */
  private async testDarktraceConnection(integration: IntegrationStatus): Promise<{ success: boolean; message: string }> {
    // Simulate Darktrace API health check
    console.log(`🔍 Testing Darktrace connection to ${integration.endpoint}`);
    
    // In a real implementation, this would call Darktrace API
    const isConnected = Math.random() > 0.3; // 70% success rate for demo
    
    if (isConnected) {
      this.updateIntegrationStatus('darktrace', 'connected', 'Connected successfully');
      return { success: true, message: "Darktrace connection successful" };
    } else {
      this.updateIntegrationStatus('darktrace', 'error', 'Authentication failed');
      return { success: false, message: "Darktrace authentication failed" };
    }
  }

  /**
   * Test SMX Firewall connection
   */
  private async testSMXConnection(integration: IntegrationStatus): Promise<{ success: boolean; message: string }> {
    console.log(`🔥 Testing SMX connection to ${integration.endpoint}`);
    
    const isConnected = Math.random() > 0.2; // 80% success rate for demo
    
    if (isConnected) {
      this.updateIntegrationStatus('smx', 'connected', 'Connected successfully');
      return { success: true, message: "SMX firewall connection successful" };
    } else {
      this.updateIntegrationStatus('smx', 'error', 'Network timeout');
      return { success: false, message: "SMX firewall network timeout" };
    }
  }

  /**
   * Test PI System connection
   */
  private async testPIConnection(integration: IntegrationStatus): Promise<{ success: boolean; message: string }> {
    console.log(`📊 Testing PI System connection to ${integration.endpoint}`);
    
    const isConnected = Math.random() > 0.4; // 60% success rate for demo
    
    if (isConnected) {
      this.updateIntegrationStatus('pi_system', 'connected', 'Connected successfully');
      return { success: true, message: "PI System connection successful" };
    } else {
      this.updateIntegrationStatus('pi_system', 'unauthorized', 'Credentials invalid');
      return { success: false, message: "PI System credentials invalid" };
    }
  }

  /**
   * Test generic connection
   */
  private async testGenericConnection(integration: IntegrationStatus): Promise<{ success: boolean; message: string }> {
    console.log(`🔗 Testing connection to ${integration.name}`);
    
    const isConnected = Math.random() > 0.3;
    
    if (isConnected) {
      this.updateIntegrationStatus(integration.name.toLowerCase().replace(/[^a-z0-9]/g, '_'), 'connected', 'Connected successfully');
      return { success: true, message: `${integration.name} connection successful` };
    } else {
      return { success: false, message: `${integration.name} connection failed` };
    }
  }

  /**
   * Update integration status
   */
  private updateIntegrationStatus(name: string, status: IntegrationStatus['status'], health?: string): void {
    const integration = this.integrations.get(name);
    if (integration) {
      integration.status = status;
      integration.last_sync = new Date();
      integration.health = health;
      this.integrations.set(name, integration);
    }
  }

  /**
   * Simulate Darktrace breach detection (called every 5 minutes by scheduler)
   */
  async pollDarktraceBreaches(): Promise<DarktraceAlert[]> {
    const alerts: DarktraceAlert[] = [];
    
    // Simulate finding 0-3 breaches
    const breachCount = Math.floor(Math.random() * 4);
    
    for (let i = 0; i < breachCount; i++) {
      const alert: DarktraceAlert = {
        id: `breach_${Date.now()}_${i}`,
        device: this.getRandomDevice(),
        model_name: this.getRandomThreatModel(),
        breach_score: Math.floor(Math.random() * 100),
        threat_level: this.getRandomThreatLevel(),
        timestamp: new Date(),
        details: {
          source_ip: this.getRandomIP(),
          dest_ip: this.getRandomIP(),
          protocol: ['TCP', 'UDP', 'ICMP'][Math.floor(Math.random() * 3)]
        }
      };
      
      alerts.push(alert);
      
      // Create incident if breach score is high
      if (alert.breach_score > 70) {
        await this.createIncidentFromBreach(alert);
      }
    }
    
    if (alerts.length > 0) {
      // Store alerts as evidence
      await evidenceVault.storeEvidence(
        'log',
        Buffer.from(JSON.stringify(alerts)),
        'darktrace-integration',
        { 
          type: 'breach_detection',
          alert_count: alerts.length,
          high_severity: alerts.filter(a => a.breach_score > 70).length
        }
      );
    }
    
    return alerts;
  }

  /**
   * Create incident from Darktrace breach
   */
  private async createIncidentFromBreach(alert: DarktraceAlert): Promise<void> {
    try {
      await db.insert(incidents).values({
        title: `Darktrace Breach: ${alert.model_name}`,
        description: `High-severity breach detected on device ${alert.device}. Breach score: ${alert.breach_score}`,
        severity: alert.breach_score > 90 ? 'critical' : 'high',
        status: 'open',
        source: 'darktrace',
        details: JSON.stringify(alert),
        assigned_to: null // Will be auto-assigned by escalation rules
      });
      
      console.log(`🚨 Created incident for Darktrace breach: ${alert.id}`);
    } catch (error) {
      console.error('Failed to create incident from breach:', error);
    }
  }

  /**
   * Simulate SMX firewall log collection
   */
  async pollSMXFirewallLogs(): Promise<SMXEvent[]> {
    const events: SMXEvent[] = [];
    
    // Simulate 5-15 firewall events
    const eventCount = Math.floor(Math.random() * 11) + 5;
    
    for (let i = 0; i < eventCount; i++) {
      const event: SMXEvent = {
        id: `smx_${Date.now()}_${i}`,
        source_ip: this.getRandomIP(),
        dest_ip: this.getRandomIP(),
        protocol: ['TCP', 'UDP', 'ICMP'][Math.floor(Math.random() * 3)],
        action: ['allow', 'deny', 'log'][Math.floor(Math.random() * 3)] as any,
        timestamp: new Date(Date.now() - Math.random() * 3600000), // Within last hour
        rule_id: `RULE_${Math.floor(Math.random() * 100)}`
      };
      
      events.push(event);
    }
    
    if (events.length > 0) {
      await evidenceVault.storeEvidence(
        'log',
        Buffer.from(JSON.stringify(events)),
        'smx-firewall',
        { 
          type: 'firewall_logs',
          event_count: events.length,
          denied_count: events.filter(e => e.action === 'deny').length
        }
      );
    }
    
    return events;
  }

  /**
   * Simulate PI System data collection
   */
  async pollPISystemData(): Promise<PISystemData[]> {
    const data: PISystemData[] = [];
    
    // Simulate process data points
    const tags = [
      'REACTOR_TEMP_01', 'PRESSURE_VESSEL_02', 'FLOW_RATE_03',
      'TURBINE_SPEED_01', 'GENERATOR_OUTPUT', 'COOLING_WATER_TEMP'
    ];
    
    for (const tag of tags) {
      const dataPoint: PISystemData = {
        tag_name: tag,
        value: Math.random() * 100,
        timestamp: new Date(),
        quality: Math.random() > 0.1 ? 'Good' : 'Bad',
        units: this.getUnitsForTag(tag)
      };
      
      data.push(dataPoint);
    }
    
    await evidenceVault.storeEvidence(
      'log',
      Buffer.from(JSON.stringify(data)),
      'pi-system',
      { 
        type: 'process_data',
        tag_count: data.length,
        bad_quality_count: data.filter(d => d.quality === 'Bad').length
      }
    );
    
    return data;
  }

  // Helper methods for generating realistic test data
  private getRandomDevice(): string {
    const devices = ['PLC-001', 'HMI-002', 'RTU-003', 'SCADA-SRV-01', 'ENG-WS-05'];
    return devices[Math.floor(Math.random() * devices.length)];
  }

  private getRandomThreatModel(): string {
    const models = [
      'Unusual Network Activity', 'Suspicious Data Transfer', 
      'Anomalous User Behavior', 'Device Communication Anomaly',
      'Protocol Violation', 'Unauthorized Access Attempt'
    ];
    return models[Math.floor(Math.random() * models.length)];
  }

  private getRandomThreatLevel(): string {
    const levels = ['low', 'medium', 'high', 'critical'];
    return levels[Math.floor(Math.random() * levels.length)];
  }

  private getRandomIP(): string {
    return `192.168.${Math.floor(Math.random() * 256)}.${Math.floor(Math.random() * 256)}`;
  }

  private getUnitsForTag(tag: string): string {
    if (tag.includes('TEMP')) return '°C';
    if (tag.includes('PRESSURE')) return 'PSI';
    if (tag.includes('FLOW')) return 'GPM';
    if (tag.includes('SPEED')) return 'RPM';
    if (tag.includes('OUTPUT')) return 'MW';
    return 'units';
  }
}

export const integrations = new IntegrationsService();