"use server";

import { requireSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { photosForExport } from "@/lib/photos";
import { logError } from "@/lib/errors";

export type ReportFilters = {
  startDate: string;
  endDate: string;
  samithiIds: number[];
  wingIds: number[];
  categoryIds: number[];
  activityTypeIds: number[];
};

export async function generateReportAction(filters: ReportFilters, page = 1, limit = 20) {
  try {
    const session = await requireSession();
    if (session.role === "convenor" && session.samithi_id) {
      // Forcefully override samithiIds to the Convenor's own Samithi.
      // TODO: If a Convenor is ever assigned multiple Samithis, this single-value override logic needs revisiting to support an array of authorized IDs.
      filters.samithiIds = [session.samithi_id];
    }

    const { startDate, endDate, samithiIds, wingIds, categoryIds, activityTypeIds } = filters;

    const conditions = ["a.status = 'submitted'"];
    const params: any[] = [];
    let paramCounter = 1;

    if (startDate) {
      conditions.push(`a.activity_date >= $${paramCounter}`);
      params.push(startDate);
      paramCounter++;
    }
    
    if (endDate) {
      conditions.push(`a.activity_date <= $${paramCounter}`);
      params.push(endDate);
      paramCounter++;
    }

    if (samithiIds.length > 0) {
      conditions.push(`a.samithi_id = ANY($${paramCounter})`);
      params.push(samithiIds);
      paramCounter++;
    }

    if (wingIds.length > 0) {
      conditions.push(`a.wing_id = ANY($${paramCounter})`);
      params.push(wingIds);
      paramCounter++;
    }

    if (categoryIds.length > 0) {
      conditions.push(`a.category_id = ANY($${paramCounter})`);
      params.push(categoryIds);
      paramCounter++;
    }

    if (activityTypeIds.length > 0) {
      conditions.push(`a.activity_type_id = ANY($${paramCounter})`);
      params.push(activityTypeIds);
      paramCounter++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    // 1. Fetch Summary Totals
    const summaryQuery = `
      SELECT 
        COUNT(a.id) as total_activities,
        COALESCE(SUM(a.male_participants), 0) as male_participants,
        COALESCE(SUM(a.female_participants), 0) as female_participants,
        COALESCE(SUM(a.children_participants), 0) as children_participants,
        COALESCE(SUM(a.male_sevadals), 0) as male_sevadals,
        COALESCE(SUM(a.female_sevadals), 0) as female_sevadals,
        to_char(MIN(a.activity_date), 'YYYY-MM-DD') as first_date,
        to_char(MAX(a.activity_date), 'YYYY-MM-DD') as last_date
      FROM activities a
      ${whereClause}
    `;
    const summaryRes = await query(summaryQuery, params);
    const summary = summaryRes[0];
    
    // Beneficiaries logic
    const total_beneficiaries = 
      parseInt(summary.male_participants) + 
      parseInt(summary.female_participants) + 
      parseInt(summary.children_participants);
      
    const total_sevadals = 
      parseInt(summary.male_sevadals) + 
      parseInt(summary.female_sevadals);

    // 2. Fetch Breakdowns
    // By Samithi
    const samithiBreakdownQuery = `
      SELECT 
        s.name, 
        s.is_district,
        COUNT(a.id) as count
      FROM activities a
      JOIN samithis s ON a.samithi_id = s.id
      ${whereClause}
      GROUP BY s.id, s.name, s.is_district
      ORDER BY count DESC
    `;
    const samithiBreakdown = await query(samithiBreakdownQuery, params);

    // By Wing
    const wingBreakdownQuery = `
      SELECT 
        w.name, 
        COUNT(a.id) as count
      FROM activities a
      JOIN wings w ON a.wing_id = w.id
      ${whereClause}
      GROUP BY w.id, w.name
      ORDER BY count DESC
    `;
    const wingBreakdown = await query(wingBreakdownQuery, params);

    // By Category
    const categoryBreakdownQuery = `
      SELECT 
        c.name, 
        COUNT(a.id) as count
      FROM activities a
      JOIN categories c ON a.category_id = c.id
      ${whereClause}
      GROUP BY c.id, c.name
      ORDER BY count DESC
    `;
    const categoryBreakdown = await query(categoryBreakdownQuery, params);

    // By Activity Type
    const activityTypeBreakdownQuery = `
      SELECT 
        t.name, 
        COUNT(a.id) as count
      FROM activities a
      JOIN activity_types t ON a.activity_type_id = t.id
      ${whereClause}
      GROUP BY t.id, t.name
      ORDER BY count DESC
    `;
    const activityTypeBreakdown = await query(activityTypeBreakdownQuery, params);

    // 3. Fetch Paginated Detail Data
    const offset = (page - 1) * limit;
    
    // Need to clone params for pagination
    const detailParams = [...params];
    const limitParamIdx = paramCounter;
    const offsetParamIdx = paramCounter + 1;
    detailParams.push(limit);
    detailParams.push(offset);

    const detailQuery = `
      SELECT 
        a.id,
        to_char(a.activity_date, 'YYYY-MM-DD') AS activity_date,
        a.activity_time,
        a.end_time,
        a.location_name,
        a.location_map_link,
        s.name AS samithi_name,
        w.name AS wing_name,
        c.name AS category_name,
        t.name AS activity_type_name,
        COALESCE(a.submitted_by_name, u.name) AS submitted_by_name,
        a.submitted_by,
        COALESCE(a.male_participants, 0) + COALESCE(a.female_participants, 0) + COALESCE(a.children_participants, 0) AS total_beneficiaries,
        COALESCE(a.male_sevadals, 0) + COALESCE(a.female_sevadals, 0) AS total_sevadals,
        a.remarks,
        a.male_participants,
        a.female_participants,
        a.children_participants,
        a.male_sevadals,
        a.female_sevadals,
        a.custom_fields
      FROM activities a
      JOIN samithis s ON a.samithi_id = s.id
      JOIN wings w ON a.wing_id = w.id
      JOIN categories c ON a.category_id = c.id
      JOIN activity_types t ON a.activity_type_id = t.id
      LEFT JOIN users u ON a.submitted_by = u.id
      ${whereClause}
      ORDER BY a.activity_date DESC, a.created_at DESC
      LIMIT $${limitParamIdx} OFFSET $${offsetParamIdx}
    `;
    const details = await query(detailQuery, detailParams);

    return {
      success: true,
      summary: {
        ...summary,
        total_beneficiaries,
        total_sevadals
      },
      breakdowns: {
        samithi: samithiBreakdown,
        wing: wingBreakdown,
        category: categoryBreakdown,
        activityType: activityTypeBreakdown,
      },
      details,
      pagination: {
        page,
        limit,
        total: parseInt(summary.total_activities)
      }
    };
  } catch (error: any) {
    if (error?.digest?.startsWith('NEXT_REDIRECT')) {
      throw error;
    }
    await logError("generateReportAction", error);
    return { success: false, error: "A server error occurred while generating the report." };
  }
}

// maxRows: optional cap (the Official PDF uses one; Excel export gets every row).
// opts.photos: also return each activity's photo links (Excel export embeds them).
export async function exportReportAction(filters: ReportFilters, maxRows?: number, opts?: { photos?: boolean }) {
  try {
    const session = await requireSession();
    if (session.role === "convenor" && session.samithi_id) {
      // Forcefully override samithiIds to the Convenor's own Samithi.
      // TODO: If a Convenor is ever assigned multiple Samithis, this single-value override logic needs revisiting to support an array of authorized IDs.
      filters.samithiIds = [session.samithi_id];
    }

    const { startDate, endDate, samithiIds, wingIds, categoryIds, activityTypeIds } = filters;

    const conditions = ["a.status = 'submitted'"];
    const params: any[] = [];
    let paramCounter = 1;

    if (startDate) {
      conditions.push(`a.activity_date >= $${paramCounter}`);
      params.push(startDate);
      paramCounter++;
    }
    
    if (endDate) {
      conditions.push(`a.activity_date <= $${paramCounter}`);
      params.push(endDate);
      paramCounter++;
    }

    if (samithiIds.length > 0) {
      conditions.push(`a.samithi_id = ANY($${paramCounter})`);
      params.push(samithiIds);
      paramCounter++;
    }

    if (wingIds.length > 0) {
      conditions.push(`a.wing_id = ANY($${paramCounter})`);
      params.push(wingIds);
      paramCounter++;
    }

    if (categoryIds.length > 0) {
      conditions.push(`a.category_id = ANY($${paramCounter})`);
      params.push(categoryIds);
      paramCounter++;
    }

    if (activityTypeIds.length > 0) {
      conditions.push(`a.activity_type_id = ANY($${paramCounter})`);
      params.push(activityTypeIds);
      paramCounter++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    // Fetch Full Unpaginated Detail Data for export
    const detailQuery = `
      SELECT 
        a.id,
        to_char(a.activity_date, 'YYYY-MM-DD') AS activity_date,
        a.activity_time,
        a.end_time,
        a.location_name,
        a.location_map_link,
        s.name AS samithi_name,
        w.name AS wing_name,
        c.name AS category_name,
        t.name AS activity_type_name,
        COALESCE(a.submitted_by_name, u.name) AS submitted_by_name,
        a.submitted_by,
        a.male_participants,
        a.female_participants,
        a.children_participants,
        COALESCE(a.male_participants, 0) + COALESCE(a.female_participants, 0) + COALESCE(a.children_participants, 0) AS total_beneficiaries,
        a.male_sevadals,
        a.female_sevadals,
        COALESCE(a.male_sevadals, 0) + COALESCE(a.female_sevadals, 0) AS total_sevadals,
        a.remarks,
        a.custom_fields,
        (SELECT COUNT(*)::int FROM activity_photos p WHERE p.activity_id = a.id) AS photo_count
      FROM activities a
      JOIN samithis s ON a.samithi_id = s.id
      JOIN wings w ON a.wing_id = w.id
      JOIN categories c ON a.category_id = c.id
      JOIN activity_types t ON a.activity_type_id = t.id
      LEFT JOIN users u ON a.submitted_by = u.id
      ${whereClause}
      ORDER BY a.activity_date DESC, a.created_at DESC
    `;
    const limit = Number.isInteger(maxRows) && (maxRows as number) > 0 ? (maxRows as number) : null;
    const data = await query(
      limit ? `${detailQuery} LIMIT $${paramCounter}` : detailQuery,
      limit ? [...params, limit] : params
    );
    if (opts?.photos) {
      // Only for activities that have photos; links are signed (see src/lib/photos.ts).
      const withPhotos = data.filter((r: any) => r.photo_count > 0).map((r: any) => r.id);
      const photos = await photosForExport(withPhotos);
      return data.map((r: any) => ({ ...r, photos: photos.get(r.id) ?? [] }));
    }
    return data;
  } catch (error: any) {
    if (error?.digest?.startsWith('NEXT_REDIRECT')) {
      throw error;
    }
    await logError("exportReportAction", error);
    throw error;
  }
}
