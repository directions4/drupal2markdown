import * as fs from 'fs-extra';
import * as path from 'path';
import { Article } from './types';

export class FileManager {
  constructor(private outputDir: string) {}

  async ensureOutputDirectory(): Promise<void> {
    await fs.ensureDir(this.outputDir);
  }

  async writeArticle(article: Article, content: string): Promise<void> {
    const fullPath = path.join(this.outputDir, article.filePath);
    const directory = path.dirname(fullPath);

    await fs.ensureDir(directory);
    await fs.writeFile(fullPath, content, 'utf-8');
    
    console.log(`✓ Created: ${article.filePath}`);
  }

  async checkFileExists(filePath: string): Promise<boolean> {
    const fullPath = path.join(this.outputDir, filePath);
    return fs.pathExists(fullPath);
  }
}