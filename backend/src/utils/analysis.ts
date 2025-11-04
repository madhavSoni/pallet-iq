import { ParsedRow } from '../lib/csvParser';

export interface OverviewSummary {
  totalItems: number;
  lineItems: number;
  cost: number;
  costPerPiece: number;
  averageRetailPerItem: number;
  retail: number;
  totalRetailValue: number; // Keep for backward compatibility
  totalManifestLineItems: number; // Keep for backward compatibility
}

export interface PriceBand {
  band: string;
  items: number;
  retail: number;
  percentItems: number;
  percentRetail: number;
}

export interface CategorySummary {
  category: string;
  retail: number;
  units: number;
  percentRetail: number;
  percentUnits: number;
}

export interface DeepSKU {
  dedupKey: string;
  itemDesc: string;
  totalItems: number;
  totalRetail: number;
  percentItems: number;
  percentRetail: number;
}

export interface AnalysisResult {
  overview: OverviewSummary;
  priceBands: PriceBand[];
  categorySummary: CategorySummary[];
  top5DeepSKUs: DeepSKU[];
  top10DeepSKUs: DeepSKU[];
}

export function calculateOverview(rows: ParsedRow[]): OverviewSummary {
  console.log('[DEBUG] Starting overview calculation with', rows.length, 'rows');
  
  // Sample first few rows for debugging
  if (rows.length > 0) {
    console.log('[DEBUG] Sample rows (first 3):', rows.slice(0, 3).map(r => ({
      qty: r.qty,
      unitRetail: r.unitRetail,
      extendedRetail: r.extendedRetail,
      dedupKey: r.dedupKey.substring(0, 30),
    })));
  }
  
  const totalItems = rows.reduce((sum, row) => {
    if (row.qty > 10000 && sum < 1000) {
      console.warn(`[DEBUG] WARNING: Row with qty ${row.qty} being added to totalItems. Current sum: ${sum}`);
    }
    return sum + row.qty;
  }, 0);
  const totalRetailValue = rows.reduce((sum, row) => {
    if (row.extendedRetail > 1000000 && sum < 100000) {
      console.warn(`[DEBUG] WARNING: Row with extendedRetail ${row.extendedRetail} being added to totalRetail. Current sum: ${sum}`);
    }
    return sum + row.extendedRetail;
  }, 0);
  
  // Calculate cost if available
  const rowsWithCost = rows.filter(row => row.extendedCost !== undefined);
  const totalCost = rowsWithCost.reduce((sum, row) => sum + (row.extendedCost || 0), 0);
  const costPerPiece = totalItems > 0 ? totalCost / totalItems : 0;
  
  const averageRetailPerItem = totalItems > 0 ? totalRetailValue / totalItems : 0;

  console.log('[DEBUG] Overview calculations:', {
    totalItems,
    totalRetailValue,
    totalCost,
    costPerPiece,
    averageRetailPerItem,
    lineItems: rows.length,
  });

  // Warn on suspicious values
  if (totalRetailValue > 1000000000) {
    console.warn('[DEBUG] WARNING: Extremely large total retail value:', totalRetailValue);
    console.warn('[DEBUG] Sample rows:', rows.slice(0, 3).map(r => ({
      qty: r.qty,
      unitRetail: r.unitRetail,
      extendedRetail: r.extendedRetail,
    })));
  }

  return {
    totalItems,
    lineItems: rows.length,
    cost: parseFloat(totalCost.toFixed(2)),
    costPerPiece: parseFloat(costPerPiece.toFixed(2)),
    averageRetailPerItem: parseFloat(averageRetailPerItem.toFixed(2)),
    retail: parseFloat(totalRetailValue.toFixed(2)),
    totalRetailValue: parseFloat(totalRetailValue.toFixed(2)), // Backward compatibility
    totalManifestLineItems: rows.length, // Backward compatibility
  };
}

export function calculatePriceBands(rows: ParsedRow[], totalItems: number, totalRetail: number): PriceBand[] {
  console.log('[DEBUG] Calculating price bands with totalItems:', totalItems, 'totalRetail:', totalRetail);
  
  const bands = [
    { min: 0, max: 20, label: '$0-20' },
    { min: 20, max: 50, label: '$20-50' },
    { min: 50, max: Infinity, label: '$50+' },
  ];

  const result = bands.map((band) => {
    const bandRows = rows.filter((row) => row.unitRetail >= band.min && row.unitRetail < band.max);
    const items = bandRows.reduce((sum, row) => sum + row.qty, 0);
    const retail = bandRows.reduce((sum, row) => sum + row.extendedRetail, 0);

    const bandResult = {
      band: band.label,
      items,
      retail: parseFloat(retail.toFixed(2)),
      percentItems: totalItems > 0 ? parseFloat(((items / totalItems) * 100).toFixed(2)) : 0,
      percentRetail: totalRetail > 0 ? parseFloat(((retail / totalRetail) * 100).toFixed(2)) : 0,
    };
    
    console.log(`[DEBUG] Price band ${band.label}:`, bandResult);
    return bandResult;
  });
  
  return result;
}

