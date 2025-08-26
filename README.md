# Drupal to Markdown

A Node.js/TypeScript tool to migrate legacy Drupal content to Markdown files for static site generators.

## Features

- **Database Migration**: Extract content directly from Drupal MySQL database
- **Smart File Organization**: Organize files by date with automatic sequencing for same-day posts
- **Link Conversion**: Automatically convert internal `/node/123` links to proper relative paths
- **Image References**: Convert Drupal Gallery2 image references to Markdown format
- **HTML to Markdown**: Clean conversion using Turndown with proper formatting
- **Frontmatter Support**: Generate YAML frontmatter with title, date, category, and tags
- **TypeScript**: Fully typed for better development experience

## Installation

```bash
npm install
```

## Configuration

1. Copy the example configuration file:

```bash
cp config.example.json config.json
```

1. Update `config.json` with your database settings:

```json
{
  "database": {
    "host": "localhost",
    "user": "root", 
    "password": "",
    "database": "your_drupal_database"
  },
  "output": {
    "directory": "./output",
    "imageBasePath": "/images"
  },
  "migration": {
    "contentType": "story",
    "categoryVocabulary": "vocabulary_1",
    "tagVocabulary": "vocabulary_2"
  }
}
```

## Usage

### Development Mode

```bash
npm run dev
```

### Production Mode

```bash
npm run build
npm start
```

## Output Format

### Markdown File Structure

```markdown
---
createdDate: 2015-01-01
title: Article Title
category: Music
tag:
  - Music
  - Jazz
---

Article content goes here...
```

### Directory Structure

Articles are organized by creation date:

```text
output/
├── 2007/
│   ├── 02-18.md
│   ├── 03-16.md
│   ├── 03-16-2.md  # Multiple articles on same day
│   └── ...
├── 2008/
│   └── ...
└── ...
```

For multiple articles on the same day, files are automatically numbered: `mm-dd.md`, `mm-dd-2.md`, `mm-dd-3.md`, etc.

## Link Conversion

The tool automatically converts:

- **Internal node links**: `/node/56` → `/2007/05-01`
- **Gallery2 images**: `[G2:615]` → `![Image 615](/images/g2_615.jpg)`

## Drupal Compatibility

Tested with Drupal 6/7 databases. The tool expects:

- `node` table for articles
- `field_data_body` table for content
- `taxonomy_vocabulary` and `taxonomy_term_data` for categories/tags
- Standard Drupal content type: `story`

## Scripts

- `npm run build` - Compile TypeScript
- `npm run dev` - Run in development mode
- `npm run lint` - Lint code
- `npm run typecheck` - Type checking

## Requirements

- Node.js 16+
- MySQL database access
- Drupal database with `story` content type

## License

ISC
