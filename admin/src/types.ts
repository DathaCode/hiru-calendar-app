export * from '../../shared/content';

/** Fields the API adds to every stored item. */
export interface Audit {
  id: string;
  updatedAt: string;
  updatedBy: string;
}

export interface Me {
  username: string;
  groups: string[];
  canEdit: boolean;
  canPublish: boolean;
}

export interface FileChange {
  path: string;
  status: 'new' | 'changed' | 'removed';
  version: number;
}

export interface PublishPreview {
  changes: FileChange[];
  publishedAt?: string;
  publishedBy?: string;
}
