import React from 'react';
import { Document, Page, Text, View, StyleSheet, Image, Font } from '@react-pdf/renderer';
import { FIELD_LABELS } from "@/lib/labels";
import { formatDate } from "@/lib/format";

// Official Activity Report (A4). Page 1: header, period, totals and breakdowns.
// Then the Activity Log: one card per activity with its details, extra fields and photos (embedded images).
// Notes for @react-pdf 4.x:
// - Images are passed as data URLs: with {data: Buffer} the library looks images up by a lossy text form of
//   the bytes, so two different photos could be merged (seen: 191 of 201 images in a 200-photo test).
// - No lineHeight (page-wide it breaks the fixed "Page X of Y" footer; on text it double-spaces lines).
// - The log is split over many <Page> elements: one huge page made @react-pdf re-measure everything at
//   each break (500 activities took 77 s, Vercel stops at 60 s). Activities are packed onto pages by an
//   estimate of their height (estimateHeight), so pages are filled without gaps; if an estimate is short,
//   the card simply flows onto an extra page.

// Whole words only (no "Of- fice" hyphenation).
Font.registerHyphenationCallback((word) => [word]);

const PAGE_CONTENT_HEIGHT = 842 - 32 - 44; // A4 minus top and bottom padding
// The "Other" category's required field (migration 2026-11-30_other_category): what the convenor typed.
const OTHER_NAME_KEY = 'other_category_name';

const MAROON = '#6b0000';
const GOLD = '#b8860b';
const INK = '#222222';
const MUTED = '#666666';
const LINE = '#d9d9d9';
const SOFT = '#f7f3ee';

