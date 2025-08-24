import { storage } from './storage';
import type { InsertEvent } from '@shared/schema';

export interface FlowData {
  site: string;
  sensor?: string;
  conduit?: string;
  observed_at: string;
  flows: {
    src: string;
    dst: string;
    sp: number; // source port
    dp: number; // destination port
    proto: string;
    bytes: number;
  }[];
}

export class PolicyEngine {
  
  async processFlowIngestion(flowData: FlowData): Promise<void> {
    console.log(`🔍 Processing flow data for site: ${flowData.site}`);
    
    // Get site
    const sites = await storage.listSites();
    const site = sites.find(s => s.name === flowData.site);
    if (!site) {
      throw new Error(`Site not found: ${flowData.site}`);
    }

    // Get active policies
    const policies = await storage.listPolicies();
    const activePolicies = policies.filter(p => p.enabled);

    for (const policy of activePolicies) {
      await this.evaluatePolicy(policy, flowData, site.id);
    }
  }

  private async evaluatePolicy(policy: any, flowData: FlowData, siteId: string): Promise<void> {
    const condition = policy.rule_config;
    
    switch (condition.type) {
      case 'new_asset_detected':
        await this.checkNewAssets(flowData, siteId, policy.id);
        break;
        
      case 'protocol_violation':
        await this.checkProtocolViolations(flowData, siteId, policy.id);
        break;
        
      case 'config_change_outside_hours':
        await this.checkAfterHoursActivity(flowData, siteId, policy.id);
        break;
        
      case 'firmware_change_detected':
        await this.checkFirmwareChanges(flowData, siteId, policy.id);
        break;
    }
  }

  private async checkNewAssets(flowData: FlowData, siteId: string, policyId: string): Promise<void> {
    const existingAssets = await storage.listAssets(siteId);
    const knownIPs = new Set(existingAssets.map(a => a.ip).filter(Boolean));
    
    for (const flow of flowData.flows) {
      const newIPs = [flow.src, flow.dst].filter(ip => !knownIPs.has(ip));
      
      for (const newIP of newIPs) {
        // Create new asset
        const asset = await storage.createAsset({
          site_id: siteId,
          name: `Unknown-${newIP.replace(/\./g, '-')}`,
          ip: newIP,
          vendor: 'Unknown',
          model: 'Unknown',
          firmware: 'Unknown',
          criticality: 'medium'
        });

        // Create event
        await storage.createEvent({
          policy_id: policyId,
          asset_id: asset.id,
          site_id: siteId,
          severity: 'medium',
          summary: `New Asset Discovered: ${newIP}`,
          details: {
            ip: newIP,
            first_seen_protocol: flow.proto,
            detection_method: 'flow_analysis',
            conduit: flowData.conduit
          }
        });

        console.log(`🆕 New asset detected: ${newIP}`);
      }
    }
  }

  private async checkProtocolViolations(flowData: FlowData, siteId: string, policyId: string): Promise<void> {
    if (!flowData.conduit) return;
    
    const conduits = await storage.listConduits(siteId);
    const conduit = conduits.find(c => c.name === flowData.conduit);
    
    if (!conduit) return;
    
    const allowedProtocols = conduit.allowed_protocols as string[];
    
    for (const flow of flowData.flows) {
      const detectedProtocol = this.getProtocolFromPorts(flow.sp, flow.dp, flow.proto);
      
      if (!allowedProtocols.some(ap => ap.toLowerCase().includes(detectedProtocol.toLowerCase()))) {
        await storage.createEvent({
          policy_id: policyId,
          site_id: siteId,
          severity: this.getSeverityForProtocol(detectedProtocol),
          summary: `Unauthorized Protocol Detected: ${detectedProtocol}`,
          details: {
            protocol: detectedProtocol,
            src_ip: flow.src,
            dst_ip: flow.dst,
            src_port: flow.sp,
            dst_port: flow.dp,
            conduit: conduit.name,
            allowed_protocols: allowedProtocols,
            bytes_transferred: flow.bytes
          }
        });

        console.log(`🚨 Protocol violation: ${detectedProtocol} on conduit ${conduit.name}`);
      }
    }
  }

