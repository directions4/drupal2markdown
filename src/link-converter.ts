import { format } from 'date-fns';
import { DatabaseService } from './database';
import { ErrorFactory } from './errors';
import { Logger, LoggerFactory } from './logger';

export class LinkConverter {
  private nodeCache = new Map<number, string>();
  private readonly logger: Logger;
  
  constructor(private db: DatabaseService) {
    this.logger = LoggerFactory.getLogger('LinkConverter');
  }

  async buildNodeCache(): Promise<void> {
    try {
      this.logger.info('Building node cache');
      
      const nodes = await this.db.getPublishedStoryNodes();
      const dailySequence = new Map<string, number>();
      
      for (const node of nodes) {
        const dateKey = format(new Date(node.created * 1000), 'yyyy-MM-dd');
        const currentSequence = (dailySequence.get(dateKey) || 0) + 1;
        dailySequence.set(dateKey, currentSequence);
        
        const filePath = this.generateFilePath(node.created, currentSequence);
        this.nodeCache.set(node.nid, filePath);
      }
      
      this.logger.info('Node cache built successfully', { 
        nodeCount: this.nodeCache.size,
        uniqueDates: dailySequence.size
      });
    } catch (error) {
      const cacheError = ErrorFactory.createContentProcessingError(
        'Failed to build node cache',
        error as Error
      );
      
      this.logger.error('Node cache building failed', cacheError);
      throw cacheError;
    }
  }

  private generateFilePath(timestamp: number, sequence: number): string {
    const context = { timestamp, sequence };
    
    try {
      const date = new Date(timestamp * 1000);
      const year = format(date, 'yyyy');
      const month = format(date, 'MM');
      const day = format(date, 'dd');
      
      const filePath = (sequence > 1) 
        ? `/${year}/${month}-${day}-${sequence}`
        : `/${year}/${month}-${day}`;
      
      return filePath;
    } catch (error) {
      const pathError = ErrorFactory.createContentProcessingError(
        `Failed to generate file path for timestamp ${timestamp}`,
        error as Error,
        context
      );
      
      this.logger.error('File path generation failed', pathError, context);
      throw pathError;
    }
  }

  convertNodeLinks(content: string): string {
    const context = { contentLength: content.length };
    
    try {
      this.logger.debug('Converting node links', context);
      
      const nodeRegex = /\[([^\]]+)\]\(\/node\/(\d+)\)/g;
      let convertedCount = 0;
      let notFoundCount = 0;
      
      const result = content.replace(nodeRegex, (match, linkText, nodeId) => {
        const nid = parseInt(nodeId, 10);
        const filePath = this.nodeCache.get(nid);
        
        if (filePath) {
          convertedCount++;
          return `[${linkText}](${filePath})`;
        } else {
          notFoundCount++;
          this.logger.warn(`Node ${nodeId} not found in cache, keeping original link`, {
            nodeId: nid,
            linkText
          });
          return match;
        }
      });
      
      this.logger.debug('Node link conversion completed', {
        ...context,
        convertedCount,
        notFoundCount
      });
      
      return result;
    } catch (error) {
      const linkError = ErrorFactory.createContentProcessingError(
        'Failed to convert node links',
        error as Error,
        context
      );
      
      this.logger.error('Node link conversion failed', linkError, context);
      throw linkError;
    }
  }

  convertImageReferences(content: string, imageBasePath: string = '/images'): string {
    const context = { contentLength: content.length, imageBasePath };
    
    try {
      this.logger.debug('Converting image references', context);
      
      const imageRegex = /\\?\[G2:(\d+)\\?\]/g;
      let convertedCount = 0;
      
      const result = content.replace(imageRegex, (match, imageId) => {
        convertedCount++;
        return `![Image ${imageId}](${imageBasePath}/g2_${imageId}.jpg)`;
      });
      
      this.logger.debug('Image reference conversion completed', {
        ...context,
        convertedCount
      });
      
      return result;
    } catch (error) {
      const imageError = ErrorFactory.createContentProcessingError(
        'Failed to convert image references',
        error as Error,
        context
      );
      
      this.logger.error('Image reference conversion failed', imageError, context);
      throw imageError;
    }
  }

  convertAllLinks(content: string, imageBasePath: string = '/images'): string {
    const context = { contentLength: content.length, imageBasePath };
    
    try {
      this.logger.debug('Converting all links', context);
      
      let converted = this.convertNodeLinks(content);
      converted = this.convertImageReferences(converted, imageBasePath);
      
      this.logger.debug('All link conversion completed', {
        ...context,
        finalLength: converted.length
      });
      
      return converted;
    } catch (error) {
      const allLinksError = ErrorFactory.createContentProcessingError(
        'Failed to convert all links',
        error as Error,
        context
      );
      
      this.logger.error('All link conversion failed', allLinksError, context);
      throw allLinksError;
    }
  }
}