export function calculateCategorySummary(rows: ParsedRow[], totalRetail: number, totalItems: number): CategorySummary[] {
  const categoryMap = new Map<string, { retail: number; units: number }>();

  rows.forEach((row) => {
    const existing = categoryMap.get(row.category) || { retail: 0, units: 0 };
    categoryMap.set(row.category, {
      retail: existing.retail + row.extendedRetail,
      units: existing.units + row.qty,
    });
  });

  const categories = ['Apparel', 'Automotive', 'Other'];
  return categories.map((category) => {
    const data = categoryMap.get(category) || { retail: 0, units: 0 };
    return {
      category,
      retail: parseFloat(data.retail.toFixed(2)),
      units: data.units,
      percentRetail: totalRetail > 0 ? parseFloat(((data.retail / totalRetail) * 100).toFixed(2)) : 0,
      percentUnits: totalItems > 0 ? parseFloat(((data.units / totalItems) * 100).toFixed(2)) : 0,
    };
  });
}

export function calculateDeepSKUs(rows: ParsedRow[], totalItems: number, totalRetail: number, limit: number): DeepSKU[] {
  console.log(`[DEBUG] Calculating Deep SKUs (limit: ${limit}) with totalItems:`, totalItems, 'totalRetail:', totalRetail);
  
  const skuMap = new Map<string, { itemDesc: string; qty: number; retail: number }>();

  rows.forEach((row, index) => {
    // Warn on suspicious qty values during aggregation
    if (row.qty > 10000 && index < 5) {
      console.warn(`[DEBUG] Row ${index} has suspicious qty during SKU aggregation:`, {
        dedupKey: row.dedupKey,
        qty: row.qty,
        extendedRetail: row.extendedRetail,
        itemDesc: row.itemDesc.substring(0, 50),
      });
    }
    
    const existing = skuMap.get(row.dedupKey) || { itemDesc: row.itemDesc, qty: 0, retail: 0 };
    skuMap.set(row.dedupKey, {
      itemDesc: existing.itemDesc || row.itemDesc,
      qty: existing.qty + row.qty,
      retail: existing.retail + row.extendedRetail,
    });
  });
  
  console.log(`[DEBUG] SKU map created with ${skuMap.size} unique SKUs`);

  const skus = Array.from(skuMap.entries())
    .map(([dedupKey, data]) => {
      const sku = {
        dedupKey,
        itemDesc: data.itemDesc,
        totalItems: data.qty,
        totalRetail: parseFloat(data.retail.toFixed(2)),
        percentItems: totalItems > 0 ? parseFloat(((data.qty / totalItems) * 100).toFixed(2)) : 0,
        percentRetail: totalRetail > 0 ? parseFloat(((data.retail / totalRetail) * 100).toFixed(2)) : 0,
      };
      
      // Warn on suspicious SKU totals
      if (sku.totalItems > 100000) {
        console.warn(`[DEBUG] Suspicious SKU totalItems:`, sku);
      }
      
      return sku;
    })
    .sort((a, b) => {
      // Sort by qty descending, then by retail descending
      if (b.totalItems !== a.totalItems) {
        return b.totalItems - a.totalItems;
      }
      return b.totalRetail - a.totalRetail;
    })
    .slice(0, limit);

  console.log(`[DEBUG] Top ${limit} Deep SKUs:`, skus.slice(0, 3).map(s => ({
    totalItems: s.totalItems,
    totalRetail: s.totalRetail,
    itemDesc: s.itemDesc.substring(0, 50),
  })));

  return skus;
}

export function analyzeManifest(rows: ParsedRow[]): AnalysisResult {
  console.log('[DEBUG] Starting manifest analysis with', rows.length, 'rows');
  
  const overview = calculateOverview(rows);
  console.log('[DEBUG] Overview calculated:', overview);
  
  const priceBands = calculatePriceBands(rows, overview.totalItems, overview.totalRetailValue);
  console.log('[DEBUG] Price bands calculated:', priceBands.length, 'bands');
  
  const categorySummary = calculateCategorySummary(rows, overview.totalRetailValue, overview.totalItems);
  console.log('[DEBUG] Category summary calculated:', categorySummary.length, 'categories');
  
  const top5DeepSKUs = calculateDeepSKUs(rows, overview.totalItems, overview.totalRetailValue, 5);
  console.log('[DEBUG] Top 5 Deep SKUs calculated:', top5DeepSKUs.length, 'SKUs');
  
  const top10DeepSKUs = calculateDeepSKUs(rows, overview.totalItems, overview.totalRetailValue, 10);
  console.log('[DEBUG] Top 10 Deep SKUs calculated:', top10DeepSKUs.length, 'SKUs');
  
  console.log('[DEBUG] Analysis complete. Final overview:', {
    totalItems: overview.totalItems,
    retail: overview.retail,
    cost: overview.cost,
  });

  return {
    overview,
    priceBands,
    categorySummary,
    top5DeepSKUs,
    top10DeepSKUs,
  };
}

