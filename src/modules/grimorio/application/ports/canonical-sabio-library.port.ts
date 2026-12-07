export const CANONICAL_SABIO_LIBRARY = Symbol('CANONICAL_SABIO_LIBRARY');

export interface CanonicalSabioDocument {
  readonly id: string;
  readonly title: string;
  readonly version: string;
  readonly contentHash: string;
  readonly content: string;
  readonly aliases: readonly string[];
  readonly tags: readonly string[];
  readonly selectionDescription: string;
}

export interface CanonicalSabioLibrary {
  readonly releaseVersion: string;
  readonly base: readonly CanonicalSabioDocument[];
  readonly contextual: readonly CanonicalSabioDocument[];
}

export interface SabioOrganismLibrary {
  readonly releaseVersion: string;
  readonly permanent: readonly CanonicalSabioDocument[];
  readonly narrative: readonly CanonicalSabioDocument[];
}

export interface CanonicalSabioLibraryPort {
  load(): CanonicalSabioLibrary;
  loadOrganism(): SabioOrganismLibrary;
}
