import { z } from 'astro/zod';

export const letters = {
  road: { label: 'Road sign', css: "'Overpass Variable', system-ui, sans-serif" },
  soft: { label: 'Soft', css: "'Nunito Variable', system-ui, sans-serif" },
  strong: { label: 'Strong', css: "'Archivo Variable', system-ui, sans-serif" },
} as const;
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
export const lookSchema = z.object({ accent: color, sky: color, ground: color, letters: z.enum(['road', 'soft', 'strong']) });
