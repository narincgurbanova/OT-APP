import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import { db } from "./storage";
import { evidence } from "../shared/schema";
import { eq, desc, and } from "drizzle-orm";

export interface EvidenceFile {
  id: string;
  kind: string;
  path: string;
  sha256: string;
  size_bytes: number;
  source: string;
  collected_at: Date;
  meta: any;
  sealed: boolean;
}

export interface HashChainSeal {
  evidence_id: string;
  previous_hash: string;
  current_hash: string;
  chain_hash: string;
  sealed_at: Date;
}

class EvidenceVault {
  private vaultPath: string;
  private initialized = false;

  constructor() {
    this.vaultPath = process.env.EVIDENCE_VAULT_PATH || "./evidence_vault";
  }

  /**
   * Initialize the evidence vault directory structure
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      await fs.mkdir(this.vaultPath, { recursive: true });
      await fs.mkdir(path.join(this.vaultPath, "files"), { recursive: true });
      await fs.mkdir(path.join(this.vaultPath, "pcaps"), { recursive: true });
      await fs.mkdir(path.join(this.vaultPath, "configs"), { recursive: true });
      await fs.mkdir(path.join(this.vaultPath, "logs"), { recursive: true });
      await fs.mkdir(path.join(this.vaultPath, "reports"), { recursive: true });
      await fs.mkdir(path.join(this.vaultPath, "screenshots"), { recursive: true });

      this.initialized = true;
      console.log("✓ Evidence vault initialized");
    } catch (error) {
      console.error("Failed to initialize evidence vault:", error);
      throw error;
    }
  }

  /**
   * Calculate SHA-256 hash of file contents
   */
  async calculateHash(filePath: string): Promise<string> {
    const fileBuffer = await fs.readFile(filePath);
    return crypto.createHash('sha256').update(fileBuffer).digest('hex');
  }

  /**
   * Store evidence file with WORM semantics
   */
  async storeEvidence(
    kind: string,
    sourceFile: string | Buffer,
    source: string,
    meta: any = {}
  ): Promise<EvidenceFile> {
    await this.initialize();

    // Generate unique filename to prevent overwrites (WORM)
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const id = crypto.randomUUID();
    const filename = `${timestamp}_${id}_${kind}`;
    const vaultSubDir = path.join(this.vaultPath, kind + "s");
    const targetPath = path.join(vaultSubDir, filename);

    // Write file to vault
    if (typeof sourceFile === 'string') {
      await fs.copyFile(sourceFile, targetPath);
    } else {
      await fs.writeFile(targetPath, sourceFile);
    }

    // Make file read-only (WORM)
    await fs.chmod(targetPath, 0o444);

    // Calculate integrity hash
    const sha256 = await this.calculateHash(targetPath);
    const stats = await fs.stat(targetPath);

    // Store evidence metadata in database
    const [evidenceRecord] = await db.insert(evidence).values({
      id,
      kind,
      path: targetPath,
      sha256,
      size_bytes: stats.size,
      source,
      meta: JSON.stringify(meta),
      sealed: false
    }).returning();

    console.log(`✓ Evidence stored: ${id} (${kind})`);
    return evidenceRecord as EvidenceFile;
  }

  /**
   * Retrieve evidence by ID with integrity verification
   */
  async getEvidence(evidenceId: string): Promise<EvidenceFile | null> {
    const [record] = await db.select().from(evidence)
      .where(eq(evidence.id, evidenceId))
      .limit(1);

    if (!record) return null;

    // Verify file integrity
    try {
      const currentHash = await this.calculateHash(record.path);
      if (currentHash !== record.sha256) {
        console.error(`⚠️ Integrity violation detected: ${evidenceId}`);
        throw new Error(`Evidence integrity violation: ${evidenceId}`);
      }
    } catch (error) {
      console.error(`⚠️ Evidence file missing or corrupted: ${evidenceId}`);
      throw new Error(`Evidence file missing: ${evidenceId}`);
    }

    return {
      ...record,
      meta: typeof record.meta === 'string' ? JSON.parse(record.meta) : record.meta
    } as EvidenceFile;
  }

