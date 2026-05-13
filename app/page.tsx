"use client";

import React, { useState, useRef, useCallback, DragEvent, ChangeEvent, FormEvent, useEffect } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';

/* eslint-disable @next/next/no-img-element */

interface ExtractedItem {
  item_name: string | null;
  quantity: number | null;
  unit_price: number | null;
  total_item_price: number | null;
}

interface ExtractedData {
  merchant_name: string;
  date: string;
  sst_tax: number | null;
  discounted_amount: number | null;
  total_amount: number | string | null;
  currency: string;
  items: ExtractedItem[];
}

interface ReviewableField<T> {
  value: T | null;
  needs_review: boolean;
}

interface LineItem {
  item_name: ReviewableField<string>;
  quantity: ReviewableField<number | string>;
  unit_price: ReviewableField<number | string>;
  total_item_price: ReviewableField<number | string>;
}

interface FormState {
  merchant_name: ReviewableField<string>;
  date: ReviewableField<string>;
  sst_tax: ReviewableField<number | string>;
  discounted_amount: ReviewableField<number | string>;
  total_amount: ReviewableField<number | string>;
  currency: ReviewableField<string>;
  items: LineItem[];
}

interface ApiReviewableField {
  value: string | number | null;
  needs_review?: boolean;
}

interface ApiLineItem {
  item_name?: ApiReviewableField;
  quantity?: ApiReviewableField;
  unit_price?: ApiReviewableField;
  total_item_price?: ApiReviewableField;
}

