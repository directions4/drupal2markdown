import mysql from 'mysql2/promise';
import { DatabaseConfig, DrupalNode, DrupalBody, TaxonomyTerm, TaxonomyVocabulary } from './types';

export class DatabaseService {
  private connection: mysql.Connection | null = null;

  constructor(private config: DatabaseConfig) {}

  async connect(): Promise<void> {
    this.connection = await mysql.createConnection({
      host: this.config.host,
      user: this.config.user,
      password: this.config.password,
      database: this.config.database,
    });
  }

  async disconnect(): Promise<void> {
    if (this.connection) {
      await this.connection.end();
      this.connection = null;
    }
  }

  async getPublishedStoryNodes(): Promise<DrupalNode[]> {
    if (!this.connection) throw new Error('Database connection not established');

    const [rows] = await this.connection.execute<mysql.RowDataPacket[]>(
      'SELECT nid, title, created, type, status FROM node WHERE status = 1 AND type = "story" ORDER BY created ASC'
    );

    return rows.map(row => ({
      nid: row.nid,
      title: row.title,
      created: row.created,
      type: row.type,
      status: row.status,
    }));
  }

  async getNodeBody(nid: number): Promise<DrupalBody | null> {
    if (!this.connection) throw new Error('Database connection not established');

    const [rows] = await this.connection.execute<mysql.RowDataPacket[]>(
      'SELECT entity_id, body_value, body_summary FROM field_data_body WHERE entity_type = "node" AND entity_id = ?',
      [nid]
    );

    if (rows.length === 0) return null;

    const row = rows[0];
    return {
      entity_id: row.entity_id,
      body_value: row.body_value,
      body_summary: row.body_summary,
    };
  }

  async getVocabularies(): Promise<TaxonomyVocabulary[]> {
    if (!this.connection) throw new Error('Database connection not established');

    const [rows] = await this.connection.execute<mysql.RowDataPacket[]>(
      'SELECT vid, name, machine_name FROM taxonomy_vocabulary'
    );

    return rows.map(row => ({
      vid: row.vid,
      name: row.name,
      machine_name: row.machine_name,
    }));
  }

  async getNodeTaxonomyTerms(nid: number, vocabularyId: number): Promise<TaxonomyTerm[]> {
    if (!this.connection) throw new Error('Database connection not established');

    const vocabularyField = `taxonomy_vocabulary_${vocabularyId}`;
    const taxonomyTable = `field_data_${vocabularyField}`;

    try {
      const [rows] = await this.connection.execute<mysql.RowDataPacket[]>(
        `SELECT tt.tid, tt.name, tt.vid 
         FROM ${taxonomyTable} ft 
         JOIN taxonomy_term_data tt ON ft.${vocabularyField}_tid = tt.tid 
         WHERE ft.entity_type = "node" AND ft.entity_id = ?`,
        [nid]
      );

      return rows.map(row => ({
        tid: row.tid,
        name: row.name,
        vid: row.vid,
      }));
    } catch (error) {
      console.warn(`Failed to get taxonomy terms for vocabulary ${vocabularyId} and node ${nid}:`, error);
      return [];
    }
  }
}