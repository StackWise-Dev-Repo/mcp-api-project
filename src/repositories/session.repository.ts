import type { SessionRecord } from "../types/auth.types.js";

export class SessionRepository {
  private readonly sessionsByHash = new Map<string, SessionRecord>();
  private readonly hashesByFamily = new Map<string, Set<string>>();

  public async create(session: SessionRecord): Promise<SessionRecord> {
    const record: SessionRecord = { ...session };
    this.sessionsByHash.set(record.tokenHash, record);

    let familySet = this.hashesByFamily.get(record.familyId);
    if (!familySet) {
      familySet = new Set<string>();
      this.hashesByFamily.set(record.familyId, familySet);
    }
    familySet.add(record.tokenHash);

    return { ...record };
  }

  public async findByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
    const session = this.sessionsByHash.get(tokenHash);
    return session ? { ...session } : null;
  }

  public async markRotated(
    tokenHash: string,
    replacedByHash: string,
    revokedAt: string,
  ): Promise<SessionRecord | null> {
    const session = this.sessionsByHash.get(tokenHash);
    if (!session) {
      return null;
    }

    session.revokedAt = revokedAt;
    session.replacedByHash = replacedByHash;
    return { ...session };
  }

  public async revokeFamily(familyId: string, revokedAt: string): Promise<number> {
    const hashes = this.hashesByFamily.get(familyId);
    if (!hashes) {
      return 0;
    }

    let revokedCount = 0;
    for (const hash of hashes) {
      const session = this.sessionsByHash.get(hash);
      if (session && session.revokedAt === null) {
        session.revokedAt = revokedAt;
        revokedCount += 1;
      }
    }

    return revokedCount;
  }
}

export const sessionRepository = new SessionRepository();
