import { parseCSV, ParsedRow } from '../../lib/csvParser';
import { analyzeManifest, AnalysisResult } from '../../utils/analysis';
import fs from 'fs';
import path from 'path';

export default class AnalysisService {
  async processCSV(filePath: string): Promise<AnalysisResult> {
    try {
      // Parse CSV file
      const rows: ParsedRow[] = await parseCSV(filePath);

      if (rows.length === 0) {
        throw new Error('CSV file is empty or contains no valid data');
      }

      // Perform analysis
      const result = analyzeManifest(rows);

      // Clean up file
      try {
        fs.unlinkSync(filePath);
      } catch (error) {
        console.error('Error deleting file:', error);
      }

      return result;
    } catch (error) {
      // Clean up file on error
      try {
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      } catch {
        // Ignore cleanup errors
      }
      throw error;
    }
  }
}

