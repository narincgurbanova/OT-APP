#!/usr/bin/env tsx

/**
 * Manual Framework Synchronization Script
 * Usage: tsx server/scripts/sync-frameworks.ts [framework-slug]
 */

import { FrameworkSyncService, FRAMEWORK_SOURCES } from '../automations/framework-sync';

async function main() {
  const args = process.argv.slice(2);
  const targetFramework = args[0];
  
  console.log('🚀 GEPZAFIRO Framework Synchronization Tool');
  console.log('==========================================');
  
  if (targetFramework === '--list') {
    console.log('Available frameworks:');
    FRAMEWORK_SOURCES.forEach(source => {
      console.log(`  ${source.slug} - ${source.name}`);
      console.log(`    Source: ${source.url}`);
      console.log(`    Schedule: ${source.schedule || 'Manual only'}`);
      console.log('');
    });
    return;
  }
  
  const syncService = new FrameworkSyncService();
  
  if (targetFramework) {
    // Sync specific framework
    const source = FRAMEWORK_SOURCES.find(s => s.slug === targetFramework);
    if (!source) {
      console.error(`❌ Framework '${targetFramework}' not found`);
      console.log('Available frameworks:', FRAMEWORK_SOURCES.map(s => s.slug).join(', '));
      process.exit(1);
    }
    
    console.log(`Syncing ${source.name}...`);
    try {
      await syncService.syncFramework(source);
      console.log(`✅ Successfully synced ${source.name}`);
    } catch (error) {
      console.error(`❌ Failed to sync ${source.name}:`, error);
      process.exit(1);
    }
  } else {
    // Sync all frameworks
    console.log('Syncing all frameworks...');
    try {
      const results = await syncService.syncAllFrameworks();
      console.log('');
      console.log('📊 Synchronization Results:');
      console.log(`✅ Success: ${results.success.join(', ')}`);
      if (results.failed.length > 0) {
        console.log(`❌ Failed: ${results.failed.join(', ')}`);
      }
    } catch (error) {
      console.error(`❌ Sync failed:`, error);
      process.exit(1);
    }
  }
  
  console.log('🎉 Synchronization completed');
}

if (require.main === module) {
  main().catch(console.error);
}