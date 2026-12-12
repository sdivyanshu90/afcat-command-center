import { z } from 'zod';

export const affair=z.object({
  title:z.string().trim().min(1).max(200),
  category:z.enum(['Defence','Science and Technology','International Affairs','National Events','Appointments','Awards and Sports']),
  event:z.string().date(),published:z.string().date(),verified:z.string().date(),
  prompt:z.string().trim().min(8).max(500).optional(),
  summary:z.string().trim().min(12).max(3000),
  url:z.string().url().refine(value=>/^https?:\/\//i.test(value),'Provide an HTTP or HTTPS source.')
});

export function validateAffair(input,today) {
  const entry=affair.parse(input);
  if(entry.verified<entry.published || entry.verified<entry.event || entry.verified>today)
    throw Object.assign(Error('Check the event, publication and verification dates.'),{status:400});
  return entry;
}

// Live editions may already have older seed rows with random IDs, or an
// editor's entry for the same source. Preserve those records on upgrade.
export const installAffairsSql=`INSERT OR IGNORE INTO affairs
  SELECT n.value->>0, n.value->>1 FROM json_each(?) n
  WHERE NOT EXISTS (SELECT 1 FROM affairs a
    WHERE a.body->>'url'=json_extract(n.value->>1,'$.url') AND a.body->>'event'=json_extract(n.value->>1,'$.event'))`;
