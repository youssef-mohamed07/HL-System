export type BriefFieldType = 'text' | 'textarea' | 'select' | 'multiselect' | 'date' | 'number';

export type BriefFieldDef = {
  key: string;
  label: string;
  type: BriefFieldType;
  required?: boolean;
  options?: string[];
  placeholder?: string;
};

export type BriefTaskBlueprintItem = {
  name: string;
  kind?: 'GENERAL' | 'DESIGN' | 'COPY' | 'SOCIAL' | 'ADS' | 'VIDEO';
};

export type BriefTemplateDef = {
  serviceKey: string;
  name: string;
  description: string;
  fields: BriefFieldDef[];
  taskBlueprint: BriefTaskBlueprintItem[];
};

/** Six Phase-2 brief templates with custom fields + task blueprints. */
export const BRIEF_TEMPLATE_CATALOG: readonly BriefTemplateDef[] = [
  {
    serviceKey: 'social_media',
    name: 'Social Media Brief',
    description: 'Content pillars, platforms, and campaign goals.',
    fields: [
      { key: 'objective', label: 'Campaign objective', type: 'textarea', required: true },
      {
        key: 'platforms',
        label: 'Platforms',
        type: 'multiselect',
        required: true,
        options: ['Instagram', 'Facebook', 'TikTok', 'LinkedIn', 'Twitter', 'Threads'],
      },
      { key: 'tone', label: 'Tone of voice', type: 'text', required: true },
      {
        key: 'postingCadence',
        label: 'Posting cadence',
        type: 'text',
        placeholder: 'e.g. 4x / week',
      },
      { key: 'hashtags', label: 'Hashtag direction', type: 'textarea' },
      { key: 'references', label: 'Reference accounts / links', type: 'textarea' },
    ],
    taskBlueprint: [
      { name: 'Content strategy & pillars', kind: 'SOCIAL' },
      { name: 'Caption copy draft', kind: 'COPY' },
      { name: 'Asset production', kind: 'DESIGN' },
      { name: 'Schedule & publish pack', kind: 'SOCIAL' },
    ],
  },
  {
    serviceKey: 'branding',
    name: 'Branding Brief',
    description: 'Identity, positioning, and brand system intake.',
    fields: [
      { key: 'brandName', label: 'Brand name', type: 'text', required: true },
      { key: 'positioning', label: 'Positioning / promise', type: 'textarea', required: true },
      { key: 'audience', label: 'Target audience', type: 'textarea', required: true },
      {
        key: 'deliverables',
        label: 'Requested deliverables',
        type: 'multiselect',
        options: ['Logo', 'Guidelines', 'Color system', 'Typography', 'Social kit'],
      },
      { key: 'competitors', label: 'Competitors', type: 'textarea' },
      { key: 'mustAvoid', label: 'Must avoid', type: 'textarea' },
    ],
    taskBlueprint: [
      { name: 'Brand audit & research', kind: 'GENERAL' },
      { name: 'Concept exploration', kind: 'DESIGN' },
      { name: 'Logo directions', kind: 'DESIGN' },
      { name: 'Guidelines draft', kind: 'DESIGN' },
    ],
  },
  {
    serviceKey: 'website_development',
    name: 'Website Brief',
    description: 'Sitemap, pages, and functional requirements.',
    fields: [
      {
        key: 'siteType',
        label: 'Site type',
        type: 'select',
        required: true,
        options: ['Marketing', 'E-commerce', 'Portfolio', 'Landing'],
      },
      {
        key: 'pages',
        label: 'Key pages',
        type: 'textarea',
        required: true,
        placeholder: 'Home, About, Services…',
      },
      { key: 'integrations', label: 'Integrations', type: 'textarea' },
      { key: 'seoGoals', label: 'SEO goals', type: 'textarea' },
      { key: 'references', label: 'Reference sites', type: 'textarea' },
      { key: 'goLiveDate', label: 'Target go-live', type: 'date' },
    ],
    taskBlueprint: [
      { name: 'Sitemap & IA', kind: 'GENERAL' },
      { name: 'Wireframes', kind: 'DESIGN' },
      { name: 'UI design', kind: 'DESIGN' },
      { name: 'Frontend build', kind: 'GENERAL' },
      { name: 'QA & launch checklist', kind: 'GENERAL' },
    ],
  },
  {
    serviceKey: 'packaging',
    name: 'Packaging Brief',
    description: 'SKU, dielines, and retail packaging requirements.',
    fields: [
      { key: 'productName', label: 'Product / SKU', type: 'text', required: true },
      { key: 'packFormats', label: 'Pack formats', type: 'textarea', required: true },
      { key: 'dimensions', label: 'Dimensions / dielines', type: 'textarea' },
      { key: 'printSpecs', label: 'Print specs', type: 'textarea' },
      { key: 'regulatory', label: 'Regulatory copy', type: 'textarea' },
      { key: 'shelfContext', label: 'Shelf / retail context', type: 'textarea' },
    ],
    taskBlueprint: [
      { name: 'Packaging research', kind: 'GENERAL' },
      { name: 'Structural concepts', kind: 'DESIGN' },
      { name: 'Artwork production', kind: 'DESIGN' },
      { name: 'Print-ready export', kind: 'DESIGN' },
    ],
  },
  {
    serviceKey: 'photography',
    name: 'Photography Brief',
    description: 'Shot list, styling, and usage rights.',
    fields: [
      {
        key: 'shootType',
        label: 'Shoot type',
        type: 'select',
        required: true,
        options: ['Product', 'Lifestyle', 'Portrait', 'Event'],
      },
      { key: 'shotList', label: 'Shot list', type: 'textarea', required: true },
      { key: 'location', label: 'Location', type: 'text' },
      { key: 'styling', label: 'Styling / props', type: 'textarea' },
      { key: 'usage', label: 'Usage rights', type: 'textarea' },
      { key: 'shootDate', label: 'Preferred shoot date', type: 'date' },
    ],
    taskBlueprint: [
      { name: 'Shot list finalization', kind: 'GENERAL' },
      { name: 'Shoot production', kind: 'GENERAL' },
      { name: 'Selects & retouching', kind: 'DESIGN' },
      { name: 'Delivery package', kind: 'GENERAL' },
    ],
  },
  {
    serviceKey: 'video',
    name: 'Video Brief',
    description: 'Script, duration, and delivery formats.',
    fields: [
      {
        key: 'videoType',
        label: 'Video type',
        type: 'select',
        required: true,
        options: ['Promo', 'Social cutdown', 'Explainer', 'Event recap'],
      },
      {
        key: 'duration',
        label: 'Target duration',
        type: 'text',
        required: true,
        placeholder: 'e.g. 30s / 60s',
      },
      { key: 'message', label: 'Core message', type: 'textarea', required: true },
      { key: 'scriptNotes', label: 'Script / VO notes', type: 'textarea' },
      { key: 'music', label: 'Music direction', type: 'text' },
      {
        key: 'deliverables',
        label: 'Export formats',
        type: 'multiselect',
        options: ['9:16', '1:1', '16:9', 'Subtitles'],
      },
    ],
    taskBlueprint: [
      { name: 'Creative treatment', kind: 'VIDEO' },
      { name: 'Script / storyboard', kind: 'COPY' },
      { name: 'Edit & motion', kind: 'VIDEO' },
      { name: 'Final exports', kind: 'VIDEO' },
    ],
  },
] as const;
