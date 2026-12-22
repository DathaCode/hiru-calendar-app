import { HttpError, type ApiEvent } from './http';

export interface StaffUser {
  username: string;
  groups: string[];
  canEdit: boolean;
  canPublish: boolean;
}

/**
 * API Gateway has already checked the Cognito token. Here we read who it is and
 * which groups they are in. HTTP APIs pass the groups claim as "[a b]" text.
 */
export function getUser(event: ApiEvent): StaffUser {
  const claims = event.requestContext.authorizer?.jwt?.claims ?? {};
  const raw = claims['cognito:groups'];
  let groups: string[] = [];
  if (Array.isArray(raw)) groups = raw.map(String);
  else if (typeof raw === 'string') groups = raw.replace(/^\[|\]$/g, '').split(/[\s,]+/).filter(Boolean);

  const canPublish = groups.includes('publishers');
  const canEdit = canPublish || groups.includes('editors');
  return {
    username: String(claims.email ?? claims.username ?? claims.sub ?? 'unknown'),
    groups,
    canEdit,
    canPublish,
  };
}

export function requireEditor(user: StaffUser) {
  if (!user.canEdit) {
    throw new HttpError(403, 'Your account is not in the editors or publishers group.');
  }
}

export function requirePublisher(user: StaffUser) {
  if (!user.canPublish) {
    throw new HttpError(403, 'Only publishers can publish to the app.');
  }
}
