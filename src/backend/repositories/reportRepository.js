import { query } from '../db/pool.js';

function buildSkillGapSummary(items, targetLabel) {
  const totalRequired = items.length;
  const matchedSkills = items.filter((item) => item.gap_level === 0);
  const missingSkills = items
    .filter((item) => item.gap_level > 0)
    .map((item) => ({
      ...item,
      status: item.current_level === 0 ? 'missing' : 'below_target',
    }));

  const mustHaveGapCount = missingSkills.filter((item) => item.importance === 'must_have').length;
  const totalRequiredPoints = items.reduce((sum, item) => sum + item.required_level, 0);
  const earnedPoints = items.reduce(
    (sum, item) => sum + Math.min(item.current_level, item.required_level),
    0
  );

  // Henüz yetkinlik beklentisi tanımlanmamış hedef için yanıltıcı %100 üretme
  const readinessScorePct =
    totalRequiredPoints > 0 ? Math.round((earnedPoints / totalRequiredPoints) * 100) : 0;
  const matchedRatioPct =
    totalRequired > 0 ? Math.round((matchedSkills.length / totalRequired) * 100) : 0;

  const topPriorities = missingSkills.slice(0, 3).map((item) => item.skill_name);

  let recommendation;
  if (totalRequired === 0) {
    recommendation = `${targetLabel} için henüz tanımlı yetkinlik beklentisi bulunmamaktadır.`;
  } else if (missingSkills.length === 0) {
    recommendation = `Öğrenci, ${targetLabel} için tanımlı tüm yetkinlik beklentilerini eksiksiz karşılamaktadır.`;
  } else if (mustHaveGapCount > 0) {
    recommendation = `${targetLabel} hedefi için ${mustHaveGapCount} zorunlu yetkinlik açığı bulunuyor. Öncelikli odaklanılması gereken alanlar: ${topPriorities.join(', ')}.`;
  } else {
    recommendation = `Tüm zorunlu beklentiler karşılanıyor; ek avantaj için şu yetkinlikler geliştirilebilir: ${topPriorities.join(', ')}.`;
  }

  return {
    summary: {
      total_required: totalRequired,
      matched_count: matchedSkills.length,
      gap_count: missingSkills.length,
      must_have_gap_count: mustHaveGapCount,
      matched_ratio_pct: matchedRatioPct,
      readiness_score_pct: readinessScorePct,
      recommendation,
    },
    matched_skills: matchedSkills,
    missing_skills: missingSkills,
  };
}

export async function getReportOptions({ studentId = null } = {}) {
  const studentsQuery =
    studentId !== null
      ? query(
          `SELECT id, full_name, department, grade_level
           FROM users
           WHERE role = 'student' AND id = $1
           ORDER BY id ASC`,
          [studentId]
        )
      : query(
          `SELECT id, full_name, department, grade_level
           FROM users
           WHERE role = 'student'
           ORDER BY id ASC`
        );

  const [studentsRes, sectorsRes, rolesRes] = await Promise.all([
    studentsQuery,
    query(
      `SELECT id, name, description
       FROM sectors
       ORDER BY id ASC`
    ),
    query(
      `SELECT r.id, r.sector_id, s.name AS sector_name, r.title, r.seniority_target
       FROM career_roles r
       JOIN sectors s ON s.id = r.sector_id
       ORDER BY r.id ASC`
    ),
  ]);

  return {
    students: studentsRes.rows,
    sectors: sectorsRes.rows,
    roles: rolesRes.rows,
  };
}

