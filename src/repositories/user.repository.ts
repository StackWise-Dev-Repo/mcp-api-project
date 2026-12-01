import type { PublicUser, UserRecord } from "../types/auth.types.js";
import { hashPassword } from "../utils/crypto.js";

const SEEDED_USERS: UserRecord[] = [
  {
    id: "usr_admin_001",
    email: "admin@stackwise.dev",
    name: "StackWise Admin",
    passwordHash: hashPassword("Admin@12345"),
    role: "admin",
    scopes: ["products:read", "products:write", "products:delete", "auth:read"],
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "usr_editor_002",
    email: "editor@stackwise.dev",
    name: "Catalog Editor",
    passwordHash: hashPassword("Editor@12345"),
    role: "editor",
    scopes: ["products:read", "products:write", "auth:read"],
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "usr_viewer_003",
    email: "viewer@stackwise.dev",
    name: "Catalog Viewer",
    passwordHash: hashPassword("Viewer@12345"),
    role: "viewer",
    scopes: ["products:read", "auth:read"],
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

export class UserRepository {
  private readonly users: Map<string, UserRecord>;

  constructor(initialUsers: UserRecord[] = SEEDED_USERS) {
    this.users = new Map(initialUsers.map((user) => [user.id, { ...user }]));
  }

  public async findByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    for (const user of this.users.values()) {
      if (user.email.toLowerCase() === normalized) {
        return { ...user, scopes: [...user.scopes] };
      }
    }
    return null;
  }

  public async findById(id: string): Promise<UserRecord | null> {
    const user = this.users.get(id);
    return user ? { ...user, scopes: [...user.scopes] } : null;
  }

  public toPublicUser(user: UserRecord): PublicUser {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      scopes: [...user.scopes],
    };
  }
}

export const userRepository = new UserRepository();
