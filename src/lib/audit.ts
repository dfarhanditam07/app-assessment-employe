import { execute } from './mysql';
import { AuthUser } from './auth';

export async function logAudit(
  actor: Pick<AuthUser, 'nik' | 'nama' | 'role'> | null,
  action: string,
  module: string,
  targetId?: string | number | null,
  details?: string
) {
  try {
    await execute(
      `INSERT INTO audit_logs (actor_nik, actor_nama, actor_role, action, module, target_id, details)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        actor?.nik || 'system',
        actor?.nama || 'System',
        actor?.role || 'system',
        action,
        module,
        targetId !== undefined && targetId !== null ? String(targetId) : null,
        details || null,
      ]
    );
  } catch (error) {
    console.warn('Audit log insert failed:', error);
  }
}
