import { NextApiRequest, NextApiResponse } from 'next';
import { RowDataPacket } from 'mysql2/promise';
import { query, SqlParam } from '@/lib/mysql';
import { isAdminRole, requireAuth } from '@/lib/auth';

interface CountRow extends RowDataPacket {
  total: number;
  uniqueParticipants: number;
}

interface StyleRow extends RowDataPacket {
  _id: string;
  count: number;
}

interface AvgRow extends RowDataPacket {
  telling: number | null;
  selling: number | null;
  participating: number | null;
  delegating: number | null;
}

interface DateRow extends RowDataPacket {
  _id: string;
  count: number;
}

interface UnitRow extends RowDataPacket {
  unit_kerja: string;
  count: number;
}

interface RecentRow extends RowDataPacket {
  id: number;
  nik: string;
  nama: string;
  unit_kerja: string;
  leadership_style: string;
  created_at: Date;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ message: `Method ${req.method} Not Allowed` });
  }

  const authUser = requireAuth(req, res);
  if (!authUser) return;

  try {
    const isAdmin = isAdminRole(authUser.role);
    const userFilter = isAdmin ? '' : 'WHERE nik = ?';
    const userParams: SqlParam[] = isAdmin ? [] : [authUser.nik];

    const [
      countRows,
      styleStats,
      scoreStats,
      weeklyStats,
      unitStats,
      recentRows,
      userCountRows,
    ] = await Promise.all([
      query<CountRow[]>(
        `SELECT COUNT(*) AS total, COUNT(DISTINCT nik) AS uniqueParticipants FROM assessments ${userFilter}`,
        userParams
      ),
      query<StyleRow[]>(
        `SELECT leadership_style AS _id, COUNT(*) AS count FROM assessments ${userFilter} GROUP BY leadership_style ORDER BY count DESC`,
        userParams
      ),
      query<AvgRow[]>(
        `SELECT
          AVG(telling_score) AS telling,
          AVG(selling_score) AS selling,
          AVG(participating_score) AS participating,
          AVG(delegating_score) AS delegating
         FROM assessments ${userFilter}`,
        userParams
      ),
      query<DateRow[]>(
        `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS _id, COUNT(*) AS count
         FROM assessments
         WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 14 DAY)
         ${isAdmin ? '' : 'AND nik = ?'}
         GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')
         ORDER BY _id ASC`,
        userParams
      ),
      query<UnitRow[]>(
        `SELECT COALESCE(NULLIF(unit_kerja, ''), 'Umum') AS unit_kerja, COUNT(*) AS count
         FROM assessments ${userFilter}
         GROUP BY COALESCE(NULLIF(unit_kerja, ''), 'Umum')
         ORDER BY count DESC
         LIMIT 6`,
        userParams
      ),
      query<RecentRow[]>(
        `SELECT id, nik, nama, unit_kerja, leadership_style, created_at
         FROM assessments ${userFilter}
         ORDER BY created_at DESC
         LIMIT 5`,
        userParams
      ),
      isAdmin
        ? query<(RowDataPacket & { totalUsers: number })[]>(
            'SELECT COUNT(*) AS totalUsers FROM users WHERE is_active = 1'
          )
        : Promise.resolve([]),
    ]);

    const score = scoreStats[0] || {
      telling: 0,
      selling: 0,
      participating: 0,
      delegating: 0,
    };

    return res.status(200).json({
      totalAssessments: Number(countRows[0]?.total || 0),
      uniqueParticipants: Number(countRows[0]?.uniqueParticipants || 0),
      totalUsers: isAdmin ? Number(userCountRows[0]?.totalUsers || 0) : 1,
      styleDistribution: styleStats.map(style => ({
        _id: style._id,
        count: Number(style.count),
      })),
      averageScores: {
        avgTelling: Number(Number(score.telling || 0).toFixed(2)),
        avgSelling: Number(Number(score.selling || 0).toFixed(2)),
        avgParticipating: Number(Number(score.participating || 0).toFixed(2)),
        avgDelegating: Number(Number(score.delegating || 0).toFixed(2)),
      },
      assessmentsByDate: weeklyStats.map(item => ({
        _id: item._id,
        count: Number(item.count),
      })),
      unitKerjaDistribution: unitStats.map(item => ({
        unit_kerja: item.unit_kerja,
        count: Number(item.count),
      })),
      recentAssessments: recentRows,
    });
  } catch (error) {
    console.error('Dashboard Stats Error:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}