const styles = StyleSheet.create({
  page: { paddingTop: 32, paddingBottom: 44, paddingHorizontal: 32, fontSize: 9.5, fontFamily: 'Helvetica', color: INK },

  // Header (page 1)
  header: { flexDirection: 'row', alignItems: 'center', paddingBottom: 10, borderBottomWidth: 2, borderBottomColor: MAROON },
  logo: { width: 54, height: 50, marginRight: 12 },
  headerText: { flex: 1 },
  orgTitle: { fontSize: 15, fontFamily: 'Helvetica-Bold', color: INK },
  districtTitle: { fontSize: 11.5, fontFamily: 'Helvetica-Bold', color: MAROON, marginTop: 2 },
  reportTitle: { fontSize: 10, fontFamily: 'Helvetica-Bold', color: GOLD, marginTop: 3, letterSpacing: 1 },
  metaBox: { marginTop: 10, padding: 8, backgroundColor: SOFT, borderLeftWidth: 3, borderLeftColor: GOLD },
  metaRow: { flexDirection: 'row', marginBottom: 2 },
  metaLabel: { width: 70, fontFamily: 'Helvetica-Bold', color: MUTED },
  metaValue: { flex: 1 },

  sectionTitle: { fontSize: 11, fontFamily: 'Helvetica-Bold', color: MAROON, marginTop: 16, marginBottom: 6, paddingBottom: 3, borderBottomWidth: 1, borderBottomColor: LINE },

  // Totals
  statRow: { flexDirection: 'row', justifyContent: 'space-between' },
  statBox: { width: '32%', borderWidth: 1, borderColor: LINE, borderTopWidth: 3, borderTopColor: MAROON, paddingVertical: 8, paddingHorizontal: 6, alignItems: 'center' },
  statLabel: { fontSize: 8, color: MUTED, marginBottom: 3, textAlign: 'center' },
  statValue: { fontSize: 17, fontFamily: 'Helvetica-Bold', color: INK },
  statSub: { fontSize: 7.5, color: MUTED, marginTop: 3, textAlign: 'center' },

  // Tables
  twoCol: { flexDirection: 'row', justifyContent: 'space-between' },
  half: { width: '48.5%' },
  table: { borderWidth: 1, borderColor: LINE, borderBottomWidth: 0 },
  th: { flexDirection: 'row', backgroundColor: MAROON },
  thText: { color: '#ffffff', fontFamily: 'Helvetica-Bold', fontSize: 8.5, paddingVertical: 4, paddingHorizontal: 5 },
  tr: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: LINE },
  trAlt: { backgroundColor: '#fafafa' },
  td: { paddingVertical: 3.5, paddingHorizontal: 5, fontSize: 8.5 },
  tdName: { flex: 1 },
  tdNum: { width: 52, textAlign: 'right' },

  // Activity cards
  card: { marginBottom: 12, borderWidth: 1, borderColor: LINE },
  cardHead: { flexDirection: 'row', alignItems: 'center', backgroundColor: MAROON, paddingVertical: 5, paddingHorizontal: 7 },
  cardNo: { color: '#f3d9a4', fontFamily: 'Helvetica-Bold', fontSize: 9, marginRight: 8 },
  cardTitle: { color: '#ffffff', fontFamily: 'Helvetica-Bold', fontSize: 10, flex: 1 },
  cardDate: { color: '#ffffff', fontSize: 9 },
  cardPathRow: { flexDirection: 'row', flexWrap: 'wrap', paddingVertical: 4, paddingHorizontal: 7, backgroundColor: SOFT },
  cardPathItem: { fontSize: 8.5, color: INK, marginRight: 16 },
  cardPathLabel: { fontFamily: 'Helvetica-Bold', color: MUTED },
  cardBody: { paddingVertical: 6, paddingHorizontal: 7 },
  kvRow: { flexDirection: 'row', flexWrap: 'wrap' },
  kv: { width: '50%', flexDirection: 'row', marginBottom: 3, paddingRight: 6 },
  kvWide: { width: '100%', flexDirection: 'row', marginBottom: 3 },
  k: { width: 86, fontFamily: 'Helvetica-Bold', color: MUTED },
  v: { flex: 1 },
  subTitle: { fontFamily: 'Helvetica-Bold', color: MAROON, fontSize: 9, marginTop: 5, marginBottom: 3 },
  countTable: { flexDirection: 'row', borderWidth: 1, borderColor: LINE },
  countCell: { flex: 1, alignItems: 'center', paddingVertical: 3, borderRightWidth: 1, borderRightColor: LINE },
  countCellLast: { flex: 1, alignItems: 'center', paddingVertical: 3 },
  countLabel: { fontSize: 7, color: MUTED },
  countValue: { fontSize: 10, fontFamily: 'Helvetica-Bold' },
  remarks: { color: '#444444' },
  photoRow: { flexDirection: 'row', marginTop: 6 },
  photo: { width: 126, height: 94.5, marginRight: 6, objectFit: 'cover', borderWidth: 1, borderColor: LINE },

  note: { fontSize: 8.5, color: MAROON, marginBottom: 8, padding: 6, backgroundColor: SOFT },

  footer: { position: 'absolute', bottom: 18, left: 32, right: 32, flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: LINE, paddingTop: 5, fontSize: 7.5, color: '#888888' },
});

type OfficialReportDocumentProps = {
  data: any; // { summary, breakdowns, details, fieldDefinitions, photoInfo, logo }
  filters: any; // { startDate, endDate, ... }
  filterNames: any; // { samithis: string[], wings: string[], ... }
};

const n = (v: any) => Number(v || 0);

