import TurndownService from 'turndown';
import { format } from 'date-fns';
import { Article, DrupalNode, DrupalBody, TaxonomyTerm } from './types';
import { LinkConverter } from './link-converter';
import { ErrorFactory } from './errors';
import { Logger, LoggerFactory } from './logger';

export class ContentConverter {
  private turndownService: TurndownService;
  private readonly logger: Logger;

  constructor(private linkConverter?: LinkConverter, private imageBasePath: string = '/images') {
    this.logger = LoggerFactory.getLogger('ContentConverter');
    this.turndownService = new TurndownService({
      headingStyle: 'atx',
      bulletListMarker: '-',
      codeBlockStyle: 'fenced',
    });

    this.configureTurndown();
  }

  private configureTurndown(): void {
    try {
      this.turndownService.addRule('removeComments', {
        filter: (node) => node.nodeType === 8,
        replacement: () => '',
      });

      this.turndownService.addRule('preserveLineBreaks', {
        filter: 'br',
        replacement: () => '\n',
      });
      
      this.logger.debug('Turndown service configured successfully');
    } catch (error) {
      const configError = ErrorFactory.createContentProcessingError(
        'Failed to configure Turndown service',
        error as Error
      );
      
      this.logger.error('Turndown configuration failed', configError);
      throw configError;
    }
  }

  convertToArticle(
    node: DrupalNode, 
    body: DrupalBody | null, 
    categoryTerms: TaxonomyTerm[], 
    tagTerms: TaxonomyTerm[],
    sequence?: number
  ): Article {
    const context = { nid: node.nid, title: node.title, sequence };
    
    try {
      this.logger.debug('Converting node to article', context);
      
      const createdDate = this.formatUnixTimestamp(node.created);
      const category = categoryTerms.length > 0 ? categoryTerms[0].name : null;
      const tags = tagTerms.map(term => term.name);
      const markdownBody = body ? this.htmlToMarkdown(body.body_value) : '';
      const filePath = this.generateFilePath(node.created, sequence);

      const article = {
        title: node.title,
        createdDate,
        category,
        tags,
        body: markdownBody,
        filePath,
      };
      
      this.logger.debug('Successfully converted article', {
        ...context,
        filePath,
        category,
        tagCount: tags.length,
        bodyLength: markdownBody.length
      });
      
      return article;
    } catch (error) {
      const conversionError = ErrorFactory.createContentProcessingError(
        `Failed to convert node ${node.nid} to article`,
        error as Error,
        context
      );
      
      this.logger.error('Article conversion failed', conversionError, context);
      throw conversionError;
    }
  }

  formatUnixTimestamp(timestamp: number): string {
    try {
      const date = new Date(timestamp * 1000);
      return format(date, 'yyyy-MM-dd');
    } catch (error) {
      const formatError = ErrorFactory.createContentProcessingError(
        `Failed to format timestamp ${timestamp}`,
        error as Error,
        { timestamp }
      );
      
      this.logger.error('Timestamp formatting failed', formatError, { timestamp });
      throw formatError;
    }
  }

  private htmlToMarkdown(html: string): string {
    const context = { htmlLength: html.length };
    
    try {
      this.logger.debug('Converting HTML to Markdown', context);
      
      let markdown = this.turndownService.turndown(html).trim();
      
      if (this.linkConverter) {
        markdown = this.linkConverter.convertAllLinks(markdown, this.imageBasePath);
      }
      
      this.logger.debug('HTML to Markdown conversion completed', {
        ...context,
        markdownLength: markdown.length
      });
      
      return markdown;
    } catch (error) {
      const conversionError = ErrorFactory.createContentProcessingError(
        'Failed to convert HTML to Markdown',
        error as Error,
        context
      );
      
      this.logger.error('HTML to Markdown conversion failed', conversionError, context);
      throw conversionError;
    }
  }

  generateFilePath(timestamp: number, sequence?: number): string {
    const context = { timestamp, sequence };
    
    try {
      const date = new Date(timestamp * 1000);
      const year = format(date, 'yyyy');
      const month = format(date, 'MM');
      const day = format(date, 'dd');
      
      const filePath = (sequence && sequence > 1) 
        ? `${year}/${month}-${day}-${sequence}.md`
        : `${year}/${month}-${day}.md`;
      
      this.logger.debug('Generated file path', { ...context, filePath });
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

  generateMarkdownContent(article: Article): string {
    const context = { 
      title: article.title,
      filePath: article.filePath,
      category: article.category,
      tagCount: article.tags.length
    };
    
    try {
      this.logger.debug('Generating Markdown content', context);
      
      const frontmatter = [
        '---',
        `createdDate: ${article.createdDate}`,
        `title: ${article.title}`,
        article.category ? `category: ${article.category}` : null,
        article.tags.length > 0 ? `tag:\n${article.tags.map(tag => `  - ${tag}`).join('\n')}` : null,
        '---',
      ].filter(Boolean).join('\n');

      const content = `${frontmatter}\n\n${article.body}\n`;
      
      this.logger.debug('Markdown content generated successfully', {
        ...context,
        contentLength: content.length
      });
      
      return content;
    } catch (error) {
      const contentError = ErrorFactory.createContentProcessingError(
        `Failed to generate Markdown content for article: ${article.title}`,
        error as Error,
        context
      );
      
      this.logger.error('Markdown content generation failed', contentError, context);
      throw contentError;
    }
  }
}
