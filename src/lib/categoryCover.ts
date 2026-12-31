import barbershopCover from '../assets/images/cat_barbershop_cover_1798713307296.jpg';
import hairSalonCover from '../assets/images/cat_hair_salon_cover_1798713307319.jpg';
import beautySalonCover from '../assets/images/cat_beauty_salon_cover_1798713307439.jpg';
import nailStudioCover from '../assets/images/cat_nail_studio_cover_1798713307356.jpg';
import spaCover from '../assets/images/cat_spa_cover_1798713307654.jpg';
import type { BusinessCategory, PublicBusinessRecord } from '../types/sokostyle';

export const CATEGORY_FALLBACK_COVERS: Record<BusinessCategory, string> = {
  barbershop: barbershopCover,
  hair_salon: hairSalonCover,
  beauty_salon: beautySalonCover,
  nail_studio: nailStudioCover,
  spa: spaCover,
  other: hairSalonCover,
};

/**
 * Returns the salon's own uploaded cover photo or first gallery photo when available,
 * falling back to a crisp local category studio photograph so directory cards never look empty.
 */
export function getSalonCardCover(biz: Pick<PublicBusinessRecord, 'coverImageUrl' | 'galleryItems' | 'galleryUrls' | 'category'>): {
  src: string;
  isFallback: boolean;
} {
  const realCover = biz.coverImageUrl?.trim();
  if (realCover) return { src: realCover, isFallback: false };
  const firstGalleryItem = biz.galleryItems?.[0]?.imageUrl?.trim();
  if (firstGalleryItem) return { src: firstGalleryItem, isFallback: false };
  const firstGalleryUrl = biz.galleryUrls?.[0]?.trim();
  if (firstGalleryUrl) return { src: firstGalleryUrl, isFallback: false };
  return {
    src: CATEGORY_FALLBACK_COVERS[biz.category] ?? hairSalonCover,
    isFallback: true,
  };
}
