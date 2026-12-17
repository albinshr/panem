/** Self-hosted illustrations; namespace prevents a fan character from inheriting a cast likeness. */
export function portraitUrl(key: string): string {
  const parts = key.split(':');
  if (parts.length === 2 && /^(person|tribute)$/.test(parts[0]) && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(parts[1]))
    return `/images/faces/${parts[0]}/${parts[1]}.svg`;
  if (parts.length === 3 && parts[0] === 'fan' && /^[1-9]\d?$/.test(parts[1]) && /^fan-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(parts[2]))
    return `/images/faces/fan/${parts[1]}/${parts[2]}.svg`;
  throw new Error(`Invalid portrait identity: ${key}`);
}