export default function Home() {
  const [animationParent] = useAutoAnimate<HTMLDivElement>();
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const [formData, setFormData] = useState<FormState>({
    merchant_name: { value: '', needs_review: false },
    date: { value: '', needs_review: false },
    sst_tax: { value: null, needs_review: false },
    discounted_amount: { value: null, needs_review: false },
    total_amount: { value: '', needs_review: false },
    currency: { value: '', needs_review: false },
    items: []
  });
  const [isExtracted, setIsExtracted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Storage state
  const [mounted, setMounted] = useState(false);
  const [savedRecords, setSavedRecords] = useState<ExtractedData[]>([]);

  // Modal state
  const [selectedRecordIndex, setSelectedRecordIndex] = useState<number | null>(null);
  const [viewModalData, setViewModalData] = useState<ExtractedData | null>(null);
  const [isEditingModal, setIsEditingModal] = useState(false);

  useEffect(() => {
    setMounted(true);
    const records = localStorage.getItem('savedReceipts');
    if (records) {
      try {
        setSavedRecords(JSON.parse(records));
      } catch (e) {
        console.error('Failed to parse saved receipts', e);
      }
    }
  }, []);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const processFile = (selectedFile: File) => {
    if (selectedFile && selectedFile.type.startsWith('image/')) {
      const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
      if (validTypes.includes(selectedFile.type)) {
        setFile(selectedFile);
        const url = URL.createObjectURL(selectedFile);
        setPreviewUrl(url);

        // Reset extraction state when new file is chosen
        setIsExtracted(false);
        setError(null);
        setFormData({
          merchant_name: { value: '', needs_review: false },
          date: { value: '', needs_review: false },
          sst_tax: { value: null, needs_review: false },
          discounted_amount: { value: null, needs_review: false },
          total_amount: { value: '', needs_review: false },
          currency: { value: '', needs_review: false },
          items: []
        });
      } else {
        alert('Please upload a JPEG, PNG, or WEBP image.');
      }
    } else {
      alert('Please upload an image file.');
    }
  };

  const handleDrop = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const droppedFiles = e.dataTransfer.files;
    if (droppedFiles && droppedFiles.length > 0) {
      processFile(droppedFiles[0]);
    }
  }, []);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFile(e.target.files[0]);
    }
  };

  const triggerFileInput = () => {
    if (!isAnalyzing) {
      fileInputRef.current?.click();
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const result = reader.result as string;
        const base64Str = result.split(',')[1];
        resolve(base64Str);
      };
      reader.onerror = (error) => reject(error);
    });
  };

  const handleExtractData = async () => {
    if (!file) return;
    setIsAnalyzing(true);
    setError(null);
    setIsExtracted(false);

    try {
      const base64String = await fileToBase64(file);

      const response = await fetch('/api/extract', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          imageBase64: base64String,
          mimeType: file.type
        })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to extract data. Please try again.');
      }

      if (result.data) {
        setFormData({
          merchant_name: {
            value: result.data.merchant_name?.value || '',
            needs_review: result.data.merchant_name?.needs_review || false
          },
          date: {
            value: result.data.date?.value || '',
            needs_review: result.data.date?.needs_review || false
          },
          sst_tax: {
            value: result.data.sst_tax?.value ?? null,
            needs_review: result.data.sst_tax?.needs_review || false
          },
          discounted_amount: {
            value: result.data.discounted_amount?.value ?? null,
            needs_review: result.data.discounted_amount?.needs_review || false
          },
          total_amount: {
            value: result.data.total_amount?.value ?? null,
            needs_review: result.data.total_amount?.needs_review || false
          },
          currency: {
            value: result.data.currency?.value || '',
            needs_review: result.data.currency?.needs_review || false
          },
          items: Array.isArray(result.data.items)
            ? result.data.items.map((item: ApiLineItem) => ({
              item_name: { value: item.item_name?.value || '', needs_review: item.item_name?.needs_review || false },
              quantity: { value: item.quantity?.value ?? null, needs_review: item.quantity?.needs_review || false },
              unit_price: { value: item.unit_price?.value ?? null, needs_review: item.unit_price?.needs_review || false },
              total_item_price: { value: item.total_item_price?.value ?? null, needs_review: item.total_item_price?.needs_review || false }
            }))
            : []
        });
        setIsExtracted(true);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unexpected error occurred during extraction.';
      setError(errorMessage);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => {
      const fieldName = name as keyof Omit<FormState, 'items'>;
      return {
        ...prev,
        [fieldName]: {
          ...prev[fieldName],
          value: value,
          needs_review: false
        }
      };
    });
  };

  const handleItemChange = (idx: number, field: keyof LineItem, value: string) => {
    setFormData(prev => {
      const newItems = [...prev.items];
      newItems[idx] = {
        ...newItems[idx],
        [field]: {
          ...newItems[idx][field],
          value,
          needs_review: false
        }
      };
      return { ...prev, items: newItems };
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!formData.merchant_name.value || !formData.date.value || formData.total_amount.value === null || formData.total_amount.value === '' || !formData.currency.value) {
      alert('Please fill out all required fields before saving.');
      return;
    }

    const newRecord: ExtractedData = {
      merchant_name: String(formData.merchant_name.value),
      date: String(formData.date.value),
      sst_tax: formData.sst_tax.value !== null && formData.sst_tax.value !== '' ? Number(formData.sst_tax.value) : null,
      discounted_amount: formData.discounted_amount.value !== null && formData.discounted_amount.value !== '' ? Number(formData.discounted_amount.value) : null,
      total_amount: formData.total_amount.value !== null && formData.total_amount.value !== '' ? Number(formData.total_amount.value) : null,
      currency: String(formData.currency.value),
      items: formData.items.map(item => ({
        item_name: item.item_name.value !== null ? String(item.item_name.value) : null,
        quantity: item.quantity.value !== null && item.quantity.value !== '' ? Number(item.quantity.value) : null,
        unit_price: item.unit_price.value !== null && item.unit_price.value !== '' ? Number(item.unit_price.value) : null,
        total_item_price: item.total_item_price.value !== null && item.total_item_price.value !== '' ? Number(item.total_item_price.value) : null
      }))
    };
    const updatedRecords = [newRecord, ...savedRecords];
    setSavedRecords(updatedRecords);
    localStorage.setItem('savedReceipts', JSON.stringify(updatedRecords));

    // Reset state
    setFile(null);
    setPreviewUrl(null);
    setIsExtracted(false);
    setFormData({
      merchant_name: { value: '', needs_review: false },
      date: { value: '', needs_review: false },
      sst_tax: { value: null, needs_review: false },
      discounted_amount: { value: null, needs_review: false },
      total_amount: { value: '', needs_review: false },
      currency: { value: '', needs_review: false },
      items: []
    });
  };

  const handleModalInputChange = (field: keyof Omit<ExtractedData, 'items'>, value: string | number | null) => {
    setViewModalData(prev => {
      if (!prev) return prev;
      return { ...prev, [field]: value };
    });
  };

  const handleModalItemChange = (idx: number, field: keyof ExtractedItem, value: string | number | null) => {
    setViewModalData(prev => {
      if (!prev) return prev;
      const newItems = [...prev.items];
      newItems[idx] = { ...newItems[idx], [field]: value };
      return { ...prev, items: newItems };
    });
  };

  const handleSaveModal = () => {
    if (selectedRecordIndex === null || !viewModalData) return;

    const updatedRecords = [...savedRecords];
    updatedRecords[selectedRecordIndex] = viewModalData;

    setSavedRecords(updatedRecords);
    localStorage.setItem('savedReceipts', JSON.stringify(updatedRecords));

    setIsEditingModal(false);
    setViewModalData(null);
    setSelectedRecordIndex(null);
  };

  const handleClearAll = () => {
    if (window.confirm('Are you sure you want to delete all saved records?')) {
      setSavedRecords([]);
      localStorage.removeItem('savedReceipts');
    }
  };

  const handleExportCSV = () => {
    if (savedRecords.length === 0) return;

    const headers = ['Merchant', 'Date', 'SST', 'Discount', 'Receipt Total', 'Currency', 'Item Name', 'Item Qty', 'Item Unit Price', 'Item Total'];
    const rows: string[] = [];

    savedRecords.forEach(record => {
      const merchant = record.merchant_name ? `"${record.merchant_name.replace(/"/g, '""')}"` : '';
      const date = record.date || '';
      const sst = record.sst_tax !== null ? record.sst_tax : '';
      const discount = record.discounted_amount !== null ? record.discounted_amount : '';
      const total = record.total_amount !== null ? record.total_amount : '';
      const currency = record.currency || '';

      const rootCols = [merchant, date, sst, discount, total, currency];

      if (!record.items || record.items.length === 0) {
        rows.push([...rootCols, '', '', '', ''].join(','));
      } else {
        record.items.forEach(item => {
          const itemName = item.item_name ? `"${item.item_name.replace(/"/g, '""')}"` : '';
          const qty = item.quantity !== null ? item.quantity : '';
          const unitPrice = item.unit_price !== null ? item.unit_price : '';
          const itemTotal = item.total_item_price !== null ? item.total_item_price : '';

          rows.push([...rootCols, itemName, qty, unitPrice, itemTotal].join(','));
        });
      }
    });

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'extracted_receipts.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center">
              <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
                Receipt Data Extraction Engine
              </h1>
            </div>
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center rounded-md bg-slate-50 px-2 py-1 text-xs font-medium text-slate-600 ring-1 ring-inset ring-slate-500/10">
                System Active
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <h2 className="text-2xl font-semibold text-slate-900">Dashboard</h2>
          <p className="mt-1 text-sm text-slate-500">
            Upload receipts for automated data extraction and validation.
          </p>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="mb-6 rounded-md bg-red-50 p-4 border border-red-200">
            <div className="flex">
              <div className="shrink-0">
                <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-red-800">Extraction Failed</h3>
                <div className="mt-2 text-sm text-red-700">
                  <p>{error}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Dashboard Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

          {/* Document Upload Section */}
          <section className="flex flex-col rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="border-b border-slate-100 bg-slate-50/50 px-5 py-4">
              <h3 className="text-sm font-medium text-slate-900">Document Upload</h3>
            </div>
            <div className="flex-1 p-5 flex flex-col justify-center min-h-[320px]">
              {!file ? (
                <div
                  className={`flex-1 flex flex-col items-center justify-center border-2 border-dashed rounded-lg transition-colors cursor-pointer ${isDragging ? 'border-slate-500 bg-slate-100' : 'border-slate-300 bg-slate-50 hover:bg-slate-100'
                    }`}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={triggerFileInput}
                >
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept="image/jpeg, image/png, image/webp"
                    className="hidden"
                  />
                  <div className="flex flex-col items-center text-center p-6">
                    <svg className={`mx-auto h-12 w-12 mb-4 ${isDragging ? 'text-slate-600' : 'text-slate-400'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                    </svg>
                    <p className="text-sm font-medium text-slate-900">Drag and drop a receipt, or click to browse</p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center w-full h-full justify-between">
                  <div className="relative w-full flex-1 min-h-[200px] border border-slate-200 rounded-lg overflow-hidden bg-slate-50 flex items-center justify-center">
                    {previewUrl && (
                      <img
                        src={previewUrl}
                        alt="Receipt preview"
                        className="w-full h-full object-contain p-2"
                      />
                    )}
                  </div>
                  <div className="w-full mt-4 flex flex-col gap-2">
                    <div className="flex items-center justify-between px-2 text-sm text-slate-600">
                      <span className="truncate max-w-[200px] font-medium" title={file.name}>{file.name}</span>
                      <button
                        onClick={() => {
                          setFile(null);
                          setPreviewUrl(null);
                          setIsExtracted(false);
                          setError(null);
                        }}
                        className="text-xs text-slate-500 hover:text-slate-900 font-medium transition-colors"
                        disabled={isAnalyzing}
                      >
                        Remove
                      </button>
                    </div>
                    <button
                      onClick={handleExtractData}
                      disabled={isAnalyzing}
                      className="w-full mt-2 flex items-center justify-center py-2.5 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-900 disabled:opacity-70 disabled:cursor-not-allowed transition-colors"
                    >
                      {isAnalyzing ? (
                        <>
                          <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          Analyzing receipt...
                        </>
                      ) : (
                        'Extract Data'
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Extracted Data Section */}
          <section className="flex flex-col rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="border-b border-slate-100 bg-slate-50/50 px-5 py-4 flex items-center justify-between">
              <h3 className="text-sm font-medium text-slate-900">Extracted Data</h3>
              <span className={`text-xs ${isExtracted ? 'text-green-600 font-medium' : 'text-slate-400'}`}>
                {isExtracted ? 'Ready for review' : 'Awaiting input...'}
              </span>
            </div>
            <div className="flex-1 p-5 flex flex-col" ref={animationParent}>
              {!isExtracted ? (
                <div className="flex-1 min-h-[320px] rounded-lg border border-slate-100 bg-slate-50 flex items-center justify-center">
                  <p className="text-sm text-slate-400">No data extracted yet</p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="flex flex-col h-full justify-between">
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="merchant_name" className="block text-sm font-medium text-slate-700">Merchant Name</label>
                      <input
                        type="text"
                        name="merchant_name"
                        id="merchant_name"
                        value={formData.merchant_name.value ?? ''}
                        onChange={handleInputChange}
                        className={`mt-1 block w-full rounded-md px-3 py-2 text-slate-900 shadow-sm focus:outline-none sm:text-sm ${formData.merchant_name.needs_review
                            ? 'border-amber-500 ring-2 ring-amber-500 focus:border-amber-500 focus:ring-amber-500'
                            : 'border border-slate-300 focus:border-slate-900 focus:ring-1 focus:ring-slate-900'
                          }`}
                        placeholder="E.g. Coffee Shop"
                      />
                      {formData.merchant_name.needs_review && (
                        <p className="mt-1 text-xs text-amber-700 flex items-center gap-1">
                          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                          </svg>
                          Please verify
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="date" className="block text-sm font-medium text-slate-700">Date</label>
                      <input
                        type="date"
                        name="date"
                        id="date"
                        value={formData.date.value ?? ''}
                        onChange={handleInputChange}
                        className={`mt-1 block w-full rounded-md px-3 py-2 text-slate-900 shadow-sm focus:outline-none sm:text-sm ${formData.date.needs_review
                            ? 'border-amber-500 ring-2 ring-amber-500 focus:border-amber-500 focus:ring-amber-500'
                            : 'border border-slate-300 focus:border-slate-900 focus:ring-1 focus:ring-slate-900'
                          }`}
                      />
                      {formData.date.needs_review && (
                        <p className="mt-1 text-xs text-amber-700 flex items-center gap-1">
                          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                          </svg>
                          Please verify
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="sst_tax" className="block text-sm font-medium text-slate-700">SST / Tax</label>
                        <input
                          type="number"
                          step="0.01"
                          name="sst_tax"
                          id="sst_tax"
                          value={formData.sst_tax.value ?? ''}
                          onChange={handleInputChange}
                          className={`mt-1 block w-full rounded-md px-3 py-2 text-slate-900 shadow-sm focus:outline-none sm:text-sm ${formData.sst_tax.needs_review
                              ? 'border-amber-500 ring-2 ring-amber-500 focus:border-amber-500 focus:ring-amber-500'
                              : 'border border-slate-300 focus:border-slate-900 focus:ring-1 focus:ring-slate-900'
                            }`}
                          placeholder="0.00"
                        />
                        {formData.sst_tax.needs_review && (
                          <p className="mt-1 text-xs text-amber-700 flex items-center gap-1">
                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                            Please verify
                          </p>
                        )}
                      </div>
                      <div>
                        <label htmlFor="discounted_amount" className="block text-sm font-medium text-slate-700">Discount</label>
                        <input
                          type="number"
                          step="0.01"
                          name="discounted_amount"
                          id="discounted_amount"
                          value={formData.discounted_amount.value ?? ''}
                          onChange={handleInputChange}
                          className={`mt-1 block w-full rounded-md px-3 py-2 text-slate-900 shadow-sm focus:outline-none sm:text-sm ${formData.discounted_amount.needs_review
                              ? 'border-amber-500 ring-2 ring-amber-500 focus:border-amber-500 focus:ring-amber-500'
                              : 'border border-slate-300 focus:border-slate-900 focus:ring-1 focus:ring-slate-900'
                            }`}
                          placeholder="0.00"
                        />
                        {formData.discounted_amount.needs_review && (
                          <p className="mt-1 text-xs text-amber-700 flex items-center gap-1">
                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                            Please verify
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="total_amount" className="block text-sm font-medium text-slate-700">Total Amount</label>
                        <input
                          type="number"
                          step="0.01"
                          name="total_amount"
                          id="total_amount"
                          value={formData.total_amount.value ?? ''}
                          onChange={handleInputChange}
                          className={`mt-1 block w-full rounded-md px-3 py-2 text-slate-900 shadow-sm focus:outline-none sm:text-sm ${formData.total_amount.needs_review
                              ? 'border-amber-500 ring-2 ring-amber-500 focus:border-amber-500 focus:ring-amber-500'
                              : 'border border-slate-300 focus:border-slate-900 focus:ring-1 focus:ring-slate-900'
                            }`}
                          placeholder="0.00"
                        />
                        {formData.total_amount.needs_review && (
                          <p className="mt-1 text-xs text-amber-700 flex items-center gap-1">
                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                            Please verify
                          </p>
                        )}
                      </div>
                      <div>
                        <label htmlFor="currency" className="block text-sm font-medium text-slate-700">Currency</label>
                        <input
                          type="text"
                          name="currency"
                          id="currency"
                          value={formData.currency.value ?? ''}
                          onChange={handleInputChange}
                          className={`mt-1 block w-full rounded-md px-3 py-2 text-slate-900 shadow-sm focus:outline-none sm:text-sm ${formData.currency.needs_review
                              ? 'border-amber-500 ring-2 ring-amber-500 focus:border-amber-500 focus:ring-amber-500'
                              : 'border border-slate-300 focus:border-slate-900 focus:ring-1 focus:ring-slate-900'
                            }`}
                          placeholder="USD"
                        />
                        {formData.currency.needs_review && (
                          <p className="mt-1 text-xs text-amber-700 flex items-center gap-1">
                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                            Please verify
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Line Items */}
                    {formData.items.length > 0 && (
                      <div className="pt-4 border-t border-slate-200">
                        <h4 className="text-sm font-semibold text-slate-900 mb-3">Line Items</h4>
                        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                          <table className="min-w-full divide-y divide-slate-200 text-sm">
                            <thead className="bg-slate-50">
                              <tr>
                                <th className="px-3 py-2 text-left font-medium text-slate-500">Item Name</th>
                                <th className="px-3 py-2 text-left font-medium text-slate-500 w-24">Qty</th>
                                <th className="px-3 py-2 text-left font-medium text-slate-500 w-28">Unit Price</th>
                                <th className="px-3 py-2 text-left font-medium text-slate-500 w-28">Total</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 bg-white">
                              {formData.items.map((item, idx) => (
                                <tr key={idx}>
                                  <td className="p-2 align-top">
                                    <input
                                      type="text"
                                      value={item.item_name.value ?? ''}
                                      onChange={(e) => handleItemChange(idx, 'item_name', e.target.value)}
                                      className={`block w-full rounded-md px-2 py-1.5 text-slate-900 shadow-sm focus:outline-none sm:text-sm ${item.item_name.needs_review
                                          ? 'border-amber-500 ring-1 ring-amber-500 focus:border-amber-500 focus:ring-amber-500 bg-amber-50'
                                          : 'border border-slate-300 focus:border-slate-900 focus:ring-1 focus:ring-slate-900'
                                        }`}
                                    />
                                    {item.item_name.needs_review && <span className="text-[10px] text-amber-700 mt-0.5 block">Review</span>}
                                  </td>
                                  <td className="p-2 align-top">
                                    <input
                                      type="number"
                                      value={item.quantity.value ?? ''}
                                      onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                                      className={`block w-full rounded-md px-2 py-1.5 text-slate-900 shadow-sm focus:outline-none sm:text-sm ${item.quantity.needs_review
                                          ? 'border-amber-500 ring-1 ring-amber-500 focus:border-amber-500 focus:ring-amber-500 bg-amber-50'
                                          : 'border border-slate-300 focus:border-slate-900 focus:ring-1 focus:ring-slate-900'
                                        }`}
                                    />
                                    {item.quantity.needs_review && <span className="text-[10px] text-amber-700 mt-0.5 block">Review</span>}
                                  </td>
                                  <td className="p-2 align-top">
                                    <input
                                      type="number"
                                      step="0.01"
                                      value={item.unit_price.value ?? ''}
                                      onChange={(e) => handleItemChange(idx, 'unit_price', e.target.value)}
                                      className={`block w-full rounded-md px-2 py-1.5 text-slate-900 shadow-sm focus:outline-none sm:text-sm ${item.unit_price.needs_review
                                          ? 'border-amber-500 ring-1 ring-amber-500 focus:border-amber-500 focus:ring-amber-500 bg-amber-50'
                                          : 'border border-slate-300 focus:border-slate-900 focus:ring-1 focus:ring-slate-900'
                                        }`}
                                    />
                                    {item.unit_price.needs_review && <span className="text-[10px] text-amber-700 mt-0.5 block">Review</span>}
                                  </td>
                                  <td className="p-2 align-top">
                                    <input
                                      type="number"
                                      step="0.01"
                                      value={item.total_item_price.value ?? ''}
                                      onChange={(e) => handleItemChange(idx, 'total_item_price', e.target.value)}
                                      className={`block w-full rounded-md px-2 py-1.5 text-slate-900 shadow-sm focus:outline-none sm:text-sm ${item.total_item_price.needs_review
                                          ? 'border-amber-500 ring-1 ring-amber-500 focus:border-amber-500 focus:ring-amber-500 bg-amber-50'
                                          : 'border border-slate-300 focus:border-slate-900 focus:ring-1 focus:ring-slate-900'
                                        }`}
                                    />
                                    {item.total_item_price.needs_review && <span className="text-[10px] text-amber-700 mt-0.5 block">Review</span>}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-6 mt-auto">
                    <button
                      type="submit"
                      className="w-full flex items-center justify-center py-2.5 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-900 transition-colors"
                    >
                      Save to Records
                    </button>
                  </div>
                </form>
              )}
            </div>
          </section>

        </div>

        {/* Saved Records Section */}
        {mounted && savedRecords.length > 0 && (
          <div className="mt-12">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-slate-900">Saved Records</h2>
              <div className="flex items-center gap-4">
                <button
                  onClick={handleExportCSV}
                  disabled={savedRecords.length === 0}
                  className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <svg className="-ml-0.5 mr-1.5 h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  Export CSV
                </button>
                <button
                  onClick={handleClearAll}
                  className="text-sm text-red-600 hover:text-red-700 font-medium transition-colors"
                >
                  Clear All
                </button>
              </div>
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
              <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50">
                  <tr>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Merchant</th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Date</th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Amount</th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Currency</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-100">
                  {savedRecords.map((record, idx) => (
                    <tr
                      key={idx}
                      className="hover:bg-slate-100 transition-colors cursor-pointer"
                      onClick={() => {
                        setSelectedRecordIndex(idx);
                        setViewModalData(record);
                      }}
                    >
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-900">{record.merchant_name}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{record.date}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900">{record.total_amount}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{record.currency}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Modal Overlay */}
        {viewModalData && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
              <div className="flex items-center justify-between p-6 border-b border-slate-100 shrink-0">
                <h3 className="text-lg font-semibold text-slate-900">
                  {isEditingModal ? 'Edit Record' : 'Record Details'}
                </h3>
                <div className="flex items-center gap-3">
                  {!isEditingModal && (
                    <button
                      onClick={() => setIsEditingModal(true)}
                      className="text-sm font-medium text-indigo-600 hover:text-indigo-700 transition-colors"
                    >
                      Edit
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setViewModalData(null);
                      setSelectedRecordIndex(null);
                      setIsEditingModal(false);
                    }}
                    className="text-slate-400 hover:text-slate-500 transition-colors"
                  >
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>
              <div className="p-6 overflow-y-auto flex-1">
                <div className="grid grid-cols-2 gap-x-6 gap-y-4 mb-8">
                  <div>
                    <span className="block text-xs font-medium text-slate-500 uppercase tracking-wider">Merchant</span>
                    {isEditingModal ? (
                      <input
                        type="text"
                        value={viewModalData.merchant_name}
                        onChange={(e) => handleModalInputChange('merchant_name', e.target.value)}
                        className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-1.5 text-slate-900 shadow-sm focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 sm:text-sm"
                      />
                    ) : (
                      <span className="block mt-1 text-sm font-medium text-slate-900">{viewModalData.merchant_name}</span>
                    )}
                  </div>
                  <div>
                    <span className="block text-xs font-medium text-slate-500 uppercase tracking-wider">Date</span>
                    {isEditingModal ? (
                      <input
                        type="date"
                        value={viewModalData.date}
                        onChange={(e) => handleModalInputChange('date', e.target.value)}
                        className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-1.5 text-slate-900 shadow-sm focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 sm:text-sm"
                      />
                    ) : (
                      <span className="block mt-1 text-sm text-slate-900">{viewModalData.date}</span>
                    )}
                  </div>
                  <div>
                    <span className="block text-xs font-medium text-slate-500 uppercase tracking-wider">SST / Tax</span>
                    {isEditingModal ? (
                      <input
                        type="number"
                        step="0.01"
                        value={viewModalData.sst_tax !== null ? viewModalData.sst_tax : ''}
                        onChange={(e) => handleModalInputChange('sst_tax', e.target.value === '' ? null : Number(e.target.value))}
                        className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-1.5 text-slate-900 shadow-sm focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 sm:text-sm"
                      />
                    ) : (
                      <span className="block mt-1 text-sm text-slate-900">{viewModalData.sst_tax !== null ? viewModalData.sst_tax : '-'}</span>
                    )}
                  </div>
                  <div>
                    <span className="block text-xs font-medium text-slate-500 uppercase tracking-wider">Discount</span>
                    {isEditingModal ? (
                      <input
                        type="number"
                        step="0.01"
                        value={viewModalData.discounted_amount !== null ? viewModalData.discounted_amount : ''}
                        onChange={(e) => handleModalInputChange('discounted_amount', e.target.value === '' ? null : Number(e.target.value))}
                        className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-1.5 text-slate-900 shadow-sm focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 sm:text-sm"
                      />
                    ) : (
                      <span className="block mt-1 text-sm text-slate-900">{viewModalData.discounted_amount !== null ? viewModalData.discounted_amount : '-'}</span>
                    )}
                  </div>
                  <div>
                    <span className="block text-xs font-medium text-slate-500 uppercase tracking-wider">Total Amount</span>
                    {isEditingModal ? (
                      <div className="flex gap-2">
                        <input
                          type="number"
                          step="0.01"
                          value={viewModalData.total_amount !== null ? viewModalData.total_amount : ''}
                          onChange={(e) => handleModalInputChange('total_amount', e.target.value === '' ? null : Number(e.target.value))}
                          className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-1.5 text-slate-900 shadow-sm focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 sm:text-sm"
                        />
                        <input
                          type="text"
                          value={viewModalData.currency}
                          onChange={(e) => handleModalInputChange('currency', e.target.value)}
                          className="mt-1 block w-24 rounded-md border border-slate-300 px-3 py-1.5 text-slate-900 shadow-sm focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 sm:text-sm"
                        />
                      </div>
                    ) : (
                      <span className="block mt-1 text-sm font-semibold text-slate-900">{viewModalData.total_amount} {viewModalData.currency}</span>
                    )}
                  </div>
                </div>

                {viewModalData.items && viewModalData.items.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900 mb-3">Line Items</h4>
                    <div className="overflow-x-auto rounded-lg border border-slate-200">
                      <table className="min-w-full divide-y divide-slate-200 text-sm">
                        <thead className="bg-slate-50">
                          <tr>
                            <th className="px-4 py-3 text-left font-medium text-slate-500">Item</th>
                            <th className="px-4 py-3 text-left font-medium text-slate-500">Qty</th>
                            <th className="px-4 py-3 text-left font-medium text-slate-500">Unit Price</th>
                            <th className="px-4 py-3 text-left font-medium text-slate-500">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {viewModalData.items.map((item, idx) => (
                            <tr key={idx}>
                              <td className="px-4 py-2 text-slate-900 align-top">
                                {isEditingModal ? (
                                  <input
                                    type="text"
                                    value={item.item_name || ''}
                                    onChange={(e) => handleModalItemChange(idx, 'item_name', e.target.value || null)}
                                    className="block w-full rounded-md border border-slate-300 px-2 py-1 text-slate-900 shadow-sm focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 sm:text-sm"
                                  />
                                ) : (
                                  item.item_name || '-'
                                )}
                              </td>
                              <td className="px-4 py-2 text-slate-500 align-top">
                                {isEditingModal ? (
                                  <input
                                    type="number"
                                    value={item.quantity !== null ? item.quantity : ''}
                                    onChange={(e) => handleModalItemChange(idx, 'quantity', e.target.value === '' ? null : Number(e.target.value))}
                                    className="block w-full rounded-md border border-slate-300 px-2 py-1 text-slate-900 shadow-sm focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 sm:text-sm"
                                  />
                                ) : (
                                  item.quantity !== null ? item.quantity : '-'
                                )}
                              </td>
                              <td className="px-4 py-2 text-slate-500 align-top">
                                {isEditingModal ? (
                                  <input
                                    type="number"
                                    step="0.01"
                                    value={item.unit_price !== null ? item.unit_price : ''}
                                    onChange={(e) => handleModalItemChange(idx, 'unit_price', e.target.value === '' ? null : Number(e.target.value))}
                                    className="block w-full rounded-md border border-slate-300 px-2 py-1 text-slate-900 shadow-sm focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 sm:text-sm"
                                  />
                                ) : (
                                  item.unit_price !== null ? item.unit_price : '-'
                                )}
                              </td>
                              <td className="px-4 py-2 text-slate-900 font-medium align-top">
                                {isEditingModal ? (
                                  <input
                                    type="number"
                                    step="0.01"
                                    value={item.total_item_price !== null ? item.total_item_price : ''}
                                    onChange={(e) => handleModalItemChange(idx, 'total_item_price', e.target.value === '' ? null : Number(e.target.value))}
                                    className="block w-full rounded-md border border-slate-300 px-2 py-1 text-slate-900 shadow-sm focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 sm:text-sm"
                                  />
                                ) : (
                                  item.total_item_price !== null ? item.total_item_price : '-'
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
              <div className="p-4 border-t border-slate-100 bg-slate-50 shrink-0 flex justify-end gap-3">
                {isEditingModal ? (
                  <>
                    <button
                      onClick={() => setIsEditingModal(false)}
                      className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md shadow-sm hover:bg-slate-50 transition-colors focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleSaveModal}
                      className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md shadow-sm hover:bg-slate-800 transition-colors focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2"
                    >
                      Save Changes
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => {
                      setViewModalData(null);
                      setSelectedRecordIndex(null);
                      setIsEditingModal(false);
                    }}
                    className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md shadow-sm hover:bg-slate-50 transition-colors focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2"
                  >
                    Close
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
