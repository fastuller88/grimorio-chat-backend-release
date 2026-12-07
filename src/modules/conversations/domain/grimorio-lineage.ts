export interface GrimorioLineage {
  readonly id: string;
  readonly ownerId: string;
  readonly status: 'active' | 'archived';
  readonly isDefault: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}
