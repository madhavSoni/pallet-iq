import csv from 'csv-parser';
import fs from 'fs';

// Detect delimiter from first line
function detectDelimiter(firstLine: string): string {
  const tabCount = (firstLine.match(/\t/g) || []).length;
  const commaCount = (firstLine.match(/,/g) || []).length;
  return tabCount > commaCount ? '\t' : ',';
}

export interface ManifestRow {
  GLDesc?: string;
  UPC?: string;
  ItemDesc?: string;
  Units?: string;
  Price?: string;
  [key: string]: string | undefined;
}

export interface ParsedRow {
  category: string;
  upc: string;
  itemDesc: string;
  qty: number;
  unitRetail: number;
  extendedRetail: number;
  unitCost?: number;
  extendedCost?: number;
  dedupKey: string;
}

export function cleanPrice(price: string): number {
  if (!price) return 0;
  
  // Reject values that look like LPN codes (start with "LPN" or are very long alphanumeric codes)
  // Silent rejection to reduce noise - the calling code will handle warnings
  const trimmed = price.trim();
  if (trimmed.startsWith('LPN') || (trimmed.length > 10 && /^[A-Z0-9]+$/.test(trimmed) && !trimmed.includes('.'))) {
    return 0;
  }
  
  // Reject ASINs (Amazon product identifiers starting with B0)
  if (/^B0[A-Z0-9]+$/i.test(trimmed)) {
    return 0;
  }
  
  // Remove $, commas, and any text characters
  const cleaned = price.replace(/[$,\s]/g, '').replace(/[^\d.]/g, '');
  const parsed = parseFloat(cleaned);
  const result = isNaN(parsed) ? 0 : parseFloat(parsed.toFixed(2));
  
  // Debug logging for suspicious values (silent to reduce noise - only log in cleanPrice warnings)
  
  return result;
}

export function mapCategory(glDesc?: string): string {
  if (!glDesc) return 'Other';
  const desc = glDesc.toLowerCase();
  if (desc.includes('automotive')) return 'Automotive';
  if (desc.includes('apparel') || desc.includes('clothing')) return 'Apparel';
  return 'Other';
}

// This function is kept for backward compatibility but not used in the new parser
export function getDedupKey(row: ManifestRow): string {
  const upc = row.UPC?.trim();
  if (upc && upc !== '0' && upc !== '') {
    return upc;
  }
  return row.ItemDesc?.trim() || '';
}

// Helper to find column by case-insensitive match
function findColumn(row: any, possibleNames: string[]): string | undefined {
  const rowKeys = Object.keys(row);
  for (const name of possibleNames) {
    const found = rowKeys.find(key => key.toLowerCase() === name.toLowerCase());
    if (found) {
      return row[found];
    }
  }
  return undefined;
}

