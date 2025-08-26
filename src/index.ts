import { DrupalMigrator } from './migrator';
import { loadConfig } from './config';

async function main() {
  const config = loadConfig();
  
  const migrator = new DrupalMigrator(config.database, config.output.directory, config);
  
  try {
    await migrator.migrate();
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}