export async function getSkillGapByRole(studentId, roleId) {
  const [studentRes, roleRes] = await Promise.all([
    query(
      `SELECT id, full_name, department, grade_level
       FROM users
       WHERE id = $1 AND role = 'student'`,
      [studentId]
    ),
    query(
      `SELECT r.id, r.title, r.seniority_target, r.sector_id, s.name AS sector_name
       FROM career_roles r
       JOIN sectors s ON s.id = r.sector_id
       WHERE r.id = $1`,
      [roleId]
    ),
  ]);

  const student = studentRes.rows[0];
  if (!student) return { notFound: 'student' };

  const role = roleRes.rows[0];
  if (!role) return { notFound: 'role' };

  const skillsRes = await query(
    `SELECT sk.id AS skill_id,
            sk.name AS skill_name,
            sk.category,
            rs.required_level,
            rs.importance,
            COALESCE(ss.proficiency_level, 0) AS current_level,
            ss.acquired_via,
            GREATEST(rs.required_level - COALESCE(ss.proficiency_level, 0), 0) AS gap_level
     FROM role_skills rs
     JOIN skills sk ON sk.id = rs.skill_id
     LEFT JOIN student_skills ss
       ON ss.skill_id = rs.skill_id AND ss.user_id = $1
     WHERE rs.role_id = $2
     ORDER BY
       CASE WHEN rs.importance = 'must_have' THEN 0 ELSE 1 END,
       gap_level DESC,
       sk.name ASC`,
    [studentId, roleId]
  );

  const items = skillsRes.rows.map((row) => ({
    skill_id: Number(row.skill_id),
    skill_name: row.skill_name,
    category: row.category,
    required_level: Number(row.required_level),
    importance: row.importance,
    current_level: Number(row.current_level),
    acquired_via: row.acquired_via || null,
    gap_level: Number(row.gap_level),
  }));

  const analysis = buildSkillGapSummary(items, role.title);

  return {
    mode: 'role',
    student,
    target: {
      type: 'role',
      id: role.id,
      title: role.title,
      seniority_target: role.seniority_target,
      sector_id: role.sector_id,
      sector_name: role.sector_name,
    },
    ...analysis,
  };
}

export async function getSkillGapBySector(studentId, sectorId) {
  const [studentRes, sectorRes, roleCountRes] = await Promise.all([
    query(
      `SELECT id, full_name, department, grade_level
       FROM users
       WHERE id = $1 AND role = 'student'`,
      [studentId]
    ),
    query(
      `SELECT id, name, description
       FROM sectors
       WHERE id = $1`,
      [sectorId]
    ),
    query(
      `SELECT COUNT(*)::INT AS role_count
       FROM career_roles
       WHERE sector_id = $1`,
      [sectorId]
    ),
  ]);

  const student = studentRes.rows[0];
  if (!student) return { notFound: 'student' };

  const sector = sectorRes.rows[0];
  if (!sector) return { notFound: 'sector' };

  const skillsRes = await query(
    `SELECT sk.id AS skill_id,
            sk.name AS skill_name,
            sk.category,
            MAX(rs.required_level)::INT AS required_level,
            CASE WHEN BOOL_OR(rs.importance = 'must_have') THEN 'must_have' ELSE 'nice_to_have' END AS importance,
            COUNT(DISTINCT r.id)::INT AS demanded_by_role_count,
            COALESCE(ss.proficiency_level, 0)::INT AS current_level,
            ss.acquired_via,
            GREATEST(MAX(rs.required_level) - COALESCE(ss.proficiency_level, 0), 0)::INT AS gap_level
     FROM career_roles r
     JOIN role_skills rs ON rs.role_id = r.id
     JOIN skills sk ON sk.id = rs.skill_id
     LEFT JOIN student_skills ss
       ON ss.skill_id = sk.id AND ss.user_id = $1
     WHERE r.sector_id = $2
     GROUP BY sk.id, sk.name, sk.category, ss.proficiency_level, ss.acquired_via
     ORDER BY
       CASE WHEN BOOL_OR(rs.importance = 'must_have') THEN 0 ELSE 1 END,
       demanded_by_role_count DESC,
       gap_level DESC,
       sk.name ASC`,
    [studentId, sectorId]
  );

  const items = skillsRes.rows.map((row) => ({
    skill_id: Number(row.skill_id),
    skill_name: row.skill_name,
    category: row.category,
    required_level: Number(row.required_level),
    importance: row.importance,
    demanded_by_role_count: Number(row.demanded_by_role_count),
    current_level: Number(row.current_level),
    acquired_via: row.acquired_via || null,
    gap_level: Number(row.gap_level),
  }));

  const analysis = buildSkillGapSummary(items, `${sector.name} sektörü`);

  return {
    mode: 'sector',
    student,
    target: {
      type: 'sector',
      id: sector.id,
      name: sector.name,
      role_count: Number(roleCountRes.rows[0].role_count),
    },
    ...analysis,
  };
}

