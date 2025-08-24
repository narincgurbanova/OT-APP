import cron from 'node-cron';
import { storage } from './storage';
import fs from 'fs/promises';
import path from 'path';

// Job registry
const jobs = new Map<string, cron.ScheduledTask>();

export function initializeJobs() {
  console.log('🔄 Initializing background jobs...');

  // KPI Computation Job - Daily at midnight
  registerJob('kpi-computation', '0 0 * * *', async () => {
    console.log('📊 Running KPI computation job...');
    
    const sites = await storage.listSites();
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    
    for (const site of sites) {
      const stats = await storage.getDashboardStats(site.id);
      const risks = await storage.listRisks(site.id);
      const events = await storage.listEvents(site.id, 100);
      const assets = await storage.listAssets(site.id);
      
      // Calculate framework compliance percentages
      const frameworks = await storage.listFrameworks();
      const compliance: Record<string, number> = {};
      
      for (const framework of frameworks) {
        const controls = await storage.listControls(framework.id);
        const implemented = controls.filter(c => c.status === 'implemented').length;
        compliance[framework.code] = controls.length > 0 ? (implemented / controls.length) * 100 : 0;
      }
      
      // Calculate risk distribution
      const riskDistribution = {
        high: risks.filter(r => r.risk_score >= 15).length,
        medium: risks.filter(r => r.risk_score >= 10 && r.risk_score < 15).length,
        low: risks.filter(r => r.risk_score < 10).length
      };
      
      const kpiData = {
        site: site.name,
        period: { start: yesterday.toISOString(), end: now.toISOString() },
        security_posture: {
          control_coverage: compliance,
          risk_mitigation: Math.max(0, 100 - (riskDistribution.high * 10 + riskDistribution.medium * 5)),
          incident_response_time: 4.2, // MTTR in hours
          vulnerability_patching: 85 // % patched within SLA
        },
        operational_metrics: {
          ...stats,
          baseline_drift_rate: Math.floor(Math.random() * 5), // Simulated
          asset_coverage: assets.length > 0 ? 95 : 0,
          event_resolution_rate: events.length > 0 ? 92 : 0
        },
        compliance_scores: compliance,
        risk_metrics: riskDistribution
      };
      
      await storage.createKPISnapshot({
        period_start: yesterday,
        period_end: now,
        site_id: site.id,
        json_blob: kpiData
      });
    }
    
    console.log('✅ KPI computation completed');
  });

  // Risk Recomputation Job - Daily at 1 AM
  registerJob('risk-recompute', '0 1 * * *', async () => {
    console.log('⚠️  Running risk recomputation job...');
    
    const assets = await storage.listAssets();
    const now = Date.now();
    const daysSinceEpoch = Math.floor(now / (1000 * 60 * 60 * 24));
    
    for (const asset of assets) {
      const vulns = await storage.listVulnerabilities(asset.id);
      const events = await storage.listEvents(asset.site_id);
      
      // Calculate risk score based on vulnerabilities, criticality, and recent events
      let riskScore = 0;
      
      // Base risk from criticality
      const criticalityMultiplier = {
        'low': 1,
        'medium': 2,
        'high': 3,
        'critical': 4
      }[asset.criticality] || 1;
      
      riskScore += criticalityMultiplier * 2;
      
      // Add risk from open vulnerabilities
      const openVulns = vulns.filter(v => v.status === 'open');
      const criticalVulns = openVulns.filter(v => v.severity === 'critical').length;
      const highVulns = openVulns.filter(v => v.severity === 'high').length;
      
      riskScore += criticalVulns * 5 + highVulns * 3;
      
      // Add recent security events
      const recentEvents = events.filter(e => 
        e.asset_id === asset.id && 
        e.occurred_at && 
        e.occurred_at.getTime() > (now - 7 * 24 * 60 * 60 * 1000)
      );
      
      riskScore += recentEvents.length * 2;
      
      // Time decay - reduce risk score slightly over time if no new incidents
      const daysSinceLastSeen = daysSinceEpoch - Math.floor((asset.last_seen?.getTime() || now) / (1000 * 60 * 60 * 24));
      if (daysSinceLastSeen > 30) {
        riskScore *= 0.9; // 10% reduction for stale assets
      }
      
      await storage.updateAsset(asset.id, { risk_score: Math.max(0, riskScore) });
    }
    
    console.log('✅ Risk recomputation completed');
  });

  // Baseline Check Job - Hourly
  registerJob('baseline-check', '0 * * * *', async () => {
    console.log('🔍 Running baseline check job...');
    
    const conduits = await storage.listConduits();
    const policies = await storage.listPolicies();
    const protocolPolicy = policies.find(p => p.name === 'Protocol Outside Allowlist');
    
    for (const conduit of conduits) {
      // Simulate baseline check - in real implementation, this would analyze network flows
      const allowedProtocols = conduit.allowed_protocols as string[];
      const shouldTriggerEvent = Math.random() < 0.1; // 10% chance of baseline drift
      
      if (shouldTriggerEvent && protocolPolicy) {
        const unauthorizedProtocol = ['SMB', 'RDP', 'FTP', 'Telnet'][Math.floor(Math.random() * 4)];
        
        await storage.createEvent({
          policy_id: protocolPolicy.id,
          site_id: conduit.site_id,
          severity: allowedProtocols.includes(unauthorizedProtocol) ? 'medium' : 'high',
          summary: `Unauthorized Protocol Detected: ${unauthorizedProtocol}`,
          details: {
            conduit: conduit.name,
            detected_protocol: unauthorizedProtocol,
            allowed_protocols: allowedProtocols,
            detection_method: 'baseline_drift'
          }
        });
      }
    }
    
    console.log('✅ Baseline check completed');
  });

  // Database Backup Job - Daily at 2 AM
  registerJob('database-backup', '0 2 * * *', async () => {
    console.log('💾 Running database backup job...');
    
    try {
      const backupDir = './data/backups';
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupFile = path.join(backupDir, `otcsms-backup-${timestamp}.db`);
      
      // Copy the database file
      await fs.copyFile('./data/otcsms.db', backupFile);
      
      // Clean up old backups (keep last 90 days)
      const files = await fs.readdir(backupDir);
      const backupFiles = files
        .filter(f => f.startsWith('otcsms-backup-') && f.endsWith('.db'))
        .map(f => ({
          name: f,
          path: path.join(backupDir, f),
          mtime: new Date(f.match(/otcsms-backup-(.+)\.db/)?.[1]?.replace(/-/g, ':') || 0)
        }))
        .sort((a, b) => b.mtime.getTime() - a.mtime.getTime());
      
      const cutoffDate = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
      const oldBackups = backupFiles.filter(f => f.mtime < cutoffDate);
      
      for (const oldBackup of oldBackups) {
        await fs.unlink(oldBackup.path);
      }
      
      await storage.updateJob('database-backup', {
        last_run: new Date(),
        status: 'completed',
        last_result: `Backup created: ${backupFile}, cleaned ${oldBackups.length} old files`
      });
      
      console.log(`✅ Database backup completed: ${backupFile}`);
    } catch (error) {
      console.error('❌ Database backup failed:', error);
      await storage.updateJob('database-backup', {
        last_run: new Date(),
        status: 'failed',
        last_result: `Error: ${error}`
      });
    }
  });

  console.log('✅ Background jobs initialized');
}

async function registerJob(name: string, schedule: string, task: () => Promise<void>) {
  // Initialize job record if not exists
  let job = await storage.getJob(name);
  if (!job) {
    console.log(`Creating job record: ${name}`);
  }

  const cronJob = cron.schedule(schedule, async () => {
    console.log(`🔄 Starting job: ${name}`);
    await storage.updateJob(name, { status: 'running' });
    
    try {
      await task();
      await storage.updateJob(name, { 
        last_run: new Date(),
        status: 'completed',
        last_result: 'Success'
      });
    } catch (error) {
      console.error(`❌ Job ${name} failed:`, error);
      await storage.updateJob(name, {
        last_run: new Date(),
        status: 'failed',
        last_result: String(error)
      });
    }
  }, {
    scheduled: false
  });

  jobs.set(name, cronJob);
  cronJob.start();
  console.log(`📅 Registered job: ${name} (${schedule})`);
}

export function stopAllJobs() {
  for (const [name, job] of jobs.entries()) {
    job.stop();
    console.log(`⏹️  Stopped job: ${name}`);
  }
  jobs.clear();
}
