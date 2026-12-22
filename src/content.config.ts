import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/** To add a post, put a .md file in src/content/blog. `demo` is optional and shows an experiment above the text. */
const blog = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    demo: z.enum(['machines', 'physics', 'clock']).optional(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { blog };
