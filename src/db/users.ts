import { db } from './index.ts';
import { users } from './schema.ts';
import { eq } from 'drizzle-orm';

export async function getOrCreateUser(uid: string, email: string, displayName?: string, photoUrl?: string) {
  try {
    // Check if user already exists
    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing.length > 0) {
      // Update details
      const updated = await db.update(users)
        .set({
          email,
          displayName: displayName || existing[0].displayName,
          photoUrl: photoUrl || existing[0].photoUrl,
        })
        .where(eq(users.uid, uid))
        .returning();
      return updated[0];
    }

    // Insert new user under the default organization
    const result = await db.insert(users)
      .values({
        uid,
        email,
        displayName,
        photoUrl,
        role: 'tech',
        organizationId: '11111111-1111-1111-1111-111111111111', // Link to default tenant
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error("Database query failed for getOrCreateUser:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}
