import { storage } from "./storage";
import nodemailer from "nodemailer";

export interface JobHealthMetrics {
  jobName: string;
  startTime: Date;
  endTime?: Date;
  success: boolean;
  error?: string;
  durationMs?: number;
}

class JobHealthTracker {
  private jobs = new Map<string, Date>(); // Track running jobs

  async startJob(jobName: string): Promise<Date> {
    const startTime = new Date();
    this.jobs.set(jobName, startTime);
    
    try {
      // Update or create job health record
      const existing = await storage.getJobHealth(jobName);
      if (existing) {
        await storage.updateJobHealth(jobName, {
          last_run: startTime,
          status: 'running'
        });
      } else {
        await storage.createJobHealth({
          job_name: jobName,
          last_run: startTime,
          status: 'running'
        });
      }
    } catch (error) {
      console.error(`Failed to update job health for ${jobName}:`, error);
    }
    
    return startTime;
  }

  async completeJob(jobName: string, success: boolean, error?: string): Promise<void> {
    const startTime = this.jobs.get(jobName);
    const endTime = new Date();
    const durationMs = startTime ? endTime.getTime() - startTime.getTime() : 0;

    this.jobs.delete(jobName);

    try {
      const existing = await storage.getJobHealth(jobName);
      if (!existing) return;

      const updates: any = {
        last_run: endTime,
        run_count: existing.run_count + 1,
        status: success ? 'success' : 'failed'
      };

      if (success) {
        updates.last_success = endTime;
        updates.consecutive_failures = 0;
        updates.alert_sent = false;
        
        // Update average duration
        const newAvg = existing.average_duration_ms === 0 
          ? durationMs 
          : (existing.average_duration_ms + durationMs) / 2;
        updates.average_duration_ms = Math.round(newAvg);
      } else {
        updates.last_failure = endTime;
        updates.failure_count = existing.failure_count + 1;
        updates.consecutive_failures = existing.consecutive_failures + 1;
      }

      await storage.updateJobHealth(jobName, updates);

      // Check for alerting conditions
      await this.checkAlertConditions(jobName, existing, updates, durationMs);

    } catch (error) {
      console.error(`Failed to complete job health tracking for ${jobName}:`, error);
    }
  }

  private async checkAlertConditions(
    jobName: string, 
    existing: any, 
    updates: any, 
    durationMs: number
  ): Promise<void> {
    const shouldAlert = 
      updates.consecutive_failures >= 2 || // 2+ consecutive failures
      durationMs > existing.max_duration_threshold_ms; // Duration exceeded

    if (shouldAlert && !existing.alert_sent) {
      await this.sendAlert(jobName, updates, durationMs, existing.max_duration_threshold_ms);
      await storage.updateJobHealth(jobName, {
        alert_sent: true,
        last_alert: new Date()
      });
    }
  }

  private async sendAlert(
    jobName: string, 
    metrics: any, 
    durationMs: number, 
    thresholdMs: number
  ): Promise<void> {
    try {
      const reason = metrics.consecutive_failures >= 2 
        ? `${metrics.consecutive_failures} consecutive failures`
        : `duration ${Math.round(durationMs/1000)}s exceeded threshold ${Math.round(thresholdMs/1000)}s`;

      const subject = `🚨 Job Health Alert: ${jobName}`;
      const body = `
Job: ${jobName}
Alert Reason: ${reason}
Status: ${metrics.status}
Last Success: ${metrics.last_success || 'Never'}
Failure Count: ${metrics.failure_count}
Run Count: ${metrics.run_count}

System: GEPZafiro OT Cybersecurity Program
Time: ${new Date().toISOString()}
      `;

      // Email alert (if configured)
      await this.sendEmailAlert(subject, body);
      
      // SIEM alert (webhook)
      await this.sendSiemAlert(jobName, metrics, reason);

      console.warn(`🚨 Job Health Alert sent for ${jobName}: ${reason}`);
    } catch (error) {
      console.error(`Failed to send alert for ${jobName}:`, error);
    }
  }

  private async sendEmailAlert(subject: string, body: string): Promise<void> {
    // Use environment variables for email configuration
    const emailConfig = {
      host: process.env.SMTP_HOST || 'localhost',
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_SECURE === 'true',
      auth: process.env.SMTP_USER ? {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      } : undefined
    };

    if (!emailConfig.auth) {
      console.log('Email alert skipped - no SMTP configuration');
      return;
    }

    const transporter = nodemailer.createTransport(emailConfig);
    
    await transporter.sendMail({
      from: process.env.SMTP_FROM || 'otcsms@company.com',
      to: process.env.ALERT_EMAIL || 'admin@company.com',
      subject,
      text: body
    });
  }

  private async sendSiemAlert(jobName: string, metrics: any, reason: string): Promise<void> {
    const webhook = process.env.SIEM_WEBHOOK_URL;
    if (!webhook) {
      console.log('SIEM alert skipped - no webhook configured');
      return;
    }

    try {
      await fetch(webhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          timestamp: new Date().toISOString(),
          level: 'warning',
          source: 'otcsms-job-health',
          job_name: jobName,
          alert_reason: reason,
          metrics: metrics
        })
      });
    } catch (error) {
      console.error('Failed to send SIEM alert:', error);
    }
  }

  async checkStalledJobs(): Promise<void> {
    // Check for jobs that have been running too long
    const runningJobs = await storage.listJobHealthByStatus('running');
    const now = new Date();

    for (const job of runningJobs) {
      if (!job.last_run) continue;

      const runningSince = now.getTime() - job.last_run.getTime();
      if (runningSince > job.max_duration_threshold_ms * 2) { // 2x threshold = stalled
        await storage.updateJobHealth(job.job_name, {
          status: 'stalled'
        });
        
        await this.sendAlert(job.job_name, {
          ...job,
          status: 'stalled',
          consecutive_failures: job.consecutive_failures + 1
        }, runningSince, job.max_duration_threshold_ms);
      }
    }
  }
}

export const jobHealthTracker = new JobHealthTracker();