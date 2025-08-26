import { DatabaseService } from './database';
import { ContentConverter } from './converter';
import { FileManager } from './file-manager';
import { LinkConverter } from './link-converter';
import { DatabaseConfig } from './types';
import { AppConfig } from './config';

export class DrupalMigrator {
  private db: DatabaseService;
  private converter: ContentConverter;
  private fileManager: FileManager;
  private linkConverter: LinkConverter;
  private config: AppConfig;

  constructor(dbConfig: DatabaseConfig, outputDir: string, appConfig: AppConfig) {
    this.config = appConfig;
    this.db = new DatabaseService(dbConfig);
    this.linkConverter = new LinkConverter(this.db);
    this.converter = new ContentConverter(this.linkConverter, appConfig.output.imageBasePath);
    this.fileManager = new FileManager(outputDir);
  }

  async migrate(): Promise<void> {
    console.log('🚀 Drupal migration started...');

    try {
      await this.db.connect();
      console.log('✓ Connected to database');

      await this.fileManager.ensureOutputDirectory();
      console.log('✓ Output directory prepared');

      await this.linkConverter.buildNodeCache();

      const vocabularies = await this.db.getVocabularies();
      console.log('✓ Vocabularies loaded:', vocabularies.map(v => v.name));

      const categoryVocabulary = vocabularies.find(v => v.machine_name === this.config.migration.categoryVocabulary);
      const tagVocabulary = vocabularies.find(v => v.machine_name === this.config.migration.tagVocabulary);

      const nodes = await this.db.getPublishedStoryNodes();
      console.log(`✓ Found ${nodes.length} published story nodes`);

      let processed = 0;
      let skipped = 0;
      const dailySequence = new Map<string, number>();

      for (const node of nodes) {
        try {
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
            console.log(`⚠️  Skipped (file exists): ${article.filePath}`);
            skipped++;
            continue;
          }

          const markdownContent = this.converter.generateMarkdownContent(article);
          await this.fileManager.writeArticle(article, markdownContent);
          
          processed++;
        } catch (error) {
          console.error(`❌ Failed to process node ${node.nid} (${node.title}):`, error);
        }
      }

      console.log('\n🎉 Migration completed!');
      console.log(`   Processed: ${processed} articles`);
      console.log(`   Skipped: ${skipped} articles`);
      console.log(`   Total: ${nodes.length} articles`);

    } catch (error) {
      console.error('❌ Migration failed:', error);
      throw error;
    } finally {
      await this.db.disconnect();
      console.log('✓ Database connection closed');
    }
  }
}