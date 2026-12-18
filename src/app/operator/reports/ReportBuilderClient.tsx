"use client";

import { useState } from "react";
import { MultiSelectCheckbox } from "../activities/FilterForm";
import { generateReportAction, exportReportAction, ReportFilters } from "./actions";
import ReportView from "./ReportView";
import { fyLabel, fyRange, fyStartYear, FyPeriod, PERIOD_LABELS } from "@/lib/fiscal";
import { formatDate } from "@/lib/format";

type ReportBuilderClientProps = {
  wings: any[];
  categories: any[];
  activityTypes: any[];
  samithis: any[];
  fieldDefinitions: any[];
  isConvenorMode?: boolean;
};

export default function ReportBuilderClient({
  wings,
  categories,
  activityTypes,
  samithis,
  fieldDefinitions,
  isConvenorMode = false,
}: ReportBuilderClientProps) {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  
  const [selectedSamithis, setSelectedSamithis] = useState<string[]>([]);
  const [selectedWings, setSelectedWings] = useState<string[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedActivityTypes, setSelectedActivityTypes] = useState<string[]>([]);

  const [isLoading, setIsLoading] = useState(false);
  const [reportData, setReportData] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  // Pagination state
  const [page, setPage] = useState(1);

  // Derive filters
  const getFilters = (): ReportFilters => ({
    startDate,
    endDate,
    samithiIds: selectedSamithis.map(Number),
    wingIds: selectedWings.map(Number),
    categoryIds: selectedCategories.map(Number),
    activityTypeIds: selectedActivityTypes.map(Number),
  });

  const handleGenerate = async (targetPage = 1) => {
    setIsLoading(true);
    setErrorMsg(null);
    setPage(targetPage);
    try {
      const filters = getFilters();
      const result = await generateReportAction(filters, targetPage);
      if (result && !result.success) {
        setErrorMsg(result.error || "Failed to generate report");
        return;
      }
      setReportData({ ...result, filters });
    } catch (err) {
      console.error(err);
      setErrorMsg("Failed to generate report");
    } finally {
      setIsLoading(false);
    }
  };

  // Organisation year: 1 April to 31 March (see src/lib/fiscal.ts).
  const todayIST = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  // The buttons are for the current year; "Last Year" is the whole previous year.
  // Other years: type the dates.
  const currentFy = fyStartYear(todayIST);
  const [activePeriod, setActivePeriod] = useState<FyPeriod | "LAST_FY" | null>(null);

  const applyPeriod = (period: FyPeriod | "LAST_FY") => {
    const r = period === "LAST_FY" ? fyRange(currentFy - 1, "FY", todayIST) : fyRange(currentFy, period, todayIST);
    setStartDate(r.start);
    setEndDate(r.end);
    setActivePeriod(period);
  };

  const [isExporting, setIsExporting] = useState(false);
  const [exportNote, setExportNote] = useState<string | null>(null);

  // Excel with photo thumbnails (built in the browser; see excel-export.ts).
  const handleExportExcel = async () => {
    setErrorMsg(null);
    setIsExporting(true);
    setExportNote("Collecting activities…");
    try {
      const data = await exportReportAction(getFilters(), undefined, { photos: true });
      if (!data || data.length === 0) {
        setErrorMsg("No data to export");
        setExportNote(null);
        return;
      }
      const { buildActivitiesExcel } = await import("./excel-export");
      const result = await buildActivitiesExcel(data, fieldDefinitions, setExportNote);
      const url = URL.createObjectURL(result.blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `report_${new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setExportNote(null);
    } catch (err) {
      console.error(err);
      setErrorMsg("Export failed");
      setExportNote(null);
    } finally {
      setIsExporting(false);
    }
  };

  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  const handleDownloadOfficialPDF = async () => {
    setErrorMsg(null);
    try {
      setIsDownloadingPdf(true);
      const filters = getFilters();
      
      const filterNames = {
        samithis: samithis.filter(s => selectedSamithis.includes(s.id.toString())).map(s => s.name),
        wings: wings.filter(w => selectedWings.includes(w.id.toString())).map(w => w.name),
        categories: categories.filter(c => selectedCategories.includes(c.id.toString())).map(c => c.name),
        activityTypes: activityTypes.filter(a => selectedActivityTypes.includes(a.id.toString())).map(a => a.name)
      };

      const response = await fetch('/api/reports/pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filters, filterNames }),
      });

      if (!response.ok) {
        throw new Error('Failed to generate official PDF');
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Official_Report_${new Date().toISOString().split('T')[0]}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      setErrorMsg("Failed to download Official PDF");
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return (
    <div>
      {errorMsg && (
        <div className="mb-6 p-4 text-sm text-red-800 rounded-lg bg-red-50 border border-red-200 shadow-sm print:hidden" role="alert">
          {errorMsg}
        </div>
      )}

      {/* Report Builder Form (Hidden in print) */}
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200 mb-6 space-y-6 print:hidden">
        
        {/* Date Scope & Shortcuts */}
        <div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">Date Scope</h3>

          {/* Organisation year: April to March */}
          <div className="flex flex-wrap items-center gap-2 mb-3 text-xs">
            <span className="text-sm font-medium text-gray-700">{fyLabel(currentFy)}:</span>
            {(["FY", "H1", "H2", "Q1", "Q2", "Q3", "Q4"] as FyPeriod[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => applyPeriod(p)}
                aria-pressed={activePeriod === p}
                className={`px-2 py-1 rounded ${activePeriod === p ? "bg-maroon text-white" : "bg-gray-100 hover:bg-gray-200"}`}
              >
                {PERIOD_LABELS[p]}
              </button>
            ))}
            <button
              type="button"
              onClick={() => applyPeriod("YTD")}
              aria-pressed={activePeriod === "YTD"}
              className={`px-2 py-1 rounded ${activePeriod === "YTD" ? "bg-maroon text-white" : "bg-gray-100 hover:bg-gray-200"}`}
            >
              {PERIOD_LABELS.YTD}
            </button>
            <button
              type="button"
              onClick={() => applyPeriod("LAST_FY")}
              aria-pressed={activePeriod === "LAST_FY"}
              className={`px-2 py-1 rounded ${activePeriod === "LAST_FY" ? "bg-maroon text-white" : "bg-gray-100 hover:bg-gray-200"}`}
            >
              Last Year ({fyLabel(currentFy - 1)})
            </button>
          </div>
          {activePeriod && startDate && endDate && (
            <p className="text-xs text-gray-600 mb-3">
              {activePeriod === "LAST_FY"
                ? `Last Year, ${fyLabel(currentFy - 1)}`
                : `${PERIOD_LABELS[activePeriod].replace(/ \(.*\)$/, "")}, ${fyLabel(currentFy)}`}
              : {formatDate(startDate)} to {formatDate(endDate)}
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => { setStartDate(e.target.value); setActivePeriod(null); }}
                className="w-full border-gray-300 rounded-md shadow-sm text-sm p-2 border"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => { setEndDate(e.target.value); setActivePeriod(null); }}
                className="w-full border-gray-300 rounded-md shadow-sm text-sm p-2 border"
              />
            </div>
          </div>
        </div>

        {/* Taxonomy Filters */}
        <div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">Filters</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {!isConvenorMode && (
              <MultiSelectCheckbox
                label="Samithis"
                options={samithis}
                selectedValues={selectedSamithis}
                onChange={setSelectedSamithis}
              />
            )}
            <MultiSelectCheckbox
              label="Wings"
              options={wings}
              selectedValues={selectedWings}
              onChange={setSelectedWings}
            />
            <MultiSelectCheckbox
              label="Categories"
              options={categories}
              selectedValues={selectedCategories}
              onChange={setSelectedCategories}
            />
            <MultiSelectCheckbox
              label="Activity Types"
              options={activityTypes}
              selectedValues={selectedActivityTypes}
              onChange={setSelectedActivityTypes}
            />
          </div>
        </div>

        {/* Clear + Generate */}
        <div className="flex flex-wrap justify-end gap-3 pt-4 border-t">
          <button
            type="button"
            onClick={() => {
              // Back to a blank Report Builder: no dates, no period, no selections, no old results.
              setStartDate(""); setEndDate(""); setActivePeriod(null);
              setSelectedSamithis([]); setSelectedWings([]); setSelectedCategories([]); setSelectedActivityTypes([]);
              setReportData(null); setPage(1); setErrorMsg(null); setExportNote(null);
            }}
            disabled={isLoading || (!startDate && !endDate && !activePeriod && !selectedSamithis.length && !selectedWings.length
              && !selectedCategories.length && !selectedActivityTypes.length && !reportData)}
            className="px-5 py-2 border border-gray-300 shadow-sm text-base font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Clear filters
          </button>
          <button
            type="button"
            onClick={() => handleGenerate(1)}
            disabled={isLoading}
            className="px-6 py-2 border border-transparent shadow-sm text-base font-medium rounded-md text-white bg-maroon hover:bg-[#6b0000] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-maroon disabled:opacity-50"
          >
            {isLoading ? "Generating..." : "Generate Report"}
          </button>
        </div>
      </div>

      {/* Export Toolbar (Hidden in print) */}
      {reportData && exportNote && (
        <div className="mb-2 text-sm text-gray-600 text-right print:hidden" role="status">{exportNote}</div>
      )}
      {reportData && (
        <div className="flex justify-end space-x-3 mb-4 print:hidden">
          <button onClick={handleExportExcel} disabled={isExporting} className="px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-green-700 bg-green-50 hover:bg-green-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50">
            {isExporting ? "Exporting…" : "Export Excel"}
          </button>
          <button 
            onClick={handleDownloadOfficialPDF} 
            disabled={isDownloadingPdf}
            className="px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-[#6b0000] hover:bg-[#800000] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#6b0000] disabled:opacity-50 flex items-center gap-2"
          >
            {isDownloadingPdf ? "Generating..." : "Download Official Report (PDF)"}
          </button>
        </div>
      )}

      {/* The Report Output */}
      <ReportView 
        reportData={reportData} 
        filters={reportData?.filters || {}} 
        page={page}
        onPageChange={handleGenerate}
      />
    </div>
  );
}
