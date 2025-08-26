export interface DatabaseConfig {
  host: string;
  user: string;
  password: string;
  database: string;
}

export interface DrupalNode {
  nid: number;
  title: string;
  created: number;
  type: string;
  status: number;
}

export interface DrupalBody {
  entity_id: number;
  body_value: string;
  body_summary: string | null;
}

export interface TaxonomyTerm {
  tid: number;
  name: string;
  vid: number;
}

export interface TaxonomyVocabulary {
  vid: number;
  name: string;
  machine_name: string;
}

export interface Article {
  title: string;
  createdDate: string;
  category: string | null;
  tags: string[];
  body: string;
  filePath: string;
}