export async function getTopDemandedSkills(filters = {}) {
  const roleParams = [];
  const roleConditions = [];
  if (filters.sector_id !== undefined) {
    roleParams.push(filters.sector_id);
    roleConditions.push(`r.sector_id = $${roleParams.length}`);
  }
  const roleWhere = roleConditions.length > 0 ? `WHERE ${roleConditions.join(' AND ')}` : '';

  const internshipParams = [];
  const internshipConditions = [];
  if (filters.sector_id !== undefined) {
    internshipParams.push(filters.sector_id);
    internshipConditions.push(`c.sector_id = $${internshipParams.length}`);
  }
  const internshipWhere =
    internshipConditions.length > 0 ? `WHERE ${internshipConditions.join(' AND ')}` : '';

  // Birleşik sorgu parametreleri (özet istatistikleri LIMIT kesilmeden önce hesaplanır)
  const params = [];
  let sectorRoleClause = '';
  let sectorInternshipClause = '';
  if (filters.sector_id !== undefined) {
    params.push(filters.sector_id);
    const idx = params.length;
    sectorRoleClause = `WHERE r.sector_id = $${idx}`;
    sectorInternshipClause = `WHERE c.sector_id = $${idx}`;
  }

  let categoryClause = '';
  if (filters.category) {
    params.push(filters.category);
    categoryClause = `AND sk.category = $${params.length}`;
  }

  const limit = filters.limit || 10;

  const [totalsRes, skillsRes] = await Promise.all([
    Promise.all([
      query(`SELECT COUNT(*)::INT AS total_roles FROM career_roles r ${roleWhere}`, roleParams),
      query(
        `SELECT COUNT(*)::INT AS total_internships
         FROM internships i
         JOIN companies c ON c.id = i.company_id
         ${internshipWhere}`,
        internshipParams
      ),
      query(`SELECT COUNT(*)::INT AS total_students FROM users WHERE role = 'student'`),
    ]),
    query(
      `WITH role_demand AS (
         SELECT rs.skill_id,
                COUNT(DISTINCT rs.role_id)::INT AS role_demand_count,
                COUNT(DISTINCT rs.role_id) FILTER (WHERE rs.importance = 'must_have')::INT AS must_have_count,
                ROUND(AVG(rs.required_level)::NUMERIC, 2) AS avg_required_level
         FROM role_skills rs
         JOIN career_roles r ON r.id = rs.role_id
         ${sectorRoleClause}
         GROUP BY rs.skill_id
       ),
       internship_usage AS (
         SELECT is2.skill_id,
                COUNT(DISTINCT is2.internship_id)::INT AS internship_usage_count,
                ROUND(AVG(is2.usage_level)::NUMERIC, 2) AS avg_internship_usage
         FROM internship_skills is2
         JOIN internships i ON i.id = is2.internship_id
         JOIN companies c ON c.id = i.company_id
         ${sectorInternshipClause}
         GROUP BY is2.skill_id
       ),
       student_supply AS (
         SELECT ss.skill_id,
                COUNT(DISTINCT ss.user_id)::INT AS student_count,
                COUNT(DISTINCT ss.user_id) FILTER (WHERE ss.proficiency_level >= 3)::INT AS proficient_student_count
         FROM student_skills ss
         JOIN users u ON u.id = ss.user_id AND u.role = 'student'
         GROUP BY ss.skill_id
       )
       SELECT sk.id AS skill_id,
              sk.name AS skill_name,
              sk.category,
              COALESCE(rd.role_demand_count, 0)::INT AS role_demand_count,
              COALESCE(rd.must_have_count, 0)::INT AS must_have_count,
              COALESCE(rd.avg_required_level, 0)::FLOAT AS avg_required_level,
              COALESCE(iu.internship_usage_count, 0)::INT AS internship_usage_count,
              COALESCE(iu.avg_internship_usage, 0)::FLOAT AS avg_internship_usage,
              COALESCE(ss.student_count, 0)::INT AS student_count,
              COALESCE(ss.proficient_student_count, 0)::INT AS proficient_student_count
       FROM skills sk
       LEFT JOIN role_demand rd ON rd.skill_id = sk.id
       LEFT JOIN internship_usage iu ON iu.skill_id = sk.id
       LEFT JOIN student_supply ss ON ss.skill_id = sk.id
       WHERE (COALESCE(rd.role_demand_count, 0) > 0 OR COALESCE(iu.internship_usage_count, 0) > 0)
         ${categoryClause}
       ORDER BY role_demand_count DESC, must_have_count DESC, internship_usage_count DESC, sk.name ASC`,
      params
    ),
  ]);

  const totalRoles = Number(totalsRes[0].rows[0].total_roles);
  const totalInternships = Number(totalsRes[1].rows[0].total_internships);
  const totalStudents = Number(totalsRes[2].rows[0].total_students);

  const allItems = skillsRes.rows.map((row) => {
    const roleDemandCount = Number(row.role_demand_count);
    const mustHaveCount = Number(row.must_have_count);
    const proficientCount = Number(row.proficient_student_count);
    const roleDemandPct =
      totalRoles > 0 ? Math.min(100, Math.round((roleDemandCount / totalRoles) * 100)) : 0;
    const studentCoveragePct =
      totalStudents > 0 ? Math.min(100, Math.round((proficientCount / totalStudents) * 100)) : 0;

    let priorityStatus = 'balanced';
    if (mustHaveCount >= 2 && studentCoveragePct < 50) {
      priorityStatus = 'critical';
    } else if (roleDemandCount >= 2 && studentCoveragePct < 70) {
      priorityStatus = 'high';
    }

    return {
      skill_id: Number(row.skill_id),
      skill_name: row.skill_name,
      category: row.category,
      role_demand_count: roleDemandCount,
      role_demand_pct: roleDemandPct,
      must_have_count: mustHaveCount,
      avg_required_level: Number(row.avg_required_level),
      internship_usage_count: Number(row.internship_usage_count),
      avg_internship_usage: Number(row.avg_internship_usage),
      student_count: Number(row.student_count),
      proficient_student_count: proficientCount,
      student_coverage_pct: studentCoveragePct,
      priority_status: priorityStatus,
    };
  });

  const categoryBreakdown = allItems.reduce((acc, item) => {
    acc[item.category] = (acc[item.category] || 0) + 1;
    return acc;
  }, {});

  const criticalSkills = allItems.filter((item) => item.priority_status === 'critical');
  const topSkill = allItems[0] || null;
  const items = allItems.slice(0, limit);

  const insight = topSkill
    ? `İncelenen ${totalRoles} pozisyon ve ${totalInternships} staj kaydında en yüksek talep "${topSkill.skill_name}" yetkinliğinde (${topSkill.role_demand_count} rolde isteniyor, %${topSkill.student_coverage_pct} yetkin öğrenci oranı). Toplam ${criticalSkills.length} yetkinlik kritik arz-talep açığı gösteriyor.`
    : 'Seçilen filtrelere uygun talep verisi bulunamadı.';

  return {
    report_type: 'top_demanded_skills',
    filters: {
      sector_id: filters.sector_id ?? null,
      category: filters.category ?? null,
      limit,
    },
    summary: {
      total_roles_analyzed: totalRoles,
      total_internships_analyzed: totalInternships,
      total_students: totalStudents,
      total_matched_skills: allItems.length,
      critical_skill_count: criticalSkills.length,
      top_skill: topSkill ? topSkill.skill_name : null,
      category_breakdown: categoryBreakdown,
      insight,
    },
    items,
  };
}

