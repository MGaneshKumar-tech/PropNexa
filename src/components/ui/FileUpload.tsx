'use client'

import React, { useRef, useState } from 'react'
import { Upload, X, FileText, CheckCircle2, AlertCircle } from 'lucide-react'
import { Button } from './Button'

interface FileUploadProps {
  label?: string
  accept?: string
  multiple?: boolean
  maxSizeMB?: number
  helperText?: string
  onFilesSelected?: (files: File[]) => void
  onFileRemove?: (index: number) => void
  existingFiles?: string[]
}

export function FileUpload({
  label,
  accept = '.pdf,.png,.jpg,.jpeg',
  multiple = false,
  maxSizeMB = 10,
  helperText = 'PDF, PNG, or JPG up to 10MB',
  onFilesSelected,
  onFileRemove,
  existingFiles = [],
}: FileUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [selectedFiles, setSelectedFiles] = useState<{ name: string; size: string; status: 'uploaded' | 'ready' }[]>([])
  const [dragActive, setDragActive] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return
    setErrorMsg(null)

    const validFiles: File[] = []
    const fileListArray = Array.from(files)

    for (const file of fileListArray) {
      if (file.size > maxSizeMB * 1024 * 1024) {
        setErrorMsg(`File ${file.name} exceeds ${maxSizeMB}MB limit.`)
        continue
      }
      validFiles.push(file)
    }

    if (validFiles.length > 0) {
      const newItems = validFiles.map((f) => ({
        name: f.name,
        size: (f.size / (1024 * 1024)).toFixed(2) + ' MB',
        status: 'ready' as const,
      }))

      if (multiple) {
        setSelectedFiles((prev) => [...prev, ...newItems])
      } else {
        setSelectedFiles(newItems)
      }

      if (onFilesSelected) {
        onFilesSelected(validFiles)
      }
    }
  }

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFiles(e.dataTransfer.files)
    }
  }

  const removeFile = (idx: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))
    if (onFileRemove) onFileRemove(idx)
  }

  return (
    <div className="space-y-2">
      {label && (
        <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
          {label}
        </label>
      )}

      {/* Drop Zone */}
      <div
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${
          dragActive
            ? 'border-[#10B981] bg-emerald-50/50'
            : 'border-gray-300 hover:border-[#10B981] hover:bg-slate-50/50'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={(e) => handleFiles(e.target.files)}
          className="hidden"
        />

        <div className="flex flex-col items-center justify-center space-y-2">
          <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center text-[#10B981]">
            <Upload className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-bold text-[#0F2D4A]">
              Click to upload <span className="font-normal text-gray-500">or drag and drop</span>
            </p>
            <p className="text-[11px] text-gray-400 mt-0.5">{helperText}</p>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-1.5 text-xs text-rose-600 bg-rose-50 p-2.5 rounded-xl border border-rose-200">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Selected Files List */}
      {(selectedFiles.length > 0 || existingFiles.length > 0) && (
        <div className="space-y-2 pt-1">
          {existingFiles.map((name, idx) => (
            <div
              key={`existing-${idx}`}
              className="flex items-center justify-between bg-emerald-50/60 border border-emerald-200 p-3 rounded-xl text-xs"
            >
              <div className="flex items-center gap-2 overflow-hidden">
                <FileText className="w-4 h-4 text-[#10B981] shrink-0" />
                <span className="font-medium text-gray-800 truncate">{name}</span>
                <span className="text-[10px] bg-emerald-100 text-[#0F2D4A] px-2 py-0.5 rounded-full font-bold">
                  Existing
                </span>
              </div>
              <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
            </div>
          ))}

          {selectedFiles.map((file, idx) => (
            <div
              key={`selected-${idx}`}
              className="flex items-center justify-between bg-white border border-gray-200 p-3 rounded-xl text-xs shadow-2xs"
            >
              <div className="flex items-center gap-2 overflow-hidden">
                <FileText className="w-4 h-4 text-[#10B981] shrink-0" />
                <div className="truncate">
                  <span className="font-semibold text-gray-800 block truncate">{file.name}</span>
                  <span className="text-[10px] text-gray-400">{file.size} • Ready for upload</span>
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  removeFile(idx)
                }}
                className="p-1 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