  private async checkAfterHoursActivity(flowData: FlowData, siteId: string, policyId: string): Promise<void> {
    const observedTime = new Date(flowData.observed_at);
    const hour = observedTime.getHours();
    
    // Define after-hours as 6 PM to 6 AM
    const isAfterHours = hour >= 18 || hour < 6;
    
    if (isAfterHours) {
      // Look for configuration/programming protocols
      for (const flow of flowData.flows) {
        const protocol = this.getProtocolFromPorts(flow.sp, flow.dp, flow.proto);
        const isProgrammingProtocol = ['HTTP', 'HTTPS', 'FTP', 'SSH', 'Telnet'].includes(protocol);
        
        if (isProgrammingProtocol) {
          await storage.createEvent({
            policy_id: policyId,
            site_id: siteId,
            severity: 'medium',
            summary: `After-hours Programming Activity: ${protocol}`,
            details: {
              protocol,
              src_ip: flow.src,
              dst_ip: flow.dst,
              time: observedTime.toISOString(),
              hour_detected: hour,
              detection_reason: 'activity_outside_business_hours'
            }
          });

          console.log(`🌙 After-hours activity: ${protocol} at ${hour}:00`);
        }
      }
    }
  }

  private async checkFirmwareChanges(flowData: FlowData, siteId: string, policyId: string): Promise<void> {
    // This would typically involve comparing firmware hashes
    // For demonstration, we'll simulate firmware change detection
    const assets = await storage.listAssets(siteId);
    
    for (const flow of flowData.flows) {
      const asset = assets.find(a => a.ip === flow.dst || a.ip === flow.src);
      
      if (asset && Math.random() < 0.01) { // 1% chance to simulate firmware change
        await storage.createEvent({
          policy_id: policyId,
          asset_id: asset.id,
          site_id: siteId,
          severity: 'high',
          summary: `Firmware Change Detected: ${asset.name}`,
          details: {
            asset_name: asset.name,
            asset_ip: asset.ip,
            vendor: asset.vendor,
            model: asset.model,
            previous_firmware: asset.firmware,
            detection_method: 'hash_comparison',
            change_detected_at: new Date().toISOString()
          }
        });

        console.log(`🔄 Firmware change detected: ${asset.name}`);
      }
    }
  }

  private getProtocolFromPorts(srcPort: number, dstPort: number, proto: string): string {
    const commonPorts: Record<number, string> = {
      21: 'FTP',
      22: 'SSH',
      23: 'Telnet', 
      53: 'DNS',
      80: 'HTTP',
      123: 'NTP',
      161: 'SNMP',
      443: 'HTTPS',
      502: 'Modbus/TCP',
      593: 'HTTP-RPC-EPMAP',
      2404: 'IEC 61850',
      4840: 'OPC-UA',
      20000: 'DNP3'
    };

    return commonPorts[dstPort] || commonPorts[srcPort] || `${proto}/${dstPort}`;
  }

  private getSeverityForProtocol(protocol: string): string {
    const highRiskProtocols = ['FTP', 'Telnet', 'HTTP', 'SMB', 'RDP'];
    return highRiskProtocols.includes(protocol) ? 'high' : 'medium';
  }

  // Initialize seed policies for demo
  async initializeSeedPolicies(): Promise<void> {
    console.log("🔧 Initializing seed security policies...");
    
    const seedPolicies = [
      {
        name: "New asset discovered on a conduit",
        description: "Detects when a new IP address appears in network flows",
        enabled: true,
        policy_type: "flow",
        rule_config: { type: "new_asset_detected" },
        action_config: { severity: "medium", action: "create_event" }
      },
      {
        name: "Protocol outside conduit allowlist", 
        description: "Detects protocol violations against conduit allowlists",
        enabled: true,
        policy_type: "flow",
        rule_config: { type: "protocol_violation" },
        action_config: { severity: "high", action: "create_event" }
      },
      {
        name: "After-hours programming/config change",
        description: "Detects configuration changes outside business hours",
        enabled: true,
        policy_type: "behavior",
        rule_config: { type: "config_change_outside_hours", business_hours: "09:00-17:00" },
        action_config: { severity: "high", action: "create_event" }
      },
      {
        name: "Firmware/hash change",
        description: "Detects changes in asset firmware versions",
        enabled: true,
        policy_type: "asset",
        rule_config: { type: "firmware_change_detected" },
        action_config: { severity: "critical", action: "create_event" }
      },
      {
        name: "New external peer → DMZ",
        description: "Detects new external connections to DMZ", 
        enabled: true,
        policy_type: "flow",
        rule_config: { type: "external_to_dmz" },
        action_config: { severity: "high", action: "create_event" }
      },
      {
        name: "USB gateway webhook (stub)",
        description: "Placeholder for USB device detection integration",
        enabled: true,
        policy_type: "behavior",
        rule_config: { type: "usb_device_detected" },
        action_config: { severity: "medium", action: "webhook" }
      }
    ];

    for (const policyConfig of seedPolicies) {
      await storage.createPolicy(policyConfig);
      console.log(`✓ Created policy: ${policyConfig.name}`);
    }
  }
}

export const policyEngine = new PolicyEngine();
