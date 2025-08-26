import * as fs from 'fs-extra';
import * as path from 'path';
import { Article } from './types';
import { ErrorFactory } from './errors';
import { Logger, LoggerFactory } from './logger';

export class FileManager {
  private readonly logger: Logger;
  
  constructor(private outputDir: string) {
    this.logger = LoggerFactory.getLogger('FileManager');
  }

  async ensureOutputDirectory(): Promise<void> {
    try {
      this.logger.debug('Ensuring output directory exists', { outputDir: this.outputDir });
      
      await fs.ensureDir(this.outputDir);
      
      this.logger.info('Output directory prepared successfully', { outputDir: this.outputDir });
    } catch (error) {
      const dirError = ErrorFactory.createFileSystemError(
        `Failed to ensure output directory: ${this.outputDir}`,
        error as Error,
        { outputDir: this.outputDir }
      );
      
      this.logger.error('Output directory preparation failed', dirError);
      throw dirError;
    }
  }

  async writeArticle(article: Article, content: string): Promise<void> {
    const context = {
      filePath: article.filePath,
      title: article.title,
      contentLength: content.length
    };
    
    try {
      this.logger.debug('Writing article file', context);
      
      const fullPath = path.join(this.outputDir, article.filePath);
      const directory = path.dirname(fullPath);

      await fs.ensureDir(directory);
      await fs.writeFile(fullPath, content, 'utf-8');
      
      this.logger.info('Article file created successfully', {
        ...context,
        fullPath
      });
    } catch (error) {
      const writeError = ErrorFactory.createFileSystemError(
        `Failed to write article file: ${article.filePath}`,
        error as Error,
        context
      );
      
      this.logger.error('Article file writing failed', writeError, context);
      throw writeError;
    }
  }

  async checkFileExists(filePath: string): Promise<boolean> {
    const context = { filePath };
    
    try {
      this.logger.debug('Checking file existence', context);
      
      const fullPath = path.join(this.outputDir, filePath);
      const exists = await fs.pathExists(fullPath);
      
      this.logger.debug('File existence check completed', {
        ...context,
        exists
      });
      
      return exists;
    } catch (error) {
      const checkError = ErrorFactory.createFileSystemError(
        `Failed to check file existence: ${filePath}`,
        error as Error,
        context
      );
      
      this.logger.error('File existence check failed', checkError, context);
      throw checkError;
    }
  }
}