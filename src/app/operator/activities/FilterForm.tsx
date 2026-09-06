"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useRef, useEffect } from "react";

export function MultiSelectCheckbox({
  label,
  options,
  selectedValues,
  onChange,
}: {
  label: string;
  options: { id: number; name: string }[];
  selectedValues: string[];
  onChange: (values: string[]) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleToggle = (value: string) => {
    if (selectedValues.includes(value)) {
      onChange(selectedValues.filter((v) => v !== value));
    } else {
      onChange([...selectedValues, value]);
    }
  };

  const selectedCount = selectedValues.length;
  const buttonText = selectedCount === 0 ? `${label} (All)` : `${label} (${selectedCount} selected)`;

  return (
    <div className="relative" ref={containerRef}>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full bg-white border border-gray-300 rounded-md shadow-sm text-sm p-2 text-left flex justify-between items-center focus:outline-none focus:ring-1 focus:ring-maroon"
      >
        <span className="truncate">{buttonText}</span>
        <svg className={`h-5 w-5 text-gray-400 transform transition-transform ${isOpen ? "rotate-180" : ""}`} viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute z-10 mt-1 w-full bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-auto">
          <ul className="p-2 space-y-1 text-sm text-gray-700">
            {options.map((opt) => {
              const valueStr = opt.id.toString();
              return (
                <li key={opt.id}>
                  <label className="flex items-center space-x-2 cursor-pointer p-1 hover:bg-gray-100 rounded">
                    <input
                      type="checkbox"
                      className="rounded border-gray-300 text-maroon focus:ring-maroon"
                      checked={selectedValues.includes(valueStr)}
                      onChange={() => handleToggle(valueStr)}
                    />
                    <span>{opt.name}</span>
                  </label>
                </li>
              );
            })}
            {options.length === 0 && (
              <li className="text-gray-500 p-2 text-center">No options available</li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function FilterForm({
  taxonomy,
  samithis,
}: {
  taxonomy: any;
  samithis: any[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Initialize state from URL params
  const [startDate, setStartDate] = useState(searchParams.get("start_date") || "");
  const [endDate, setEndDate] = useState(searchParams.get("end_date") || "");
  const [status, setStatus] = useState(searchParams.get("status") || "");
  
  // Parse multi-selects (URL might have wing=1&wing=2, so use getAll)
  const [selectedWings, setSelectedWings] = useState<string[]>(searchParams.getAll("wing"));
  const [selectedCategories, setSelectedCategories] = useState<string[]>(searchParams.getAll("category"));
  const [selectedActivityTypes, setSelectedActivityTypes] = useState<string[]>(searchParams.getAll("activity_type"));
  const [selectedSamithis, setSelectedSamithis] = useState<string[]>(searchParams.getAll("samithi"));

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();

    if (startDate) params.set("start_date", startDate);
    if (endDate) params.set("end_date", endDate);
    if (status) params.set("status", status);

    selectedWings.forEach((v) => params.append("wing", v));
    selectedCategories.forEach((v) => params.append("category", v));
    selectedActivityTypes.forEach((v) => params.append("activity_type", v));
    selectedSamithis.forEach((v) => params.append("samithi", v));

    // Reset pagination to page 1 on new filter
    params.set("page", "1");

    router.push(`?${params.toString()}`);
  };

  const handleClear = () => {
    setStartDate("");
    setEndDate("");
    setStatus("");
    setSelectedWings([]);
    setSelectedCategories([]);
    setSelectedActivityTypes([]);
    setSelectedSamithis([]);
    router.push(`?page=1`);
  };

  return (
    <form onSubmit={handleApply} className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 mb-6 space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Dates */}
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

        {/* Status */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full border-gray-300 rounded-md shadow-sm text-sm p-2 border bg-white"
          >
            <option value="">All Statuses</option>
            <option value="submitted">Submitted</option>
            <option value="draft">Draft</option>
          </select>
        </div>

        {/* Samithi */}
        <MultiSelectCheckbox
          label="Samithis"
          options={samithis}
          selectedValues={selectedSamithis}
          onChange={setSelectedSamithis}
        />

        {/* Wings */}
        <MultiSelectCheckbox
          label="Wings"
          options={taxonomy.wings}
          selectedValues={selectedWings}
          onChange={setSelectedWings}
        />

        {/* Categories */}
        <MultiSelectCheckbox
          label="Categories"
          options={taxonomy.categories}
          selectedValues={selectedCategories}
          onChange={setSelectedCategories}
        />

        {/* Activity Types */}
        <MultiSelectCheckbox
          label="Activity Types"
          options={taxonomy.activityTypes}
          selectedValues={selectedActivityTypes}
          onChange={setSelectedActivityTypes}
        />
      </div>

      <div className="flex justify-end space-x-3 pt-2">
        <button
          type="button"
          onClick={handleClear}
          className="px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-maroon"
        >
          Clear Filters
        </button>
        <button
          type="submit"
          className="px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-maroon hover:bg-[#6b0000] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-maroon"
        >
          Apply Filters
        </button>
      </div>
    </form>
  );
}
