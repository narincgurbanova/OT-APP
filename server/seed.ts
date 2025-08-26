import { storage, db } from "./storage";
import { hashPassword } from "./auth";
import { policyEngine } from "./policy-engine";
import * as schema from "../shared/schema";
import { eq, or } from "drizzle-orm";

export async function seedDatabase() {
  console.log("🌱 Starting database seeding...");

  try {
    // 1. Create demo users with proper password hashing
    console.log("Creating demo users...");
    
    const users = [
      {
        username: "admin",
        name: "System Administrator", 
        email: "admin@local",
        password: "Admin!123",
        role: "admin"
      },
      {
        username: "engineer",
        name: "Security Engineer",
        email: "engineer@local", 
        password: "Engineer!123",
        role: "engineer"
      },
      {
        username: "analyst",
        name: "Security Analyst",
        email: "analyst@local",
        password: "Analyst!123", 
        role: "analyst"
      },
      {
        username: "viewer",
        name: "Security Viewer",
        email: "viewer@local",
        password: "Viewer!123",
        role: "viewer"
      }
    ];

    for (const userData of users) {
      const hashedPassword = await hashPassword(userData.password);
      
      // Upsert user to make seed idempotent
      const existingUser = await db.select().from(schema.users)
        .where(or(
          eq(schema.users.username, userData.username.toLowerCase()),
          eq(schema.users.email, userData.email.toLowerCase())
        ))
        .limit(1);
      
      if (existingUser.length === 0) {
        await storage.createUser({
          username: userData.username.toLowerCase(),
          name: userData.name,
          email: userData.email.toLowerCase(),
          password_hash: hashedPassword,
          role: userData.role,
          active: true
        });
        console.log(`✓ Created user: ${userData.username}`);
      } else {
        console.log(`✓ User already exists: ${userData.username}`);
      }
    }

    // 2. Create sites
    console.log("Creating sites...");
    const serpentinaSite = await storage.createSite({
      name: "Serpentina FPSO",
      slug: "serpentina-fpso",
      description: "Offshore floating production storage and offloading unit",
      location: "Equatorial Guinea - Block O",
      timezone: "Africa/Malabo"
    });
    
    const jadeSite = await storage.createSite({
      name: "Jade Offshore Facility", 
      slug: "jade-offshore",
      description: "Offshore processing and export terminal",
      location: "Equatorial Guinea - Jade Terminal",
      timezone: "Africa/Malabo"
    });
    
    console.log(`✓ Created sites: ${serpentinaSite.name}, ${jadeSite.name}`);

    // 3. Create zones for each site
    console.log("Creating zones...");
    const zones = [];
    
    for (const site of [serpentinaSite, jadeSite]) {
      const zoneConfigs = [
        { name: "L2", description: "Level 2 - Control Zone", sl_target: "SL-2" },
        { name: "L3", description: "Level 3 - Supervisory Zone", sl_target: "SL-2" },
        { name: "DMZ", description: "Demilitarized Zone", sl_target: "SL-2" }
      ];
      
      for (const zoneConfig of zoneConfigs) {
        const zone = await storage.createZone({
          site_id: site.id,
          name: zoneConfig.name,
          description: zoneConfig.description,
          sl_target: zoneConfig.sl_target
        });
        zones.push({ ...zone, site_name: site.name });
        console.log(`✓ Created zone: ${site.name} -> ${zone.name}`);
      }
    }

    // 4. Create conduits with protocol allowlists
    console.log("Creating conduits...");
    
    for (const site of [serpentinaSite, jadeSite]) {
      const siteZones = zones.filter(z => z.site_id === site.id);
      const l3Zone = siteZones.find(z => z.name === "L3");
      const l2Zone = siteZones.find(z => z.name === "L2");
      const dmzZone = siteZones.find(z => z.name === "DMZ");
      
      if (l3Zone && dmzZone) {
        await storage.createConduit({
          site_id: site.id,
          name: "L3-DMZ",
          src_zone_id: l3Zone.id,
          dst_zone_id: dmzZone.id,
          allowed_protocols: ["Modbus/TCP", "OPC-UA", "HTTPS", "DNS", "NTP"]
        });
        console.log(`✓ Created conduit: ${site.name} L3-DMZ`);
      }
      
      if (dmzZone && l2Zone) {
        await storage.createConduit({
          site_id: site.id,
          name: "DMZ-L2", 
          src_zone_id: dmzZone.id,
          dst_zone_id: l2Zone.id,
          allowed_protocols: ["Modbus/TCP", "OPC-UA"]
        });
        console.log(`✓ Created conduit: ${site.name} DMZ-L2`);
      }
    }

    // 5. Create assets
    console.log("Creating assets...");
    const assetData = [
      // Serpentina assets
      { site: serpentinaSite.name, name: "PLC-1", ip: "10.12.2.10", vendor: "Siemens", model: "S7-1500", firmware: "2.9", criticality: "critical", zone: "L2", tags: ["PLC", "Control"] },
      { site: serpentinaSite.name, name: "HMI-1", ip: "10.12.2.20", vendor: "Siemens", model: "WinCC 7.5", firmware: "7.5", criticality: "high", zone: "L2", tags: ["HMI", "Operations"] },
      { site: serpentinaSite.name, name: "ENG-WS-1", ip: "10.12.3.50", vendor: "Microsoft", model: "Windows 10", firmware: "22H2", criticality: "medium", zone: "L3", tags: ["Engineering", "Admin"] },
      { site: serpentinaSite.name, name: "Historian-1", ip: "10.12.3.30", vendor: "OSIsoft", model: "PI", firmware: "3.6", criticality: "high", zone: "L3", tags: ["Historian", "Data"] },
      { site: serpentinaSite.name, name: "DMZ-GW-1", ip: "10.12.35.10", vendor: "Canonical", model: "Ubuntu Server", firmware: "20.04", criticality: "medium", zone: "DMZ", tags: ["Gateway", "Web"] },
      // Jade assets  
      { site: jadeSite.name, name: "PLC-1", ip: "10.22.2.10", vendor: "Rockwell", model: "ControlLogix", firmware: "33.011", criticality: "critical", zone: "L2", tags: ["PLC", "Control"] },
      { site: jadeSite.name, name: "HMI-1", ip: "10.22.2.20", vendor: "Rockwell", model: "FactoryTalk View SE", firmware: "12.0", criticality: "high", zone: "L2", tags: ["HMI", "Operations"] },
      { site: jadeSite.name, name: "ENG-WS-1", ip: "10.22.3.50", vendor: "Microsoft", model: "Windows 10", firmware: "22H2", criticality: "medium", zone: "L3", tags: ["Engineering", "Admin"] },
      { site: jadeSite.name, name: "Historian-1", ip: "10.22.3.30", vendor: "OSIsoft", model: "PI", firmware: "3.6", criticality: "high", zone: "L3", tags: ["Historian", "Data"] },
      { site: jadeSite.name, name: "DMZ-GW-1", ip: "10.22.35.10", vendor: "Canonical", model: "Ubuntu Server", firmware: "20.04", criticality: "medium", zone: "DMZ", tags: ["Gateway", "Web"] }
    ];

    for (const assetInfo of assetData) {
      const site = assetInfo.site === serpentinaSite.name ? serpentinaSite : jadeSite;
      const zone = zones.find(z => z.site_id === site.id && z.name === assetInfo.zone);
      
      await storage.createAsset({
        site_id: site.id,
        zone_id: zone?.id,
        name: assetInfo.name,
        ip: assetInfo.ip,
        vendor: assetInfo.vendor,
        model: assetInfo.model,
        firmware: assetInfo.firmware,
        criticality: assetInfo.criticality,
        tags: assetInfo.tags
      });
      console.log(`✓ Created asset: ${assetInfo.site} -> ${assetInfo.name}`);
    }

    // 6. Create frameworks
    console.log("Creating compliance frameworks...");
    const frameworks = [
      { name: "IEC 62443", code: "IEC62443", slug: "iec-62443", description: "Industrial cybersecurity framework", version: "4.0" },
      { name: "NIST CSF", code: "NISTCSF", slug: "nist-csf", description: "NIST Cybersecurity Framework", version: "2.0" },
      { name: "ISO 27019", code: "ISO27019", slug: "iso-27019", description: "Energy utility information security", version: "2017" },
      { name: "Dubai DESC ISR", code: "DESCISR", slug: "desc-isr", description: "Dubai Electricity & Water Authority Information Security Requirements", version: "2023" }
    ];

    for (const frameworkInfo of frameworks) {
      await storage.createFramework(frameworkInfo);
      console.log(`✓ Created framework: ${frameworkInfo.name}`);
    }

    // 7. Create sample risks 
    console.log("Creating risk scenarios...");
    const adminUser = await storage.getUserByUsername("admin");
    const engineerUser = await storage.getUserByUsername("engineer");
    
    if (adminUser && engineerUser) {
      const riskData = [
        { 
          site: serpentinaSite.name, 
          scenario: "Unauthorized PLC programming via engineering station", 
          likelihood: 3, 
          impact: 4, 
          sl_target: "SL-2", 
          treatment: "mitigate",
          owner: engineerUser.id,
          next_review_at: new Date("2025-09-30")
        },
        { 
          site: serpentinaSite.name, 
          scenario: "Ransomware lateral movement into DMZ", 
          likelihood: 2, 
          impact: 5, 
          sl_target: "SL-2", 
          treatment: "mitigate",
          owner: adminUser.id,
          next_review_at: new Date("2025-10-15") 
        },
        { 
          site: jadeSite.name, 
          scenario: "Unauthorised vendor remote access", 
          likelihood: 2, 
          impact: 4, 
          sl_target: "SL-2", 
          treatment: "mitigate",
          owner: engineerUser.id,
          next_review_at: new Date("2025-09-25")
        }
      ];

      for (const riskInfo of riskData) {
        const site = riskInfo.site === serpentinaSite.name ? serpentinaSite : jadeSite;
        const riskScore = riskInfo.likelihood * riskInfo.impact;
        
        await storage.createRisk({
          site_id: site.id,
          scenario: riskInfo.scenario,
          likelihood: riskInfo.likelihood,
          impact: riskInfo.impact,
          risk_score: riskScore,
          sl_target: riskInfo.sl_target,
          treatment: riskInfo.treatment,
          owner: riskInfo.owner,
          next_review_at: riskInfo.next_review_at
        });
        console.log(`✓ Created risk: ${riskInfo.scenario} (Score: ${riskScore})`);
      }
    }

    // 8. Enable seed policies
    console.log("Setting up security policies...");
    await policyEngine.initializeSeedPolicies();
    console.log("✓ Enabled seed security policies");

    // 9. Create initial KPI snapshot
    console.log("Creating initial KPI snapshots...");
    for (const site of [serpentinaSite, jadeSite]) {
      const kpiCounts = await storage.getKpiCounts(site.id);
      await storage.createKpiSnapshot({
        site_id: site.id,
        total_assets: kpiCounts.totalAssets,
        critical_assets: kpiCounts.criticalAssets,
        open_risks: kpiCounts.openRisks,
        high_risks: kpiCounts.highRisks,
        open_incidents: kpiCounts.openIncidents,
        avg_risk_score: 12.5, // Will be calculated properly in background jobs
        events_24h: kpiCounts.events24h
      });
      console.log(`✓ Created KPI snapshot for ${site.name}`);
    }

    console.log("🎉 Database seeding completed successfully!");
    console.log("\n📋 Demo Credentials:");
    console.log("Admin: admin@local / Admin!123");
    console.log("Engineer: engineer@local / Engineer!123"); 
    console.log("Analyst: analyst@local / Analyst!123");
    console.log("Viewer: viewer@local / Viewer!123");
    console.log("\n🏭 Sites Created:");
    console.log("- Serpentina FPSO (Africa/Malabo timezone)");
    console.log("- Jade Offshore Facility (Africa/Malabo timezone)");
    console.log("\n🔒 Security policies enabled and ready for flow ingestion");

  } catch (error) {
    console.error("❌ Seeding failed:", error);
    throw error;
  }
}

// Run seeding if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  seedDatabase().catch(console.error);
}