export async function parseCSV(filePath: string): Promise<ParsedRow[]> {
  return new Promise((resolve, reject) => {
    const results: ParsedRow[] = [];
    let rowCount = 0;
    let skippedCount = 0;
    let headersLogged = false;
    let firstRowSkipped = false;
    
    // Read file to detect delimiter and check structure
    const fileContent = fs.readFileSync(filePath, 'utf-8');
    const lines = fileContent.split('\n').filter(line => line.trim());
    
    if (lines.length === 0) {
      reject(new Error('CSV file is empty'));
      return;
    }
    
    // Check first few lines to find header row
    let headerRowIndex = 0;
    let delimiter = detectDelimiter(lines[0]);
    
    // Look for header row - check if first row looks like headers (contains expected column names)
    const possibleHeaderNames = ['GLDesc', 'UPC', 'ItemDesc', 'Units', 'Price', 'VRID', 'PkgID', 'ItemDesc', 'Units', 'LPN'];
    for (let i = 0; i < Math.min(5, lines.length); i++) {
      const line = lines[i].toLowerCase();
      const hasHeaders = possibleHeaderNames.some(name => line.includes(name.toLowerCase()));
      if (hasHeaders) {
        headerRowIndex = i;
        delimiter = detectDelimiter(lines[i]);
        break;
      }
    }
    
    console.log(`Detected delimiter: ${delimiter === '\t' ? 'TAB' : 'COMMA'}`);
    console.log(`Header row appears to be at index: ${headerRowIndex}`);
    
    const stream = fs.createReadStream(filePath, { encoding: 'utf-8' });

    // If header row is not first, we need to manually parse
    if (headerRowIndex === 0) {
      // Normal case - headers in first row
      stream
        .pipe(csv({
          separator: delimiter,
        }))
      .on('data', (row: any) => {
        try {
          rowCount++;
          
          // Skip rows until we reach the header row
          if (headerRowIndex > 0 && rowCount <= headerRowIndex) {
            if (rowCount === headerRowIndex) {
              // This is the header row - extract column names
              const actualColumns = Object.keys(row);
              console.log('CSV Column names found:', actualColumns);
              headersLogged = true;
              firstRowSkipped = true;
            }
            return; // Skip this row
          }
          
          // Log column names from first data row for debugging
          if (!headersLogged && rowCount === 1) {
            const actualColumns = Object.keys(row);
            console.log('========================================');
            console.log('CSV Column names found (first row):', actualColumns);
            console.log('First row sample (FULL):', JSON.stringify(row, null, 2));
            console.log('========================================');
            // Try to identify which column might be Units if not found by name
            actualColumns.forEach((col, idx) => {
              const val = row[col];
              if (val && /^\d+$/.test(val.trim()) && parseInt(val) < 10000) {
                console.log(`[HINT] Column "${col}" (index ${idx}) contains a number that looks like quantity: "${val}"`);
              }
            });
            headersLogged = true;
          }
          
          // Case-insensitive column lookup
          const glDesc = findColumn(row, ['GLDesc', 'GL Desc', 'gl_desc', 'category']);
          const upc = findColumn(row, ['UPC', 'upc', 'Upc']);
          const itemDesc = findColumn(row, ['ItemDesc', 'Item Desc', 'item_desc', 'Item Description', 'Description']);
          
          // For quantities - use Units column (not LPN, which is for something else)
          const units = findColumn(row, ['Units', 'units', 'Qty', 'qty', 'Quantity', 'quantity']);
          
          // For Price - check if Price column contains actual prices (like "$1,321.35") or ASINs
          // If it looks like a price (has $, comma, decimal), use it. Otherwise it's probably an ASIN.
          let price = findColumn(row, ['Price', 'price', 'MSRP', 'msrp', 'Appx MSRP', 'AppxMSRP']);
          
          // If price looks like an ASIN (starts with B0 and is alphanumeric), reject it
          if (price && /^B0[A-Z0-9]+$/i.test(price.trim())) {
            price = undefined; // This is an ASIN, not a price
          }
          // If price doesn't look like a currency value (no $, comma, or decimal), it might be an ASIN or invalid
          else if (price && !price.includes('$') && !price.includes(',') && !price.includes('.')) {
            // Check if it's clearly an ASIN or LPN code
            if (/^[A-Z0-9]{10,}$/i.test(price.trim()) && !/^\d+\.?\d*$/.test(price.trim())) {
              price = undefined; // Looks like an ASIN or code, not a price
            }
          }
          
          const cost = findColumn(row, ['Your Cost', 'Your Total Cost', 'Cost', 'cost', 'YourCost', 'YourTotalCost']);

          // Debug logging for first 10 rows only - show ALL found values
          if (rowCount <= 10) {
            console.log(`[DEBUG Row ${rowCount}] Column lookup results:`, {
              'GLDesc found': glDesc || 'NOT FOUND',
              'UPC found': upc || 'NOT FOUND',
              'ItemDesc found': itemDesc?.substring(0, 50) + '...' || 'NOT FOUND',
              'Units found': units || 'NOT FOUND',
              'Price found': price || 'NOT FOUND (CSV has ASINs, not prices)',
              'Cost found': cost || 'NOT FOUND',
              'All row keys': Object.keys(row),
            });
          }

          // More robust quantity parsing with validation
          // Only accept pure numeric values - reject product specs like "8GB RAM", "512GB", etc.
          let qty = 0;
          if (!units && rowCount <= 10) {
            console.error(`[DEBUG Row ${rowCount}] Units column NOT FOUND! Available columns:`, Object.keys(row));
          } else if (units) {
            const trimmed = units.trim();
            // Only parse if it's a pure number (no letters, no special chars except digits)
            // Reject values that look like product specs (contain letters, spaces, etc.)
            if (/^\d+$/.test(trimmed)) {
              const parsed = parseInt(trimmed);
              if (!isNaN(parsed) && parsed >= 0 && parsed <= 100000) { // Reasonable max
                qty = parsed;
              } else {
                if (rowCount <= 10) {
                  console.warn(`[DEBUG Row ${rowCount}] Quantity out of range: "${units}" -> ${parsed}. Setting to 0.`);
                }
                qty = 0;
              }
            } else {
              // Not a pure number - likely a product spec (e.g., "8GB RAM", "512GB", "US Version")
              if (rowCount <= 10) {
                console.warn(`[DEBUG Row ${rowCount}] Units column contains product spec, not quantity: "${units}". Setting qty to 0.`);
              }
              qty = 0;
            }
          }

          const unitRetail = cleanPrice(price || '0');
          const extendedRetail = qty * unitRetail;
          const unitCost = cost ? cleanPrice(cost) : undefined;
          const extendedCost = unitCost !== undefined ? qty * unitCost : undefined;

          // Debug logging for first 10 rows only - show parsed values
          if (rowCount <= 10) {
            console.log(`[DEBUG Row ${rowCount}] Parsed values:`, {
              'raw units': units,
              'parsed qty': qty,
              'raw price': price || 'N/A (no price in CSV)',
              'parsed unitRetail': unitRetail,
              'extendedRetail': extendedRetail,
              'upc': upc,
              'itemDesc': itemDesc?.substring(0, 50) + '...',
            });
            
            // Warn if quantity seems wrong (only for first 10 rows)
            if (qty > 10000 && rowCount <= 10) {
              console.warn(`[DEBUG Row ${rowCount}] WARNING: Suspiciously large quantity detected!`, {
                units,
                qty,
                upc,
                itemDesc: itemDesc?.substring(0, 50),
              });
            }
          }
          
          // Get dedup key - UPC first, fallback to ItemDesc
          let dedupKey = '';
          if (upc && upc.trim() !== '' && upc.trim() !== '0') {
            dedupKey = upc.trim();
          } else if (itemDesc && itemDesc.trim() !== '') {
            dedupKey = itemDesc.trim();
          }

          // Validation: require dedupKey and at least one of quantity or price
          // Note: Since this CSV has no prices, we only require quantity
          if (dedupKey && (qty > 0 || unitRetail > 0)) {
            const parsedRow = {
              category: mapCategory(glDesc),
              upc: upc || '',
              itemDesc: itemDesc || '',
              qty,
              unitRetail: parseFloat(unitRetail.toFixed(2)),
              extendedRetail: parseFloat(extendedRetail.toFixed(2)),
              dedupKey,
              ...(unitCost !== undefined && { unitCost: parseFloat(unitCost.toFixed(2)) }),
              ...(extendedCost !== undefined && { extendedCost: parseFloat(extendedCost.toFixed(2)) }),
            };
            
            // Warn on suspicious values
            if (parsedRow.extendedRetail > 1000000) {
              console.warn(`[DEBUG] Large extended retail detected:`, parsedRow);
            }
            
            results.push(parsedRow);
          } else {
            skippedCount++;
            if (rowCount <= 10) {
              console.log('Skipped row:', { glDesc, upc, itemDesc, units, price, qty, unitRetail, dedupKey });
            }
          }
        } catch (error) {
          console.error('Error parsing row:', error, row);
          skippedCount++;
        }
      })
      .on('end', () => {
        console.log(`CSV parsing complete: ${rowCount} rows processed, ${results.length} valid rows, ${skippedCount} skipped`);
        if (results.length === 0 && rowCount > 0) {
          console.log('Warning: No valid rows found. Check column names match: GLDesc, UPC, ItemDesc, Units, Price');
        }
        resolve(results);
      })
      .on('error', (error) => {
        console.error('CSV parsing error:', error);
        reject(error);
      });
    } else {
      // Headers not in first row - manually parse with header row
      const headerLine = lines[headerRowIndex];
      const headerColumns = headerLine.split(delimiter).map((h: string) => h.trim());
      console.log('Found header columns:', headerColumns);
      
      // Parse manually starting from after header row
      const dataLines = lines.slice(headerRowIndex + 1);
      
      for (const line of dataLines) {
        if (!line.trim()) continue;
        rowCount++;
        
        const values = line.split(delimiter).map((v: string) => v.trim());
        const row: any = {};
        
        headerColumns.forEach((header: string, index: number) => {
          row[header] = values[index] || '';
        });
        
        try {
          // Case-insensitive column lookup
          const glDesc = findColumn(row, ['GLDesc', 'GL Desc', 'gl_desc', 'category']);
          const upc = findColumn(row, ['UPC', 'upc', 'Upc']);
          const itemDesc = findColumn(row, ['ItemDesc', 'Item Desc', 'item_desc', 'Item Description', 'Description']);
          
          // For quantities - use Units column (not LPN, which is for something else)
          const units = findColumn(row, ['Units', 'units', 'Qty', 'qty', 'Quantity', 'quantity']);
          
          // For Price - check if Price column contains actual prices (like "$1,321.35") or ASINs
          // If it looks like a price (has $, comma, decimal), use it. Otherwise it's probably an ASIN.
          let price = findColumn(row, ['Price', 'price', 'MSRP', 'msrp', 'Appx MSRP', 'AppxMSRP']);
          
          // If price looks like an ASIN (starts with B0 and is alphanumeric), reject it
          if (price && /^B0[A-Z0-9]+$/i.test(price.trim())) {
            price = undefined; // This is an ASIN, not a price
          }
          // If price doesn't look like a currency value (no $, comma, or decimal), it might be an ASIN or invalid
          else if (price && !price.includes('$') && !price.includes(',') && !price.includes('.')) {
            // Check if it's clearly an ASIN or LPN code
            if (/^[A-Z0-9]{10,}$/i.test(price.trim()) && !/^\d+\.?\d*$/.test(price.trim())) {
              price = undefined; // Looks like an ASIN or code, not a price
            }
          }
          
          const cost = findColumn(row, ['Your Cost', 'Your Total Cost', 'Cost', 'cost', 'YourCost', 'YourTotalCost']);

          if (rowCount === 1 && !headersLogged) {
            console.log('CSV Column names found:', Object.keys(row));
            console.log('First row sample (FULL):', JSON.stringify(row, null, 2));
            headersLogged = true;
          }

          // Debug logging for first 10 rows only - show ALL found values
          if (rowCount <= 10) {
            console.log(`[DEBUG Row ${rowCount}] Column lookup results:`, {
              'GLDesc found': glDesc || 'NOT FOUND',
              'UPC found': upc || 'NOT FOUND',
              'ItemDesc found': itemDesc?.substring(0, 50) + '...' || 'NOT FOUND',
              'Units found': units || 'NOT FOUND',
              'Price found': price || 'NOT FOUND (CSV has ASINs, not prices)',
              'Cost found': cost || 'NOT FOUND',
              'All row keys': Object.keys(row),
            });
          }

          // More robust quantity parsing with validation
          // Only accept pure numeric values - reject product specs like "8GB RAM", "512GB", etc.
          let qty = 0;
          if (!units && rowCount <= 10) {
            console.error(`[DEBUG Row ${rowCount}] Units column NOT FOUND! Available columns:`, Object.keys(row));
          } else if (units) {
            const trimmed = units.trim();
            // Only parse if it's a pure number (no letters, no special chars except digits)
            // Reject values that look like product specs (contain letters, spaces, etc.)
            if (/^\d+$/.test(trimmed)) {
              const parsed = parseInt(trimmed);
              if (!isNaN(parsed) && parsed >= 0 && parsed <= 100000) { // Reasonable max
                qty = parsed;
              } else {
                if (rowCount <= 10) {
                  console.warn(`[DEBUG Row ${rowCount}] Quantity out of range: "${units}" -> ${parsed}. Setting to 0.`);
                }
                qty = 0;
              }
            } else {
              // Not a pure number - likely a product spec (e.g., "8GB RAM", "512GB", "US Version")
              if (rowCount <= 10) {
                console.warn(`[DEBUG Row ${rowCount}] Units column contains product spec, not quantity: "${units}". Setting qty to 0.`);
              }
              qty = 0;
            }
          }

          const unitRetail = cleanPrice(price || '0');
          const extendedRetail = qty * unitRetail;
          const unitCost = cost ? cleanPrice(cost) : undefined;
          const extendedCost = unitCost !== undefined ? qty * unitCost : undefined;

          // Debug logging for first 10 rows only - show parsed values
          if (rowCount <= 10) {
            console.log(`[DEBUG Row ${rowCount}] Parsed values:`, {
              'raw units': units,
              'parsed qty': qty,
              'raw price': price || 'N/A (no price in CSV)',
              'parsed unitRetail': unitRetail,
              'extendedRetail': extendedRetail,
              'upc': upc,
              'itemDesc': itemDesc?.substring(0, 50) + '...',
            });
            
            // Warn if quantity seems wrong (only for first 10 rows)
            if (qty > 10000 && rowCount <= 10) {
              console.warn(`[DEBUG Row ${rowCount}] WARNING: Suspiciously large quantity detected!`, {
                units,
                qty,
                upc,
                itemDesc: itemDesc?.substring(0, 50),
              });
            }
          }
          
          // Get dedup key - UPC first, fallback to ItemDesc
          let dedupKey = '';
          if (upc && upc.trim() !== '' && upc.trim() !== '0') {
            dedupKey = upc.trim();
          } else if (itemDesc && itemDesc.trim() !== '') {
            dedupKey = itemDesc.trim();
          }

          // Validation: require dedupKey and at least one of quantity or price
          // Note: Since this CSV has no prices, we only require quantity
          if (dedupKey && (qty > 0 || unitRetail > 0)) {
            const parsedRow = {
              category: mapCategory(glDesc),
              upc: upc || '',
              itemDesc: itemDesc || '',
              qty,
              unitRetail: parseFloat(unitRetail.toFixed(2)),
              extendedRetail: parseFloat(extendedRetail.toFixed(2)),
              dedupKey,
              ...(unitCost !== undefined && { unitCost: parseFloat(unitCost.toFixed(2)) }),
              ...(extendedCost !== undefined && { extendedCost: parseFloat(extendedCost.toFixed(2)) }),
            };
            
            // Warn on suspicious values
            if (parsedRow.extendedRetail > 1000000) {
              console.warn(`[DEBUG] Large extended retail detected:`, parsedRow);
            }
            
            results.push(parsedRow);
          } else {
            skippedCount++;
            if (rowCount <= 10) {
              console.log('Skipped row:', { glDesc, upc, itemDesc, units, price, qty, unitRetail, dedupKey });
            }
          }
        } catch (error) {
          console.error('Error parsing row:', error);
          skippedCount++;
        }
      }
      
      console.log(`CSV parsing complete: ${rowCount} rows processed, ${results.length} valid rows, ${skippedCount} skipped`);
      if (results.length > 0) {
        const sampleRow = results[0];
        console.log(`[DEBUG] Sample parsed row:`, {
          qty: sampleRow.qty,
          unitRetail: sampleRow.unitRetail,
          extendedRetail: sampleRow.extendedRetail,
          unitCost: sampleRow.unitCost,
          extendedCost: sampleRow.extendedCost,
        });
      }
      resolve(results);
    }
  });
}
