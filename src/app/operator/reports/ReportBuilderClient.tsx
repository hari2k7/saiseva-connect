"use client";

import { useState } from "react";
import { MultiSelectCheckbox } from "../activities/FilterForm";
import { generateReportAction, exportReportAction, saveReportConfigAction, ReportFilters } from "./actions";
import ReportView from "./ReportView";
import * as XLSX from "xlsx";
import { FIELD_LABELS } from "@/lib/labels";

type ReportBuilderClientProps = {
  wings: any[];
  categories: any[];
  activityTypes: any[];
  samithis: any[];
  savedReports: any[];
  isConvenorMode?: boolean;
};

export default function ReportBuilderClient({
  wings,
  categories,
  activityTypes,
  samithis,
  savedReports,
  isConvenorMode = false,
}: ReportBuilderClientProps) {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  
  const [selectedSamithis, setSelectedSamithis] = useState<string[]>([]);
  const [selectedWings, setSelectedWings] = useState<string[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedActivityTypes, setSelectedActivityTypes] = useState<string[]>([]);

  const [reportName, setReportName] = useState("");
  const [isSaving, setIsSaving] = useState(false);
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

  const handleSaveConfig = async () => {
    if (!reportName.trim()) {
      setErrorMsg("Please enter a report name");
      return;
    }
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const result = await saveReportConfigAction(reportName, getFilters());
      if (result && !result.success) {
        setErrorMsg(result.error || "Failed to save report configuration");
        return;
      }
      setReportName("");
    } catch (err) {
      console.error(err);
      setErrorMsg("Failed to save report configuration");
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoadConfig = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const reportId = e.target.value;
    if (!reportId) return;
    
    const report = savedReports.find(r => r.id.toString() === reportId);
    if (report) {
      const config = report.filter_config;
      setStartDate(config.startDate || "");
      setEndDate(config.endDate || "");
      setSelectedSamithis((config.samithiIds || []).map(String));
      setSelectedWings((config.wingIds || []).map(String));
      setSelectedCategories((config.categoryIds || []).map(String));
      setSelectedActivityTypes((config.activityTypeIds || []).map(String));
    }
  };

  const setShortcuts = (type: string) => {
    const today = new Date();
    let start = new Date();
    let end = new Date();

    if (type === "Q1") {
      start = new Date(today.getFullYear(), 0, 1);
      end = new Date(today.getFullYear(), 3, 0);
    } else if (type === "Q2") {
      start = new Date(today.getFullYear(), 3, 1);
      end = new Date(today.getFullYear(), 6, 0);
    } else if (type === "Q3") {
      start = new Date(today.getFullYear(), 6, 1);
      end = new Date(today.getFullYear(), 9, 0);
    } else if (type === "Q4") {
      start = new Date(today.getFullYear(), 9, 1);
      end = new Date(today.getFullYear(), 12, 0);
    } else if (type === "H1") {
      start = new Date(today.getFullYear(), 0, 1);
      end = new Date(today.getFullYear(), 6, 0);
    } else if (type === "H2") {
      start = new Date(today.getFullYear(), 6, 1);
      end = new Date(today.getFullYear(), 12, 0);
    } else if (type === "YTD") {
      start = new Date(today.getFullYear(), 0, 1);
      end = today;
    } else if (type === "LAST_YEAR") {
      start = new Date(today.getFullYear() - 1, 0, 1);
      end = new Date(today.getFullYear() - 1, 12, 0);
    }

    // Format YYYY-MM-DD
    const tzoffset = start.getTimezoneOffset() * 60000;
    setStartDate(new Date(start.getTime() - tzoffset).toISOString().split('T')[0]);
    setEndDate(new Date(end.getTime() - tzoffset).toISOString().split('T')[0]);
  };

  const handleExportExcel = async () => {
    setErrorMsg(null);
    try {
      const data = await exportReportAction(getFilters());
      if (!data || data.length === 0) {
        setErrorMsg("No data to export");
        return;
      }

      const formattedData = data.map((row: any) => ({
        "ID": row.id,
        "Samithi": row.samithi_name,
        "Wing": row.wing_name,
        "Category": row.category_name,
        "Activity Type": row.activity_name,
        "Date": row.activity_date,
        "Time": row.activity_time,
        "Location": row.location_name,
        [FIELD_LABELS.male_participants]: row.male_participants,
        [FIELD_LABELS.female_participants]: row.female_participants,
        [FIELD_LABELS.children_participants]: row.children_participants,
        [FIELD_LABELS.total_beneficiaries]: row.total_beneficiaries,
        [FIELD_LABELS.male_sevadals]: row.male_sevadals,
        [FIELD_LABELS.female_sevadals]: row.female_sevadals,
        [FIELD_LABELS.total_sevadals]: row.total_sevadals,
        "Remarks": row.remarks,
      }));
      console.log("=== EXPORT DATA FIRST ROW ===", JSON.stringify(formattedData[0], null, 2));
      const worksheet = XLSX.utils.json_to_sheet(formattedData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Activities");
      XLSX.writeFile(workbook, `report_${new Date().toISOString().split('T')[0]}.xlsx`);
    } catch (err) {
      console.error(err);
      setErrorMsg("Export failed");
    }
  };

  const handleExportCSV = async () => {
    setErrorMsg(null);
    try {
      const data = await exportReportAction(getFilters());
      if (!data || data.length === 0) {
        setErrorMsg("No data to export");
        return;
      }
      
      const formattedData = data.map((row: any) => ({
        "ID": row.id,
        "Samithi": row.samithi_name,
        "Wing": row.wing_name,
        "Category": row.category_name,
        "Activity Type": row.activity_name,
        "Date": row.activity_date,
        "Time": row.activity_time,
        "Location": row.location_name,
        [FIELD_LABELS.male_participants]: row.male_participants,
        [FIELD_LABELS.female_participants]: row.female_participants,
        [FIELD_LABELS.children_participants]: row.children_participants,
        [FIELD_LABELS.total_beneficiaries]: row.total_beneficiaries,
        [FIELD_LABELS.male_sevadals]: row.male_sevadals,
        [FIELD_LABELS.female_sevadals]: row.female_sevadals,
        [FIELD_LABELS.total_sevadals]: row.total_sevadals,
        "Remarks": row.remarks,
      }));
      const worksheet = XLSX.utils.json_to_sheet(formattedData);
      const csv = XLSX.utils.sheet_to_csv(worksheet);
      
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      link.setAttribute("download", `report_${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error(err);
      setErrorMsg("Export failed");
    }
  };

  const [fullPrintDetails, setFullPrintDetails] = useState<any[] | undefined>(undefined);

  const handlePrint = async () => {
    setErrorMsg(null);
    try {
      setIsLoading(true);
      // Fetch full unpaginated details specifically for the print view
      const data = await exportReportAction(getFilters());
      setFullPrintDetails(data);
      
      // Give React a moment to render the print layout into the DOM before triggering print
      setTimeout(() => {
        window.print();
        setIsLoading(false);
      }, 500);
    } catch (err) {
      console.error(err);
      setErrorMsg("Failed to prepare print layout");
      setIsLoading(false);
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
        
        {/* Saved Reports Row */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-4 border-b">
          <div className="w-full md:w-1/3">
            <label className="block text-sm font-medium text-gray-700 mb-1">Load Saved Report</label>
            <select
              onChange={handleLoadConfig}
              className="w-full border-gray-300 rounded-md shadow-sm text-sm p-2 border bg-white"
              defaultValue=""
            >
              <option value="" disabled>Select a saved report...</option>
              {savedReports.map(r => (
                <option key={r.id} value={r.id}>{r.name} ({new Date(r.created_at).toLocaleDateString()})</option>
              ))}
            </select>
          </div>
          
          <div className="w-full md:w-auto flex flex-col md:flex-row items-end gap-2">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Save Current Config</label>
              <input
                type="text"
                placeholder="Report Name..."
                value={reportName}
                onChange={(e) => setReportName(e.target.value)}
                className="w-full border-gray-300 rounded-md shadow-sm text-sm p-2 border"
              />
            </div>
            <button
              type="button"
              onClick={handleSaveConfig}
              disabled={isSaving}
              className="px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-maroon disabled:opacity-50"
            >
              {isSaving ? "Saving..." : "Save"}
            </button>
          </div>
        </div>

        {/* Date Scope & Shortcuts */}
        <div>
          <div className="flex justify-between items-end mb-2">
            <h3 className="text-lg font-medium text-gray-900">Date Scope</h3>
            <div className="flex flex-wrap gap-2 text-xs">
              <button type="button" onClick={() => setShortcuts('Q1')} className="px-2 py-1 bg-gray-100 hover:bg-gray-200 rounded">Q1</button>
              <button type="button" onClick={() => setShortcuts('Q2')} className="px-2 py-1 bg-gray-100 hover:bg-gray-200 rounded">Q2</button>
              <button type="button" onClick={() => setShortcuts('Q3')} className="px-2 py-1 bg-gray-100 hover:bg-gray-200 rounded">Q3</button>
              <button type="button" onClick={() => setShortcuts('Q4')} className="px-2 py-1 bg-gray-100 hover:bg-gray-200 rounded">Q4</button>
              <button type="button" onClick={() => setShortcuts('H1')} className="px-2 py-1 bg-gray-100 hover:bg-gray-200 rounded">H1</button>
              <button type="button" onClick={() => setShortcuts('H2')} className="px-2 py-1 bg-gray-100 hover:bg-gray-200 rounded">H2</button>
              <button type="button" onClick={() => setShortcuts('YTD')} className="px-2 py-1 bg-gray-100 hover:bg-gray-200 rounded">YTD</button>
              <button type="button" onClick={() => setShortcuts('LAST_YEAR')} className="px-2 py-1 bg-gray-100 hover:bg-gray-200 rounded">Last Year</button>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full border-gray-300 rounded-md shadow-sm text-sm p-2 border"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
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

        {/* Generate Button */}
        <div className="flex justify-end pt-4 border-t">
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
      {reportData && (
        <div className="flex justify-end space-x-3 mb-4 print:hidden">
          <button onClick={handleExportCSV} className="px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-maroon">
            Export CSV
          </button>
          <button onClick={handleExportExcel} className="px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-green-700 bg-green-50 hover:bg-green-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500">
            Export Excel
          </button>
          <button onClick={handlePrint} className="px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-blue-700 bg-blue-50 hover:bg-blue-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
            Print / Quick PDF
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
        fullDetails={fullPrintDetails}
      />
    </div>
  );
}
