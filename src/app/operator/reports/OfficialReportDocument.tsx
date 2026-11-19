import React from 'react';
import { Document, Page, Text, View, StyleSheet, Font } from '@react-pdf/renderer';
import { FIELD_LABELS } from "@/lib/labels";
import { formatDate } from "@/lib/format";

// Activities per <Page> element in the details section (about one printed page each).
const DETAIL_CHUNK = 6;

// Register a standard font if needed, but defaults work for simple text
// Create styles
const styles = StyleSheet.create({
  page: {
    padding: 30,
    fontSize: 10,
    fontFamily: 'Helvetica',
    // No page-wide lineHeight: in @react-pdf 4.x it breaks the fixed "Page X of Y"
    // footer once the report runs past a few pages ("unsupported number" error).
    // Line spacing is set on each activity block below instead.
    color: '#333333',
  },
  header: {
    marginBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#6b0000',
    paddingBottom: 10,
    textAlign: 'center',
  },
  orgTitle: {
    fontSize: 18,
    fontFamily: 'Helvetica-Bold',
    color: '#000',
    marginBottom: 4,
  },
  districtTitle: {
    fontSize: 14,
    fontFamily: 'Helvetica-Bold',
    marginBottom: 8,
  },
  reportTitle: {
    fontSize: 12,
    color: '#6b0000',
    fontFamily: 'Helvetica-Bold',
    marginBottom: 4,
  },
  metadata: {
    fontSize: 9,
    color: '#555555',
  },
  sectionTitle: {
    fontSize: 12,
    fontFamily: 'Helvetica-Bold',
    marginTop: 20,
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#cccccc',
    paddingBottom: 4,
  },
  // Table Styles
  table: {
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    borderStyle: 'solid',
    borderWidth: 1,
    borderColor: '#cccccc',
    borderBottomWidth: 0,
    borderRightWidth: 0,
  },
  tableRow: {
    flexDirection: 'row',
  },
  tableHeader: {
    backgroundColor: '#f3f4f6',
    fontFamily: 'Helvetica-Bold',
  },
  tableCell: {
    padding: 5,
    borderStyle: 'solid',
    borderWidth: 1,
    borderColor: '#cccccc',
    borderTopWidth: 0,
    borderLeftWidth: 0,
  },
  col1: { width: '15%' }, // Date
  col2: { width: '15%' }, // Samithi
  col3: { width: '15%' }, // Wing
  col4: { width: '15%' }, // Category
  col5: { width: '15%' }, // Activity Type
  col6: { width: '10%' }, // Beneficiaries
  col7: { width: '15%' }, // Sevadals

  // Grid layout for summaries
  summaryGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  summaryBox: {
    width: '23%',
    borderWidth: 1,
    borderColor: '#cccccc',
    padding: 10,
    textAlign: 'center',
  },
  summaryBoxTitle: {
    fontSize: 9,
    color: '#666666',
    marginBottom: 4,
  },
  summaryBoxValue: {
    fontSize: 16,
    fontFamily: 'Helvetica-Bold',
    color: '#000',
    marginBottom: 4,
  },
  summaryBoxSub: {
    fontSize: 7,
    color: '#666666',
  },

  // Breakdown Grid
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 20,
  },
  breakdownCol: {
    flex: 1,
  },
  breakdownTable: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#cccccc',
    borderBottomWidth: 0,
    borderRightWidth: 0,
  },
  breakdownCellName: {
    flex: 3,
    padding: 5,
    borderWidth: 1,
    borderColor: '#cccccc',
    borderTopWidth: 0,
    borderLeftWidth: 0,
  },
  breakdownCellValue: {
    flex: 1,
    padding: 5,
    borderWidth: 1,
    borderColor: '#cccccc',
    borderTopWidth: 0,
    borderLeftWidth: 0,
    textAlign: 'right',
  },

  pageNumber: {
    position: 'absolute',
    fontSize: 9,
    bottom: 20,
    left: 0,
    right: 0,
    textAlign: 'center',
    color: '#888888',
  },
});

type OfficialReportDocumentProps = {
  data: any; // { summary, breakdowns, details }
  filters: any; // { startDate, endDate, ... }
  filterNames: any; // { samithis: string[], wings: string[], ... }
};

