/**
 * Tiny CSV reader for the Data Pack files (no extra library needed).
 * Handles quoted fields such as "Very professional, came on time."
 * Returns an array of objects keyed by the header row.
 */
import fs from 'fs';

export function readCsv(filePath) {
  const text = fs.readFileSync(filePath, 'utf8').replace(/^﻿/, ''); // strip BOM if present
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  const headers = parseLine(lines[0]);

  return lines.slice(1).map((line) => {
    const values = parseLine(line);
    return Object.fromEntries(headers.map((h, i) => [h, (values[i] ?? '').trim()]));
  });
}

/** Split one CSV line on commas that are NOT inside double quotes. */
function parseLine(line) {
  const out = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      // "" inside quotes is an escaped quote character
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      out.push(current);
      current = '';
    } else current += ch;
  }
  out.push(current);
  return out;
}
