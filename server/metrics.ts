import { Request, Response } from 'express';
import { storage } from './storage';
import { db } from './storage';
import { register, Gauge, Histogram, Counter } from 'prom-client';

// Prometheus metrics
const totalAssets = new Gauge({
  name: 'otcsms_total_assets',
  help: 'Total number of assets in the system',
  labelNames: ['site_id', 'criticality']
});

const totalRisks = new Gauge({
  name: 'otcsms_total_risks',
  help: 'Total number of risks in the system',
  labelNames: ['site_id', 'severity']
});

const totalIncidents = new Gauge({
  name: 'otcsms_total_incidents',
  help: 'Total number of incidents in the system',
  labelNames: ['site_id', 'status']
});

const totalEvents = new Gauge({
  name: 'otcsms_total_events',
  help: 'Total number of security events',
  labelNames: ['site_id', 'severity', 'acknowledged']
});

const complianceScore = new Gauge({
  name: 'otcsms_compliance_score',
  help: 'Compliance framework scores',
  labelNames: ['framework_code', 'site_id']
});

const jobDuration = new Histogram({
  name: 'otcsms_job_duration_seconds',
  help: 'Job execution duration in seconds',
  labelNames: ['job_name', 'status'],
  buckets: [0.1, 0.5, 1, 5, 10, 30, 60, 300, 900, 3600] // Up to 1 hour
});

const jobCount = new Counter({
  name: 'otcsms_jobs_total',
  help: 'Total number of job executions',
  labelNames: ['job_name', 'status']
});

const backupStatus = new Gauge({
  name: 'otcsms_backup_status',
  help: 'Backup system status (1 = success, 0 = failure)',
  labelNames: ['backup_type']
});

const systemHealth = new Gauge({
  name: 'otcsms_system_health',
  help: 'Overall system health score (0-100)',
  labelNames: ['component']
});

const auditLogCount = new Gauge({
  name: 'otcsms_audit_logs_total',
  help: 'Total number of audit log entries',
  labelNames: ['action_type']
});

const networkFlowCount = new Gauge({
  name: 'otcsms_network_flows_total',
  help: 'Total number of network flows processed',
  labelNames: ['site_id', 'protocol']
});

// Collect metrics from database
async function collectMetrics(): Promise<void> {
  try {
    // Reset all metrics first
    register.resetMetrics();

    const sites = await storage.listSites();

    for (const site of sites) {
      // Asset metrics
      const assets = await storage.listAssets(site.id);
      const assetsByCriticality = assets.reduce((acc, asset) => {
        acc[asset.criticality] = (acc[asset.criticality] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      Object.entries(assetsByCriticality).forEach(([criticality, count]) => {
        totalAssets.set({ site_id: site.id, criticality }, count);
      });

      // Risk metrics
      const risks = await storage.listRisks(site.id);
      const risksBySeverity = risks.reduce((acc, risk) => {
        const severity = risk.risk_score >= 15 ? 'high' : risk.risk_score >= 10 ? 'medium' : 'low';
        acc[severity] = (acc[severity] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      Object.entries(risksBySeverity).forEach(([severity, count]) => {
        totalRisks.set({ site_id: site.id, severity }, count);
      });

      // Incident metrics
      const incidents = await storage.listIncidents(site.id);
      const incidentsByStatus = incidents.reduce((acc, incident) => {
        acc[incident.status] = (acc[incident.status] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      Object.entries(incidentsByStatus).forEach(([status, count]) => {
        totalIncidents.set({ site_id: site.id, status }, count);
      });

      // Event metrics
      const events = await storage.listEvents(site.id, 1000);
      const eventsBySeverity = events.reduce((acc, event) => {
        const key = `${event.severity}_${event.acknowledged}`;
        acc[key] = (acc[key] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      Object.entries(eventsBySeverity).forEach(([key, count]) => {
        const [severity, acknowledged] = key.split('_');
        totalEvents.set({ site_id: site.id, severity, acknowledged }, count);
      });

      // Network flow metrics (simplified)
      const networkFlows = await storage.listNetworkFlows(site.id, 1000);
      const flowsByProtocol = networkFlows.reduce((acc, flow) => {
        acc[flow.protocol] = (acc[flow.protocol] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      Object.entries(flowsByProtocol).forEach(([protocol, count]) => {
        networkFlowCount.set({ site_id: site.id, protocol }, count);
      });
    }

    // Compliance metrics
    const frameworks = await storage.listFrameworks();
    for (const framework of frameworks) {
      const controls = await storage.listControls(framework.id);
      const implemented = controls.filter(c => c.status === 'implemented').length;
      const score = controls.length > 0 ? (implemented / controls.length) * 100 : 0;

      for (const site of sites) {
        complianceScore.set({ framework_code: framework.code, site_id: site.id }, score);
      }
    }

    // System health metrics
    const totalAssetsCount = await db.$count(schema.assets);
    const totalUsersCount = await db.$count(schema.users);
    const healthScore = Math.min(100, (totalAssetsCount + totalUsersCount) * 2); // Simplified health calculation

    systemHealth.set({ component: 'database' }, healthScore);
    systemHealth.set({ component: 'application' }, 100); // Simplified - if we're running, we're healthy

    // Audit log metrics (last 24 hours)
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recentAuditLogs = await storage.getAuditLogsByDateRange(oneDayAgo, new Date());
    const auditLogsByAction = recentAuditLogs.reduce((acc, log) => {
      acc[log.action] = (acc[log.action] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    Object.entries(auditLogsByAction).forEach(([actionType, count]) => {
      auditLogCount.set({ action_type: actionType }, count);
    });

    console.log('📊 Metrics collected successfully');
  } catch (error) {
    console.error('Failed to collect metrics:', error);
  }
}

// Prometheus metrics endpoint handler
export async function handleMetrics(req: Request, res: Response): Promise<void> {
  try {
    // Collect fresh metrics
    await collectMetrics();
    
    // Return Prometheus format
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
  } catch (error) {
    console.error('Error generating metrics:', error);
    res.status(500).json({ error: 'Failed to generate metrics' });
  }
}

// Record job metrics (called from job system)
export function recordJobMetrics(jobName: string, startTime: Date, endTime: Date, success: boolean): void {
  const durationSeconds = (endTime.getTime() - startTime.getTime()) / 1000;
  const status = success ? 'success' : 'failure';

  jobDuration.observe({ job_name: jobName, status }, durationSeconds);
  jobCount.inc({ job_name: jobName, status });
}

// Record backup metrics
export function recordBackupMetrics(backupType: string, success: boolean): void {
  backupStatus.set({ backup_type: backupType }, success ? 1 : 0);
}

// Initialize metrics collection
export function initializeMetrics(): void {
  console.log('📊 Initializing Prometheus metrics...');
  
  // Collect initial metrics
  collectMetrics();
  
  // Schedule metrics collection every 5 minutes
  setInterval(() => {
    collectMetrics();
  }, 5 * 60 * 1000);
}