export default function OfficialReportDocument({ data, filters, filterNames }: OfficialReportDocumentProps) {
  const { summary, breakdowns, details, fieldDefinitions = [] } = data;

  const dateRangeStr = filters.startDate || filters.endDate
    ? `${filters.startDate || 'Beginning'} to ${filters.endDate || 'Present'}`
    : 'All Time';

  const filterStrings = [];
  if (filterNames.samithis?.length) filterStrings.push(`Samithis: ${filterNames.samithis.join(', ')}`);
  if (filterNames.wings?.length) filterStrings.push(`Wings: ${filterNames.wings.join(', ')}`);
  if (filterNames.categories?.length) filterStrings.push(`Categories: ${filterNames.categories.join(', ')}`);
  if (filterNames.activityTypes?.length) filterStrings.push(`Activity Types: ${filterNames.activityTypes.join(', ')}`);

  // One activity block (kept together on one page).
  const renderActivity = (activity: any, index: number) => {
      const dateStr = activity.activity_date ? formatDate(activity.activity_date) : 'N/A';
      return (
        <View key={`act-${activity.id}-${index}`} style={{ lineHeight: 1.4, marginBottom: 15, paddingBottom: 15, borderBottomWidth: 1, borderBottomColor: '#dddddd' }} wrap={false}>
          {/* Header Line */}
          <View style={{ flexDirection: 'row', backgroundColor: '#f9f9f9', padding: 6, marginBottom: 6 }}>
            <Text style={{ fontFamily: 'Helvetica-Bold', flex: 1 }}>
              {dateStr} | {activity.samithi_name}
            </Text>
            <Text style={{ flex: 2, textAlign: 'right', color: '#555' }}>
              {activity.wing_name} &gt; {activity.category_name} &gt; {activity.activity_type_name}
            </Text>
          </View>

          {/* Meta details */}
          <View style={{ flexDirection: 'row', marginBottom: 4, paddingHorizontal: 6 }}>
            <Text style={{ flex: 1 }}>
              <Text style={{ fontFamily: 'Helvetica-Bold' }}>Location:</Text> {activity.location_name || 'N/A'}
            </Text>
            {/* Time field doesn't exist in original schema, but we'll include it defensively */}
            <Text style={{ flex: 1 }}>
              <Text style={{ fontFamily: 'Helvetica-Bold' }}>Time:</Text> {activity.activity_time || 'N/A'}
            </Text>
          </View>

          {/* Beneficiary breakdown */}
          <View style={{ flexDirection: 'row', marginBottom: 4, paddingHorizontal: 6 }}>
            <Text style={{ flex: 1 }}>
              <Text style={{ fontFamily: 'Helvetica-Bold' }}>Beneficiaries:</Text> Male: {activity.male_participants || 0} | Female: {activity.female_participants || 0} | Children: {activity.children_participants || 0} | Total: {activity.total_beneficiaries}
            </Text>
          </View>

          {/* Sevadal breakdown */}
          <View style={{ flexDirection: 'row', marginBottom: 8, paddingHorizontal: 6 }}>
            <Text style={{ flex: 1 }}>
              <Text style={{ fontFamily: 'Helvetica-Bold' }}>Sevadals:</Text> Male: {activity.male_sevadals || 0} | Female: {activity.female_sevadals || 0} | Total: {activity.total_sevadals}
            </Text>
            <Text style={{ flex: 1, textAlign: 'right' }}>
              <Text style={{ fontFamily: 'Helvetica-Bold' }}>Submitted by:</Text> {activity.submitted_by_name || `User ID ${activity.submitted_by || 'Unknown'}`}
            </Text>
          </View>

          {/* Remarks */}
          <View style={{ paddingHorizontal: 6, marginBottom: 4 }}>
            <Text style={{ fontFamily: 'Helvetica-Bold', marginBottom: 2 }}>Remarks:</Text>
            <Text style={{ color: '#444' }}>{activity.remarks || 'No remarks provided.'}</Text>
          </View>

          {/* Additional Details (Custom Fields) */}
          {(() => {
            if (!activity.custom_fields) return null;
            let parsed = activity.custom_fields;
            if (typeof parsed === 'string') {
              try { parsed = JSON.parse(parsed); } catch (e) { return null; }
            }
            const keys = Object.keys(parsed);
            if (keys.length === 0) return null;

            return (
              <View style={{ paddingHorizontal: 6 }}>
                <Text style={{ fontFamily: 'Helvetica-Bold', marginBottom: 2 }}>Additional Details:</Text>
                {keys.map((key: string) => {
                  const fd = fieldDefinitions.find((f: any) => f.field_key === key);
                  const label = fd ? fd.label : key;
                  const value = parsed[key];
                  return (
                    <Text key={key} style={{ color: '#444', marginBottom: 1 }}>
                      - <Text style={{ fontFamily: 'Helvetica-Bold' }}>{label}:</Text> {String(value)}
                    </Text>
                  );
                })}
              </View>
            );
          })()}
        </View>
      );
  };

  const pageFooter = (
    <Text style={styles.pageNumber} render={({ pageNumber, totalPages }) => (
      `Page ${pageNumber} of ${totalPages}`
    )} fixed />
  );

  // Activities are split over several <Page> elements. One huge page made @react-pdf re-measure
  // everything at each page break: 500 activities took 77s (Vercel stops at 60s). Each chunk
  // still flows onto extra physical pages if it does not fit.
  const chunks: any[][] = [];
  for (let i = 0; i < details.length; i += DETAIL_CHUNK) chunks.push(details.slice(i, i + DETAIL_CHUNK));
  if (chunks.length === 0) chunks.push([]);

  return (
    <Document>
      <Page size="A4" style={styles.page}>

        {/* COVER / HEADER SECTION */}
        <View style={styles.header}>
          <Text style={styles.orgTitle}>Sri Sathya Sai Seva Organisations - Tamil Nadu</Text>
          <Text style={styles.districtTitle}>Coimbatore District</Text>
          <Text style={styles.reportTitle}>OFFICIAL ACTIVITY REPORT</Text>
          <Text style={styles.metadata}>Period: {dateRangeStr}</Text>
          {filterStrings.length > 0 && (
            <Text style={[styles.metadata, { marginTop: 4 }]}>
              Filters Applied: {filterStrings.join(' | ')}
            </Text>
          )}
        </View>

        {/* SUMMARY SECTION */}
        <Text style={styles.sectionTitle}>Summary Totals</Text>
        <View style={styles.summaryGrid}>
          <View style={styles.summaryBox}>
            <Text style={styles.summaryBoxTitle}>Total Activities</Text>
            <Text style={styles.summaryBoxValue}>{summary.total_activities}</Text>
          </View>
          <View style={styles.summaryBox}>
            <Text style={styles.summaryBoxTitle}>{FIELD_LABELS.total_beneficiaries}</Text>
            <Text style={styles.summaryBoxValue}>{summary.total_beneficiaries}</Text>
            <Text style={styles.summaryBoxSub}>
              {summary.male_participants} M | {summary.female_participants} F | {summary.children_participants} C
            </Text>
          </View>
          <View style={styles.summaryBox}>
            <Text style={styles.summaryBoxTitle}>{FIELD_LABELS.total_sevadals}</Text>
            <Text style={styles.summaryBoxValue}>{summary.total_sevadals}</Text>
            <Text style={styles.summaryBoxSub}>
              {summary.male_sevadals} M | {summary.female_sevadals} F
            </Text>
          </View>
          <View style={styles.summaryBox}>
            <Text style={styles.summaryBoxTitle}>Participating Samithis</Text>
            <Text style={styles.summaryBoxValue}>{breakdowns.samithi.length}</Text>
          </View>
        </View>

        {/* BREAKDOWN SECTIONS */}
        <View style={styles.breakdownRow}>
          {breakdowns.wing.length > 0 && (
            <View style={styles.breakdownCol}>
              <Text style={styles.sectionTitle}>Activities by Wing</Text>
              <View style={styles.breakdownTable}>
                {breakdowns.wing.map((w: any) => (
                  <View style={styles.tableRow} key={w.name}>
                    <Text style={styles.breakdownCellName}>{w.name}</Text>
                    <Text style={styles.breakdownCellValue}>{w.count}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {breakdowns.samithi.length > 0 && (
            <View style={styles.breakdownCol}>
              <Text style={styles.sectionTitle}>Activities by Samithi</Text>
              <View style={styles.breakdownTable}>
                {breakdowns.samithi.map((s: any) => (
                  <View style={styles.tableRow} key={s.name}>
                    <Text style={styles.breakdownCellName}>{s.name}</Text>
                    <Text style={styles.breakdownCellValue}>{s.count}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
        </View>

        {pageFooter}
      </Page>

      {/* FULL DETAIL SECTION (record blocks, one <Page> per chunk) */}
      {chunks.map((chunk, ci) => (
        <Page key={`details-${ci}`} size="A4" style={styles.page}>
          {ci === 0 && (
            <Text style={styles.sectionTitle}>Detailed Activities Log ({details.length} Activities)</Text>
          )}
          {ci === 0 && Number(summary.total_activities) > details.length && (
            <Text style={{ fontSize: 9, color: '#6b0000', marginBottom: 10 }}>
              This report covers {summary.total_activities} activities. The log below lists the latest {details.length};
              the totals above include all of them. Use Export Excel for the complete list.
            </Text>
          )}
          {chunk.map((activity: any, i: number) => renderActivity(activity, ci * DETAIL_CHUNK + i))}
          {details.length === 0 && (
            <View style={{ padding: 10, textAlign: "center" }}>
              <Text>No activities found matching these criteria.</Text>
            </View>
          )}
          {pageFooter}
        </Page>
      ))}
    </Document>
  );
}
