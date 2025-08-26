import * as fs from 'fs';
import * as path from 'path';
import { DatabaseConfig } from './types';

export interface AppConfig {
  database: DatabaseConfig;
  output: {
    directory: string;
    imageBasePath: string;
  };
  migration: {
    contentType: string;
    categoryVocabulary: string;
    tagVocabulary: string;
  };
}

export function loadConfig(): AppConfig {
  const configPath = path.join(process.cwd(), 'config.json');
  
  if (!fs.existsSync(configPath)) {
    console.error('❌ Config file not found: config.json');
    console.error('   Please copy config.example.json to config.json and update the settings.');
    process.exit(1);
  }

  try {
    const configContent = fs.readFileSync(configPath, 'utf-8');
    const config: AppConfig = JSON.parse(configContent);
    
    // Validate required fields
    if (!config.database || !config.database.host || !config.database.database) {
      throw new Error('Database configuration is incomplete');
    }

    return config;
  } catch (error) {
    console.error('❌ Failed to load config.json:', error);
    process.exit(1);
  }
}