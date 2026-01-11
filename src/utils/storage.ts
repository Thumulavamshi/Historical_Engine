/**
 * File Storage Utility
 * 
 * Handles all file-based JSON storage operations.
 */

import * as fs from 'fs';
import * as path from 'path';

export class FileStorage {
  private baseDir: string;

  constructor(baseDir: string) {
    this.baseDir = baseDir;
    this.ensureDir(baseDir);
  }

  /**
   * Ensure a directory exists, creating it recursively if needed
   */
  ensureDir(dirPath: string): void {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
  }

  /**
   * Get full path for a file
   */
  getPath(...segments: string[]): string {
    return path.join(this.baseDir, ...segments);
  }

  /**
   * Check if a file exists
   */
  exists(...segments: string[]): boolean {
    const filePath = this.getPath(...segments);
    return fs.existsSync(filePath);
  }

  /**
   * Save JSON data to a file
   */
  saveJson(data: any, ...segments: string[]): void {
    const filePath = this.getPath(...segments);
    const dirPath = path.dirname(filePath);
    
    this.ensureDir(dirPath);
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    console.log(`[Storage] Saved: ${filePath}`);
  }

  /**
   * Load JSON data from a file
   */
  loadJson<T>(defaultValue: T, ...segments: string[]): T {
    const filePath = this.getPath(...segments);
    
    if (!fs.existsSync(filePath)) {
      return defaultValue;
    }

    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      return JSON.parse(content) as T;
    } catch (error) {
      console.error(`[Storage] Error loading ${filePath}:`, error);
      return defaultValue;
    }
  }

  /**
   * Load JSON data from a file (throws if not found)
   */
  loadJsonRequired<T>(...segments: string[]): T {
    const filePath = this.getPath(...segments);
    
    if (!fs.existsSync(filePath)) {
      throw new Error(`Required file not found: ${filePath}`);
    }

    const content = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(content) as T;
  }

  /**
   * List directories in a path
   */
  listDirs(...segments: string[]): string[] {
    const dirPath = this.getPath(...segments);
    
    if (!fs.existsSync(dirPath)) {
      return [];
    }

    return fs.readdirSync(dirPath, { withFileTypes: true })
      .filter(dirent => dirent.isDirectory())
      .map(dirent => dirent.name);
  }

  /**
   * List files in a path
   */
  listFiles(...segments: string[]): string[] {
    const dirPath = this.getPath(...segments);
    
    if (!fs.existsSync(dirPath)) {
      return [];
    }

    return fs.readdirSync(dirPath, { withFileTypes: true })
      .filter(dirent => dirent.isFile())
      .map(dirent => dirent.name);
  }

  /**
   * Delete a file
   */
  deleteFile(...segments: string[]): boolean {
    const filePath = this.getPath(...segments);
    
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      return true;
    }
    return false;
  }
}

export default FileStorage;
