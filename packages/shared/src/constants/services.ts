/**
 * Agency service catalog keys.
 * New services are added here + DB seed — core architecture stays unchanged.
 */
export const ServiceKeys = {
  SOCIAL_MEDIA: 'social_media',
  BRANDING_PACKAGING: 'branding_packaging',
  /** Alias used by brief templates (maps to branding workstream). */
  BRANDING: 'branding',
  WEBSITE_DEVELOPMENT: 'website_development',
  PACKAGING: 'packaging',
  PHOTOGRAPHY: 'photography',
  VIDEO: 'video',
} as const;

export type ServiceKey = (typeof ServiceKeys)[keyof typeof ServiceKeys];

export const SERVICE_CATALOG: ReadonlyArray<{
  key: ServiceKey;
  name: string;
  description: string;
}> = [
  {
    key: ServiceKeys.SOCIAL_MEDIA,
    name: 'Social Media',
    description: 'Social media strategy, content, and community management',
  },
  {
    key: ServiceKeys.BRANDING_PACKAGING,
    name: 'Branding & Packaging',
    description: 'Brand identity, packaging design, and visual systems',
  },
  {
    key: ServiceKeys.BRANDING,
    name: 'Branding',
    description: 'Brand identity, guidelines, and visual systems',
  },
  {
    key: ServiceKeys.WEBSITE_DEVELOPMENT,
    name: 'Website Development',
    description: 'Website design, development, and maintenance',
  },
  {
    key: ServiceKeys.PACKAGING,
    name: 'Packaging',
    description: 'Packaging design, dielines, and print-ready artwork',
  },
  {
    key: ServiceKeys.PHOTOGRAPHY,
    name: 'Photography',
    description: 'Product, lifestyle, and campaign photography',
  },
  {
    key: ServiceKeys.VIDEO,
    name: 'Video',
    description: 'Promo, social, and motion video production',
  },
] as const;
