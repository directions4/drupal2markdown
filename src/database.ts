import mysql from 'mysql2/promise';
import { DatabaseConfig, DrupalNode, DrupalBody, TaxonomyTerm, TaxonomyVocabulary } from './types';
import { ErrorFactory } from './errors';
import { Logger, LoggerFactory } from './logger';

export class DatabaseService {
  private connection: mysql.Connection | null = null;
  private readonly logger: Logger;

  constructor(private config: DatabaseConfig) {
    this.logger = LoggerFactory.getLogger('DatabaseService');
  }

  async connect(): Promise<void> {
    try {
      this.logger.info('Attempting to connect to database', {
        host: this.config.host,
        database: this.config.database,
        user: this.config.user
      });

      this.connection = await mysql.createConnection({
        host: this.config.host,
        user: this.config.user,
        password: this.config.password,
        database: this.config.database,
        connectTimeout: 10000, // 10 seconds
      });

      this.logger.info('Successfully connected to database');
    } catch (error) {
      const connectionError = ErrorFactory.createConnectionError(
        `Failed to connect to database at ${this.config.host}/${this.config.database}`,
        error as Error,
        { 
          host: this.config.host, 
          database: this.config.database, 
          user: this.config.user 
        }
      );
      
      this.logger.error('Database connection failed', connectionError);
      throw connectionError;
    }
  }

  async disconnect(): Promise<void> {
    if (this.connection) {
      try {
        this.logger.info('Disconnecting from database');
        await this.connection.end();
        this.connection = null;
        this.logger.info('Successfully disconnected from database');
      } catch (error) {
        const disconnectionError = ErrorFactory.createDatabaseError(
          'Failed to disconnect from database',
          error as Error
        );
        
        this.logger.error('Database disconnection failed', disconnectionError);
        // Don't rethrow - disconnection errors shouldn't stop the application
        this.connection = null; // Force null to prevent further use
      }
    }
  }

  async getPublishedStoryNodes(): Promise<DrupalNode[]> {
    this.ensureConnection();

    try {
      this.logger.debug('Fetching published story nodes');
      
      const [rows] = await this.connection!.execute<mysql.RowDataPacket[]>(
        'SELECT nid, title, created, type, status FROM node WHERE status = 1 AND type = "story" ORDER BY created ASC'
      );

      const nodes = rows.map(row => ({
        nid: row.nid,
        title: row.title,
        created: row.created,
        type: row.type,
        status: row.status,
      }));

      this.logger.info('Successfully fetched story nodes', { count: nodes.length });
      return nodes;
    } catch (error) {
      const dbError = ErrorFactory.createDatabaseError(
        'Failed to fetch published story nodes',
        error as Error,
        { query: 'SELECT published story nodes' }
      );
      
      this.logger.error('Failed to fetch story nodes', dbError);
      throw dbError;
    }
  }

  async getNodeBody(nid: number): Promise<DrupalBody | null> {
    this.ensureConnection();

    try {
      this.logger.debug('Fetching node body', { nid });
      
      const [rows] = await this.connection!.execute<mysql.RowDataPacket[]>(
        'SELECT entity_id, body_value, body_summary FROM field_data_body WHERE entity_type = "node" AND entity_id = ?',
        [nid]
      );

      if (rows.length === 0) {
        this.logger.debug('No body found for node', { nid });
        return null;
      }

      const row = rows[0];
      const body = {
        entity_id: row.entity_id,
        body_value: row.body_value,
        body_summary: row.body_summary,
      };

      this.logger.debug('Successfully fetched node body', { nid, hasBody: !!body.body_value });
      return body;
    } catch (error) {
      const dbError = ErrorFactory.createDatabaseError(
        `Failed to fetch body for node ${nid}`,
        error as Error,
        { nid, query: 'SELECT node body' }
      );
      
      this.logger.error('Failed to fetch node body', dbError, { nid });
      throw dbError;
    }
  }

  async getVocabularies(): Promise<TaxonomyVocabulary[]> {
    this.ensureConnection();

    try {
      this.logger.debug('Fetching taxonomy vocabularies');
      
      const [rows] = await this.connection!.execute<mysql.RowDataPacket[]>(
        'SELECT vid, name, machine_name FROM taxonomy_vocabulary'
      );

      const vocabularies = rows.map(row => ({
        vid: row.vid,
        name: row.name,
        machine_name: row.machine_name,
      }));

      this.logger.info('Successfully fetched vocabularies', { count: vocabularies.length });
      return vocabularies;
    } catch (error) {
      const dbError = ErrorFactory.createDatabaseError(
        'Failed to fetch taxonomy vocabularies',
        error as Error,
        { query: 'SELECT vocabularies' }
      );
      
      this.logger.error('Failed to fetch vocabularies', dbError);
      throw dbError;
    }
  }

  async getNodeTaxonomyTerms(nid: number, vocabularyId: number): Promise<TaxonomyTerm[]> {
    this.ensureConnection();

    const vocabularyField = `taxonomy_vocabulary_${vocabularyId}`;
    const taxonomyTable = `field_data_${vocabularyField}`;
    const context = { nid, vocabularyId, vocabularyField, taxonomyTable };

    try {
      this.logger.debug('Fetching taxonomy terms for node', context);
      
      const [rows] = await this.connection!.execute<mysql.RowDataPacket[]>(
        `SELECT tt.tid, tt.name, tt.vid 
         FROM ${taxonomyTable} ft 
         JOIN taxonomy_term_data tt ON ft.${vocabularyField}_tid = tt.tid 
         WHERE ft.entity_type = "node" AND ft.entity_id = ?`,
        [nid]
      );

      const terms = rows.map(row => ({
        tid: row.tid,
        name: row.name,
        vid: row.vid,
      }));

      this.logger.debug('Successfully fetched taxonomy terms', { ...context, count: terms.length });
      return terms;
    } catch (error) {
      // Note: This is a common case where vocabulary tables might not exist
      // We log as warning but don't throw - caller should handle empty array
      this.logger.warn(
        `Failed to get taxonomy terms for vocabulary ${vocabularyId} and node ${nid}`,
        { 
          error: error as Error,
          context,
          message: 'This is expected if the vocabulary table does not exist in the database'
        }
      );
      
      return [];
    }
  }

  /**
   * Ensure database connection is established
   * @private
   */
  private ensureConnection(): void {
    if (!this.connection) {
      throw ErrorFactory.createConnectionError('Database connection not established. Call connect() first.');
    }
  }
}