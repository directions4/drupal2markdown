import { format } from 'date-fns';
import { DatabaseService } from './database';
import { DrupalNode } from './types';

export class LinkConverter {
  private nodeCache = new Map<number, string>();
  
  constructor(private db: DatabaseService) {}

  async buildNodeCache(): Promise<void> {
    const nodes = await this.db.getPublishedStoryNodes();
    const dailySequence = new Map<string, number>();
    
    for (const node of nodes) {
      const dateKey = format(new Date(node.created * 1000), 'yyyy-MM-dd');
      const currentSequence = (dailySequence.get(dateKey) || 0) + 1;
      dailySequence.set(dateKey, currentSequence);
      
      const filePath = this.generateFilePath(node.created, currentSequence);
      this.nodeCache.set(node.nid, filePath);
    }
    
    console.log(`✓ Built node cache with ${this.nodeCache.size} entries`);
  }

  private generateFilePath(timestamp: number, sequence: number): string {
    const date = new Date(timestamp * 1000);
    const year = format(date, 'yyyy');
    const month = format(date, 'MM');
    const day = format(date, 'dd');
    
    if (sequence > 1) {
      return `/${year}/${month}-${day}-${sequence}`;
    }
    
    return `/${year}/${month}-${day}`;
  }

  convertNodeLinks(content: string): string {
    const nodeRegex = /\[([^\]]+)\]\(\/node\/(\d+)\)/g;
    
    return content.replace(nodeRegex, (match, linkText, nodeId) => {
      const nid = parseInt(nodeId, 10);
      const filePath = this.nodeCache.get(nid);
      
      if (filePath) {
        return `[${linkText}](${filePath})`;
      } else {
        console.warn(`⚠️  Node ${nodeId} not found in cache, keeping original link`);
        return match;
      }
    });
  }

  convertImageReferences(content: string, imageBasePath: string = '/images'): string {
    const imageRegex = /\\?\[G2:(\d+)\\?\]/g;
    
    return content.replace(imageRegex, (match, imageId) => {
      return `![Image ${imageId}](${imageBasePath}/g2_${imageId}.jpg)`;
    });
  }

  convertAllLinks(content: string, imageBasePath: string = '/images'): string {
    let converted = this.convertNodeLinks(content);
    converted = this.convertImageReferences(converted, imageBasePath);
    return converted;
  }
}