function BreakdownTable({ title, rows, nameHeader }: { title: string; rows: any[]; nameHeader: string }) {
  return (
    <View>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.table}>
        <View style={styles.th}>
          <Text style={[styles.thText, styles.tdName]}>{nameHeader}</Text>
          <Text style={[styles.thText, styles.tdNum]}>Activities</Text>
        </View>
        {rows.map((r: any, i: number) => (
          <View key={`${title}-${r.name}-${i}`} style={i % 2 ? [styles.tr, styles.trAlt] : styles.tr} wrap={false}>
            <Text style={[styles.td, styles.tdName]}>{r.name}</Text>
            <Text style={[styles.td, styles.tdNum]}>{r.count}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Counts({ cells }: { cells: [string, any][] }) {
  return (
    <View style={styles.countTable}>
      {cells.map(([label, value], i) => (
        <View key={label} style={i === cells.length - 1 ? styles.countCellLast : styles.countCell}>
          <Text style={styles.countLabel}>{label}</Text>
          <Text style={styles.countValue}>{n(value)}</Text>
        </View>
      ))}
    </View>
  );
}

export default function OfficialReportDocument({ data, filters, filterNames }: OfficialReportDocumentProps) {
  const { summary, breakdowns, details, fieldDefinitions = [], photoInfo, logo } = data;

  // Period: the chosen dates; with no dates chosen, the months the activities actually cover
  // (e.g. "Jan 2026 - Feb 2026"), never a vague "All time".
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthYear = (ymd: string) => `${MONTHS[Number(ymd.slice(5, 7)) - 1]} ${ymd.slice(0, 4)}`;
  const first: string | null = summary.first_date || null;
  const last: string | null = summary.last_date || null;
  let period: string;
  if (filters.startDate || filters.endDate) {
    const from = filters.startDate ? formatDate(filters.startDate) : first ? formatDate(first) : '';
    const to = filters.endDate ? formatDate(filters.endDate) : last ? formatDate(last) : '';
    period = from && to ? `${from} to ${to}` : from || to || 'No activities';
  } else if (first && last) {
    period = monthYear(first) === monthYear(last) ? monthYear(first) : `${monthYear(first)} - ${monthYear(last)}`;
  } else {
    period = 'No activities';
  }

  const filterStrings: string[] = [];
  if (filterNames.samithis?.length) filterStrings.push(`Samithis: ${filterNames.samithis.join(', ')}`);
  if (filterNames.wings?.length) filterStrings.push(`Wings: ${filterNames.wings.join(', ')}`);
  if (filterNames.categories?.length) filterStrings.push(`Categories: ${filterNames.categories.join(', ')}`);
  if (filterNames.activityTypes?.length) filterStrings.push(`Activity Types: ${filterNames.activityTypes.join(', ')}`);

  const samithiRows: any[] = breakdowns.samithi || [];

  // Extra fields in the order set by the admin (sort_order), then any others.
  const orderedFields = (custom: Record<string, any>) => {
    const keys = Object.keys(custom || {});
    const known = fieldDefinitions.filter((f: any) => keys.includes(f.field_key));
    const seen = new Set(known.map((f: any) => f.field_key));
    return [
      ...known.map((f: any) => ({ label: f.label, type: f.field_type, value: custom[f.field_key] })),
      ...keys.filter((k) => !seen.has(k)).map((k) => ({ label: k, type: 'text', value: custom[k] })),
    ];
  };

  const footer = (
    <View style={styles.footer} fixed>
      <Text>Coimbatore District · Activity Report</Text>
      <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
    </View>
  );

  const renderActivity = (a: any, index: number) => {
    let custom = a.custom_fields;
    if (typeof custom === 'string') { try { custom = JSON.parse(custom); } catch { custom = {}; } }
    // "Other" category: the name the convenor typed is shown with the category, not repeated below.
    const otherName = custom && custom[OTHER_NAME_KEY] ? String(custom[OTHER_NAME_KEY]) : '';
    const extras = orderedFields(Object.fromEntries(Object.entries(custom || {}).filter(([k]) => k !== OTHER_NAME_KEY)));
    const photos: Buffer[] = a.pdfPhotos || [];
    return (
      <View key={`act-${a.id}-${index}`} style={styles.card} wrap={false}>
        <View style={styles.cardHead}>
          <Text style={styles.cardNo}>#{index + 1}</Text>
          <Text style={styles.cardTitle}>{a.samithi_name}</Text>
          <Text style={styles.cardDate}>{a.activity_date ? formatDate(a.activity_date) : '—'}{a.activity_time ? `  ${String(a.activity_time).slice(0, 5)}${a.end_time ? ` - ${String(a.end_time).slice(0, 5)}` : ''}` : ''}</Text>
        </View>
        <View style={styles.cardPathRow}>
          <Text style={styles.cardPathItem}><Text style={styles.cardPathLabel}>Wing: </Text>{a.wing_name}</Text>
          <Text style={styles.cardPathItem}><Text style={styles.cardPathLabel}>Category: </Text>{a.category_name}{otherName ? ` (${otherName})` : ''}</Text>
          {a.activity_type_name && a.activity_type_name !== a.category_name ? (
            <Text style={styles.cardPathItem}><Text style={styles.cardPathLabel}>Type: </Text>{a.activity_type_name}</Text>
          ) : null}
        </View>

        <View style={styles.cardBody}>
          <View style={styles.kvRow}>
            <View style={styles.kv}><Text style={styles.k}>Location</Text><Text style={styles.v}>{a.location_name || '—'}</Text></View>
            <View style={styles.kv}><Text style={styles.k}>Submitted by</Text><Text style={styles.v}>{a.submitted_by_name || '—'}</Text></View>
          </View>

          <View style={[styles.twoCol, { marginTop: 3 }]}>
            <View style={{ width: '58%' }}>
              <Text style={styles.subTitle}>Beneficiaries</Text>
              <Counts cells={[["Male", a.male_participants], ["Female", a.female_participants], ["Children", a.children_participants], ["Total", a.total_beneficiaries]]} />
            </View>
            <View style={{ width: '39%' }}>
              <Text style={styles.subTitle}>Sevadals</Text>
              <Counts cells={[["Male", a.male_sevadals], ["Female", a.female_sevadals], ["Total", a.total_sevadals]]} />
            </View>
          </View>

          {extras.length > 0 && (
            <View>
              <Text style={styles.subTitle}>Additional Details</Text>
              <View style={styles.kvRow}>
                {extras.map((x, i) => {
                  const value = x.type === 'list' ? String(x.value).split(/\r?\n/).join(', ') : String(x.value);
                  const wide = x.type === 'list' || x.type === 'textarea' || value.length > 40;
                  return (
                    <View key={`${x.label}-${i}`} style={wide ? styles.kvWide : styles.kv}>
                      <Text style={[styles.k, { width: wide ? 150 : 150 }]}>{x.label}</Text>
                      <Text style={styles.v}>{value}</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          )}

          {a.remarks ? (
            <View>
              <Text style={styles.subTitle}>Remarks</Text>
              <Text style={styles.remarks}>{a.remarks}</Text>
            </View>
          ) : null}

          {photos.length > 0 && (
            <View style={styles.photoRow}>
              {photos.map((buf, i) => (
                // eslint-disable-next-line jsx-a11y/alt-text
                <Image key={i} src={`data:image/jpeg;base64,${buf.toString('base64')}`} style={i === photos.length - 1 ? [styles.photo, { marginRight: 0 }] : styles.photo} />
              ))}
            </View>
          )}
        </View>
      </View>
    );
  };

  const photosCut = photoInfo && photoInfo.total > photoInfo.included;

  // Rough height of one activity card in points (generous, so a page is rarely over-filled).
  const lines = (text: string, charsPerLine: number) => Math.max(1, Math.ceil(String(text || '').length / charsPerLine));
  const estimateHeight = (a: any) => {
    let custom = a.custom_fields;
    if (typeof custom === 'string') { try { custom = JSON.parse(custom); } catch { custom = {}; } }
    let h = 22 + 18 + 14 + 2 + 12; // head, path, body padding, borders, gap below the card
    if (`Wing: ${a.wing_name} Category: ${a.category_name} ${custom?.[OTHER_NAME_KEY] || ''} Type: ${a.activity_type_name}`.length > 95) h += 12; // labels wrap to a 2nd line
    h += 15 * Math.max(lines(a.location_name, 30), lines(a.submitted_by_name, 30)); // location / submitted by
    h += 52; // beneficiaries and sevadals
    const extras = orderedFields(Object.fromEntries(Object.entries(custom || {}).filter(([k]) => k !== OTHER_NAME_KEY)));
    if (extras.length) {
      h += 17;
      let halfInRow = 0;
      for (const x of extras) {
        const value = x.type === 'list' ? String(x.value).split(/\r?\n/).join(', ') : String(x.value);
        const wide = x.type === 'list' || x.type === 'textarea' || value.length > 40;
        const rowH = 15 * Math.max(lines(x.label, 26), lines(value, wide ? 75 : 20));
        if (wide) { if (halfInRow) { halfInRow = 0; } h += rowH; }
        else if (halfInRow) { halfInRow = 0; } else { halfInRow = 1; h += rowH; }
      }
    }
    if (a.remarks) h += 17 + 12.5 * lines(a.remarks, 100) + 4 * (String(a.remarks).split('\n').length - 1);
    if ((a.pdfPhotos || []).length) h += 6 + 95;
    return h;
  };
  const notesHeight = 30 + (Number(summary.total_activities) > details.length ? 34 : 0) + (photosCut ? 34 : 0);
  const pages: any[][] = [];
  let current: any[] = [];
  let used = notesHeight;
  for (const a of details) {
    const h = estimateHeight(a);
    if (current.length && used + h > PAGE_CONTENT_HEIGHT) { pages.push(current); current = []; used = 0; }
    current.push(a);
    used += h;
  }
  if (current.length || pages.length === 0) pages.push(current);
  const startIndex = pages.map((_, i) => pages.slice(0, i).reduce((t, p) => t + p.length, 0));

  return (
    <Document title="Activity Report - Coimbatore District" author="Sri Sathya Sai Seva Organisations">
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          {logo && <Image src={`data:image/png;base64,${logo.toString('base64')}`} style={styles.logo} />}
          <View style={styles.headerText}>
            <Text style={styles.orgTitle}>Sri Sathya Sai Seva Organisations - Tamil Nadu</Text>
            <Text style={styles.districtTitle}>Coimbatore District</Text>
            <Text style={styles.reportTitle}>ACTIVITY REPORT</Text>
          </View>
        </View>

        <View style={styles.metaBox}>
          <View style={styles.metaRow}><Text style={styles.metaLabel}>Period</Text><Text style={styles.metaValue}>{period}</Text></View>
          {filterStrings.length > 0 && (
            <View style={styles.metaRow}><Text style={styles.metaLabel}>Filters</Text><Text style={styles.metaValue}>{filterStrings.join('  |  ')}</Text></View>
          )}
        </View>

        <Text style={styles.sectionTitle}>Summary</Text>
        <View style={styles.statRow}>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Activities</Text>
            <Text style={styles.statValue}>{n(summary.total_activities)}</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>{FIELD_LABELS.total_beneficiaries}</Text>
            <Text style={styles.statValue}>{n(summary.total_beneficiaries)}</Text>
            <Text style={styles.statSub}>Male {n(summary.male_participants)} · Female {n(summary.female_participants)}</Text>
            <Text style={[styles.statSub, { marginTop: 1 }]}>Children {n(summary.children_participants)}</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>{FIELD_LABELS.total_sevadals}</Text>
            <Text style={styles.statValue}>{n(summary.total_sevadals)}</Text>
            <Text style={styles.statSub}>Male {n(summary.male_sevadals)} · Female {n(summary.female_sevadals)}</Text>
          </View>
        </View>

        <View style={styles.twoCol}>
          <View style={styles.half}>
            {(breakdowns.wing || []).length > 0 && <BreakdownTable title="Activities by Wing" rows={breakdowns.wing} nameHeader="Wing" />}
            {(breakdowns.category || []).length > 0 && <BreakdownTable title="Activities by Category" rows={breakdowns.category} nameHeader="Category" />}
          </View>
          <View style={styles.half}>
            {samithiRows.length > 0 && <BreakdownTable title="Activities by Samithi" rows={samithiRows} nameHeader="Samithi" />}
          </View>
        </View>

        {(breakdowns.activityType || []).length > 0 && (
          <BreakdownTable title="Activities by Type" rows={breakdowns.activityType} nameHeader="Activity type" />
        )}

        {footer}
      </Page>

      {pages.map((chunk, ci) => (
        <Page key={`details-${ci}`} size="A4" style={styles.page}>
          {ci === 0 && <Text style={[styles.sectionTitle, { marginTop: 0 }]}>Activity Log ({details.length} {details.length === 1 ? 'activity' : 'activities'})</Text>}
          {ci === 0 && Number(summary.total_activities) > details.length && (
            <Text style={styles.note}>
              This report covers {summary.total_activities} activities. The log lists the latest {details.length}; the totals on page 1 include all of them.
              Use Export Excel for the complete list.
            </Text>
          )}
          {ci === 0 && photosCut && (
            <Text style={styles.note}>
              Photos: {photoInfo.included} of {photoInfo.total} are shown (newest activities first, at most {photoInfo.max} per PDF).
              Choose a shorter period to include all photos, or use Export Excel for links to every photo.
            </Text>
          )}
          {chunk.map((a: any, i: number) => renderActivity(a, startIndex[ci] + i))}
          {details.length === 0 && (
            <View style={{ padding: 10 }}>
              <Text>No activities found for this report.</Text>
            </View>
          )}
          {footer}
        </Page>
      ))}
    </Document>
  );
}
