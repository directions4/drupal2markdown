import TurndownService from 'turndown';
import { format } from 'date-fns';
import { Article, DrupalNode, DrupalBody, TaxonomyTerm } from './types';
import { LinkConverter } from './link-converter';

export class ContentConverter {
  private turndownService: TurndownService;

  constructor(private linkConverter?: LinkConverter, private imageBasePath: string = '/images') {
    this.turndownService = new TurndownService({
      headingStyle: 'atx',
      bulletListMarker: '-',
      codeBlockStyle: 'fenced',
    });

    this.configureTurndown();
  }

  private configureTurndown(): void {
    this.turndownService.addRule('removeComments', {
      filter: (node) => node.nodeType === 8,
      replacement: () => '',
    });

    this.turndownService.addRule('preserveLineBreaks', {
      filter: 'br',
      replacement: () => '\n',
    });
  }

  convertToArticle(
    node: DrupalNode, 
    body: DrupalBody | null, 
    categoryTerms: TaxonomyTerm[], 
    tagTerms: TaxonomyTerm[],
    sequence?: number
  ): Article {
    const createdDate = this.formatUnixTimestamp(node.created);
    const category = categoryTerms.length > 0 ? categoryTerms[0].name : null;
    const tags = tagTerms.map(term => term.name);
    const markdownBody = body ? this.htmlToMarkdown(body.body_value) : '';
    const filePath = this.generateFilePath(node.created, sequence);

    return {
      title: node.title,
      createdDate,
      category,
      tags,
      body: markdownBody,
      filePath,
    };
  }

  formatUnixTimestamp(timestamp: number): string {
    const date = new Date(timestamp * 1000);
    return format(date, 'yyyy-MM-dd');
  }

  private htmlToMarkdown(html: string): string {
    let markdown = this.turndownService.turndown(html).trim();
    
    if (this.linkConverter) {
      markdown = this.linkConverter.convertAllLinks(markdown, this.imageBasePath);
    }
    
    return markdown;
  }

  generateFilePath(timestamp: number, sequence?: number): string {
    const date = new Date(timestamp * 1000);
    const year = format(date, 'yyyy');
    const month = format(date, 'MM');
    const day = format(date, 'dd');
    
    if (sequence && sequence > 1) {
      return `${year}/${month}-${day}-${sequence}.md`;
    }
    
    return `${year}/${month}-${day}.md`;
  }

  generateMarkdownContent(article: Article): string {
    const frontmatter = [
      '---',
      `createdDate: ${article.createdDate}`,
      `title: ${article.title}`,
      article.category ? `category: ${article.category}` : null,
      article.tags.length > 0 ? `tag:\n${article.tags.map(tag => `  - ${tag}`).join('\n')}` : null,
      '---',
    ].filter(Boolean).join('\n');

    return `${frontmatter}\n\n${article.body}\n`;
  }
}
