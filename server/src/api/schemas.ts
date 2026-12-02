import { z } from 'zod';

const isHttpUrl = (value: string): boolean => {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

/** Empty, or an http(s) URL. Rejects javascript:, data: and other schemes a client could render as a link. */
export const sourceUrlSchema = z.string().trim().max(2_048)
  .refine((value) => value === '' || isHttpUrl(value), 'Must be an http(s) URL');

export const titleSchema = z.string().trim().min(1).max(500);
export const descriptionSchema = z.string().max(20_000);
export const categorySchema = z.string().max(200);
export const tagsSchema = z.array(z.string().max(100)).max(100);
