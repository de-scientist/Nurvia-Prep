export interface ReferenceNoteEntry {
  label: string;
  value: string;
  isUrl: boolean;
}

export interface ParsedReferenceNote {
  kind: 'empty' | 'structured' | 'text';
  entries: ReferenceNoteEntry[];
  text: string;
}

export function formatReferenceKeyLabel(rawKey: string): string;
export function parseReferenceNote(rawResources: string | null | undefined): ParsedReferenceNote;
