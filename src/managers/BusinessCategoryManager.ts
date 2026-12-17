import { renderBusinessThumbnailDataUrl } from '../lib/businessAssetRenderer3D';
import {
  NEON_BUSINESS_CATEGORIES,
  type NeonBusinessCategoryDef,
  type NeonBusinessCategoryId,
} from '../shared/neonCatalog';

// ==========================================
// 5. BusinessCategoryManager — 15 Unique 3D Business Assets (Zero Reuse)
// ==========================================
export class BusinessCategoryManager {
  static getAllCategories(): NeonBusinessCategoryDef[] {
    return NEON_BUSINESS_CATEGORIES;
  }

  static getById(id: NeonBusinessCategoryId): NeonBusinessCategoryDef {
    return NEON_BUSINESS_CATEGORIES.find((c) => c.id === id) || NEON_BUSINESS_CATEGORIES[0];
  }

  /**
   * Returns a guaranteed unique visual asset URL for each of the 15 business categories:
   * - 6 flagship categories use bespoke generated 3D artwork
   * - 9 remaining categories use bespoke handcrafted Three.js PBR studio renders (cached WebP/PNG)
   * Zero duplicate images across all 15 categories!
   */
  static getUniqueAssetUrl(category: NeonBusinessCategoryDef): string {
    if (category.assetMode === 'generated_image' && category.assetPath) {
      return category.assetPath;
    }
    return renderBusinessThumbnailDataUrl(category.id);
  }

  static preloadStudioThumbnails(): Record<NeonBusinessCategoryId, string> {
    const out = {} as Record<NeonBusinessCategoryId, string>;
    for (const cat of NEON_BUSINESS_CATEGORIES) {
      out[cat.id] = this.getUniqueAssetUrl(cat);
    }
    return out;
  }
}