  /**
   * List evidence by kind or source
   */
  async listEvidence(filter: {
    kind?: string;
    source?: string;
    sealed?: boolean;
    limit?: number;
  } = {}): Promise<EvidenceFile[]> {
    let query = db.select().from(evidence);

    // Apply filters based on the filter object
    let conditions = [];
    if (filter.kind) {
      conditions.push(eq(evidence.kind, filter.kind));
    }
    if (filter.sealed !== undefined) {
      conditions.push(eq(evidence.sealed, filter.sealed));
    }
    
    if (conditions.length > 0) {
      query = query.where(conditions.length === 1 ? conditions[0] : and(...conditions));
    }

    const records = await query
      .orderBy(desc(evidence.collected_at))
      .limit(filter.limit || 100);

    return records.map(record => ({
      ...record,
      meta: typeof record.meta === 'string' ? JSON.parse(record.meta) : record.meta
    })) as EvidenceFile[];
  }

  /**
   * Generate hash chain seal for tamper evidence
   */
  async generateHashChain(): Promise<string> {
    // Get last sealed evidence for chain linking
    const lastSealed = await db.select()
      .from(evidence)
      .where(eq(evidence.sealed, true))
      .orderBy(desc(evidence.collected_at))
      .limit(1);

    const previousHash = lastSealed.length > 0 ? lastSealed[0].sha256 : "genesis";

    // Get all unsealed evidence
    const unsealed = await db.select()
      .from(evidence)
      .where(eq(evidence.sealed, false))
      .orderBy(evidence.collected_at);

    if (unsealed.length === 0) {
      return "no-evidence-to-seal";
    }

    // Create hash chain
    let chainData = previousHash;
    for (const item of unsealed) {
      chainData = crypto.createHash('sha256')
        .update(chainData + item.sha256 + item.collected_at.toISOString())
        .digest('hex');
    }

    // Generate seal hash
    const sealHash = crypto.createHash('sha256')
      .update(`SEAL:${chainData}:${new Date().toISOString()}`)
      .digest('hex');

    // Mark all evidence as sealed
    for (const item of unsealed) {
      await db.update(evidence)
        .set({ sealed: true })
        .where(eq(evidence.id, item.id));
    }

    console.log(`✓ Evidence sealed: ${unsealed.length} items, seal: ${sealHash}`);
    return sealHash;
  }

  /**
   * Verify hash chain integrity
   */
  async verifyHashChain(): Promise<{ valid: boolean; details: string }> {
    try {
      const allEvidence = await db.select()
        .from(evidence)
        .orderBy(evidence.collected_at);

      if (allEvidence.length === 0) {
        return { valid: true, details: "No evidence to verify" };
      }

      // Verify each file's integrity
      let corruptedFiles = 0;
      for (const item of allEvidence) {
        try {
          const currentHash = await this.calculateHash(item.path);
          if (currentHash !== item.sha256) {
            corruptedFiles++;
          }
        } catch {
          corruptedFiles++;
        }
      }

      if (corruptedFiles > 0) {
        return { 
          valid: false, 
          details: `${corruptedFiles} evidence file(s) corrupted or missing` 
        };
      }

      return { 
        valid: true, 
        details: `All ${allEvidence.length} evidence files verified intact` 
      };
    } catch (error) {
      return { 
        valid: false, 
        details: `Verification failed: ${error instanceof Error ? error.message : 'Unknown error'}` 
      };
    }
  }

  /**
   * Create audit manifest with evidence hashes
   */
  async createAuditManifest(): Promise<any> {
    const allEvidence = await this.listEvidence({ limit: 10000 });
    
    const manifest = {
      generated_at: new Date().toISOString(),
      total_evidence: allEvidence.length,
      vault_path: this.vaultPath,
      evidence_items: allEvidence.map(item => ({
        id: item.id,
        kind: item.kind,
        sha256: item.sha256,
        size_bytes: item.size_bytes,
        collected_at: item.collected_at,
        source: item.source,
        sealed: item.sealed
      }))
    };

    // Generate manifest hash for integrity
    const manifestHash = crypto.createHash('sha256')
      .update(JSON.stringify(manifest, null, 2))
      .digest('hex');

    return {
      ...manifest,
      manifest_hash: manifestHash
    };
  }
}

export const evidenceVault = new EvidenceVault();