export async function getStudentSkillGaps(filters = {}) {
  const roleParams = [];
  const roleConditions = [];

  if (filters.sector_id !== undefined) {
    roleParams.push(filters.sector_id);
    roleConditions.push(`r.sector_id = $${roleParams.length}`);
  }
  if (filters.role_id !== undefined) {
    roleParams.push(filters.role_id);
    roleConditions.push(`r.id = $${roleParams.length}`);
  }

  const configuredRoleFilter = `EXISTS (SELECT 1 FROM role_skills rs0 WHERE rs0.role_id = r.id)`;
  const rolesWhereClause = `WHERE ${[configuredRoleFilter, ...roleConditions].join(' AND ')}`;

  const [studentsRes, rolesRes, matrixRes] = await Promise.all([
    query(
      `SELECT id, full_name, department, grade_level
       FROM users
       WHERE role = 'student'
       ORDER BY id ASC`
    ),
    query(
      `SELECT r.id, r.title, r.sector_id, s.name AS sector_name
       FROM career_roles r
       JOIN sectors s ON s.id = r.sector_id
       ${rolesWhereClause}
       ORDER BY r.id ASC`,
      roleParams
    ),
    query(
      `SELECT u.id AS student_id,
              u.full_name AS student_name,
              u.department,
              u.grade_level,
              r.id AS role_id,
              r.title AS role_title,
              sk.id AS skill_id,
              sk.name AS skill_name,
              sk.category,
              rs.required_level,
              rs.importance,
              COALESCE(ss.proficiency_level, 0)::INT AS current_level,
              GREATEST(rs.required_level - COALESCE(ss.proficiency_level, 0), 0)::INT AS gap_level
       FROM users u
       CROSS JOIN career_roles r
       JOIN role_skills rs ON rs.role_id = r.id
       JOIN skills sk ON sk.id = rs.skill_id
       LEFT JOIN student_skills ss
         ON ss.user_id = u.id AND ss.skill_id = sk.id
       WHERE u.role = 'student'
         ${roleConditions.length > 0 ? `AND ${roleConditions.join(' AND ')}` : ''}
       ORDER BY u.id ASC, r.id ASC, sk.id ASC`,
      roleParams
    ),
  ]);

  const students = studentsRes.rows;
  const roles = rolesRes.rows;
  const rows = matrixRes.rows;

  // 1. En sık görülen yetkinlik boşlukları (yalnızca anlık görüntüdeki öğrenci/rol kümesiyle sınırlı)
  const validStudentIds = new Set(students.map((s) => Number(s.id)));
  const validRoleIds = new Set(roles.map((r) => Number(r.id)));
  const gapMap = new Map();
  for (const row of rows) {
    if (Number(row.gap_level) <= 0) continue;
    const sid = Number(row.student_id);
    const rid = Number(row.role_id);
    if (!validStudentIds.has(sid) || !validRoleIds.has(rid)) continue;
    const key = Number(row.skill_id);
    if (!gapMap.has(key)) {
      gapMap.set(key, {
        skill_id: key,
        skill_name: row.skill_name,
        category: row.category,
        affectedStudents: new Set(),
        affectedRoles: new Set(),
        mustHaveRoles: new Set(),
        gapSum: 0,
        gapCount: 0,
      });
    }
    const entry = gapMap.get(key);
    entry.affectedStudents.add(sid);
    entry.affectedRoles.add(rid);
    if (row.importance === 'must_have') {
      entry.mustHaveRoles.add(rid);
    }
    entry.gapSum += Number(row.gap_level);
    entry.gapCount += 1;
  }

  const totalStudents = students.length;
  const mostCommonGaps = [...gapMap.values()]
    .map((g) => ({
      skill_id: g.skill_id,
      skill_name: g.skill_name,
      category: g.category,
      affected_student_count: g.affectedStudents.size,
      affected_student_pct:
        totalStudents > 0
          ? Math.min(100, Math.round((g.affectedStudents.size / totalStudents) * 100))
          : 0,
      affected_role_count: g.affectedRoles.size,
      must_have_role_count: g.mustHaveRoles.size,
      avg_gap_level: Number((g.gapSum / g.gapCount).toFixed(2)),
    }))
    .sort(
      (a, b) =>
        b.affected_student_count - a.affected_student_count ||
        b.must_have_role_count - a.must_have_role_count ||
        b.avg_gap_level - a.avg_gap_level ||
        a.skill_name.localeCompare(b.skill_name, 'tr')
    )
    .slice(0, 10);

  // 2. Öğrenci bazlı hazırlık ve en uygun rol özeti
  const studentRoleStats = new Map();
  for (const row of rows) {
    const sId = Number(row.student_id);
    const rId = Number(row.role_id);
    if (!studentRoleStats.has(sId)) {
      studentRoleStats.set(sId, new Map());
    }
    const roleMap = studentRoleStats.get(sId);
    if (!roleMap.has(rId)) {
      roleMap.set(rId, {
        role_id: rId,
        role_title: row.role_title,
        requiredPoints: 0,
        earnedPoints: 0,
        missingSkills: [],
      });
    }
    const stat = roleMap.get(rId);
    const req = Number(row.required_level);
    const cur = Number(row.current_level);
    stat.requiredPoints += req;
    stat.earnedPoints += Math.min(cur, req);
    if (req > cur) {
      stat.missingSkills.push({
        skill_name: row.skill_name,
        gap_level: req - cur,
        importance: row.importance,
      });
    }
  }

  const studentReadiness = students.map((student) => {
    const roleMap = studentRoleStats.get(Number(student.id)) || new Map();
    const evaluatedRoles = [...roleMap.values()].map((r) => ({
      role_id: r.role_id,
      role_title: r.role_title,
      readiness_pct:
        r.requiredPoints > 0 ? Math.round((r.earnedPoints / r.requiredPoints) * 100) : 0,
      gap_count: r.missingSkills.length,
      top_missing_skills: r.missingSkills
        .sort(
          (a, b) =>
            (a.importance === 'must_have' ? 0 : 1) - (b.importance === 'must_have' ? 0 : 1) ||
            b.gap_level - a.gap_level ||
            a.skill_name.localeCompare(b.skill_name, 'tr')
        )
        .slice(0, 3)
        .map((m) => m.skill_name),
    }));

    evaluatedRoles.sort(
      (a, b) =>
        b.readiness_pct - a.readiness_pct ||
        a.gap_count - b.gap_count ||
        a.role_id - b.role_id
    );
    const bestFit = evaluatedRoles[0] || null;
    const avgReadinessPct =
      evaluatedRoles.length > 0
        ? Math.round(
            evaluatedRoles.reduce((sum, r) => sum + r.readiness_pct, 0) / evaluatedRoles.length
          )
        : 0;

    return {
      student_id: Number(student.id),
      full_name: student.full_name,
      department: student.department,
      grade_level: student.grade_level,
      avg_readiness_pct: avgReadinessPct,
      best_fit_role: bestFit
        ? {
            role_id: bestFit.role_id,
            role_title: bestFit.role_title,
            readiness_pct: bestFit.readiness_pct,
            gap_count: bestFit.gap_count,
            priority_gaps: bestFit.top_missing_skills,
          }
        : null,
    };
  });

  const avgBestFitPct =
    studentReadiness.length > 0
      ? Math.round(
          studentReadiness.reduce(
            (sum, s) => sum + (s.best_fit_role ? s.best_fit_role.readiness_pct : 0),
            0
          ) / studentReadiness.length
        )
      : 0;

  const readyAbove70Count = studentReadiness.filter(
    (s) => s.best_fit_role && s.best_fit_role.readiness_pct >= 70
  ).length;

  const topPrioritySkills = mostCommonGaps.slice(0, 3).map((g) => g.skill_name);
  const insight =
    roles.length === 0
      ? 'Seçilen kriterlere uygun yetkinlik haritası tanımlı pozisyon bulunamadı.'
      : `${totalStudents} öğrenci ${roles.length} pozisyon üzerinden değerlendirildi. En uygun hedef rollerde ortalama hazırlık oranı %${avgBestFitPct} (${readyAbove70Count}/${totalStudents} öğrenci %70 ve üzeri hazır). Müfredat ve staj hazırlığı için öncelikli geliştirme alanları: ${topPrioritySkills.join(', ') || 'yok'}.`;

  return {
    report_type: 'student_skill_gaps',
    filters: {
      sector_id: filters.sector_id ?? null,
      role_id: filters.role_id ?? null,
    },
    summary: {
      total_students: totalStudents,
      total_roles_evaluated: roles.length,
      avg_best_fit_readiness_pct: avgBestFitPct,
      students_ready_above_70_count: readyAbove70Count,
      top_priority_skills: topPrioritySkills,
      insight,
    },
    most_common_gaps: mostCommonGaps,
    student_readiness: studentReadiness,
  };
}
