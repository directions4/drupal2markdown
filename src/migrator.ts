import { DatabaseService } from './database';
import { ContentConverter } from './converter';
import { FileManager } from './file-manager';
import { LinkConverter } from './link-converter';
import { DatabaseConfig } from './types';
import { AppConfig } from './config';
import { ErrorFactory } from './errors';
import { Logger, LoggerFactory } from './logger';

export class DrupalMigrator {
  private db: DatabaseService;
  private converter: ContentConverter;
  private fileManager: FileManager;
  private linkConverter: LinkConverter;
  private config: AppConfig;
  private readonly logger: Logger;

  constructor(dbConfig: DatabaseConfig, outputDir: string, appConfig: AppConfig) {
    this.logger = LoggerFactory.getLogger('DrupalMigrator');
    this.config = appConfig;
    this.db = new DatabaseService(dbConfig);
    this.linkConverter = new LinkConverter(this.db);
    this.converter = new ContentConverter(this.linkConverter, appConfig.output.imageBasePath);
    this.fileManager = new FileManager(outputDir);
  }

  async migrate(): Promise<void> {
    this.logger.info('Drupal migration started');

    try {
      await this.db.connect();
      this.logger.info('Database connected successfully');

      await this.fileManager.ensureOutputDirectory();
      
      await this.linkConverter.buildNodeCache();

      const vocabularies = await this.db.getVocabularies();
      this.logger.info('Vocabularies loaded', { 
        vocabularies: vocabularies.map(v => ({ name: v.name, machine_name: v.machine_name }))
      });

      const categoryVocabulary = vocabularies.find(v => v.machine_name === this.config.migration.categoryVocabulary);
      const tagVocabulary = vocabularies.find(v => v.machine_name === this.config.migration.tagVocabulary);

      const nodes = await this.db.getPublishedStoryNodes();
      this.logger.info('Published story nodes retrieved', { nodeCount: nodes.length });

      let processed = 0;
      let skipped = 0;
      let failed = 0;
      const dailySequence = new Map<string, number>();

      for (const node of nodes) {
        const nodeContext = { nid: node.nid, title: node.title };
        
        try {
          this.logger.debug('Processing node', nodeContext);
          
          const body = await this.db.getNodeBody(node.nid);
          
          const categoryTerms = categoryVocabulary 
            ? await this.db.getNodeTaxonomyTerms(node.nid, categoryVocabulary.vid)
            : [];
          
          const tagTerms = tagVocabulary 
            ? await this.db.getNodeTaxonomyTerms(node.nid, tagVocabulary.vid)
            : [];

          const dateKey = this.converter.formatUnixTimestamp(node.created);
          const currentSequence = (dailySequence.get(dateKey) || 0) + 1;
          dailySequence.set(dateKey, currentSequence);

          const article = this.converter.convertToArticle(node, body, categoryTerms, tagTerms, currentSequence);

          const fileExists = await this.fileManager.checkFileExists(article.filePath);
          if (fileExists) {
            this.logger.info('Skipped existing file', {
              ...nodeContext,
              filePath: article.filePath
            });
            skipped++;
            continue;
          }

          const markdownContent = this.converter.generateMarkdownContent(article);
          await this.fileManager.writeArticle(article, markdownContent);
          
          processed++;
          
          this.logger.debug('Node processed successfully', {
            ...nodeContext,
            filePath: article.filePath
          });
        } catch (error) {
          failed++;
          
          const nodeError = ErrorFactory.createMigrationError(
            `Failed to process node ${node.nid} (${node.title})`,
            error as Error,
            nodeContext
          );
          
          this.logger.error('Node processing failed', nodeError, nodeContext);
        }
      }

      const migrationSummary = {
        processed,
        skipped,
        failed,
        total: nodes.length
      };
      
      this.logger.info('Migration completed successfully', migrationSummary);
      
      // Summary output to console for user visibility
      console.log('\n🎉 Migration completed!');
      console.log(`   Processed: ${processed} articles`);
      console.log(`   Skipped: ${skipped} articles`);
      console.log(`   Failed: ${failed} articles`);
      console.log(`   Total: ${nodes.length} articles`);

    } catch (error) {
      const migrationError = ErrorFactory.createMigrationError(
        'Migration process failed',
        error as Error
      );
      
      this.logger.error('Migration failed', migrationError);
      console.error('❌ Migration failed:', error);
      throw migrationError;
    } finally {
      try {
        await this.db.disconnect();
        this.logger.info('Database connection closed');
      } catch (error) {
        this.logger.warn('Failed to close database connection cleanly', {
          error: error as Error
        });
      }
    }
  }
}