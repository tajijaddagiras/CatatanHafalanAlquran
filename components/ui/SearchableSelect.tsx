"use client";

import { useState, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";

interface Option {
    value: string;
    label: string;
}

interface SearchableSelectProps {
    options: Option[];
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    className?: string;
    disabled?: boolean;
}

export function SearchableSelect({
    options,
    value,
    onChange,
    placeholder = "-- Pilih --",
    className,
    disabled = false
}: SearchableSelectProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const containerRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const selectedOption = options.find(opt => opt.value === value);

    const filteredOptions = options.filter(opt =>
        opt.label.toLowerCase().includes(searchTerm.toLowerCase())
    );

    // Only show search if there are many options (e.g., more than 5)
    const showSearch = options.length > 5;

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const handleToggle = () => {
        if (disabled) return;
        setIsOpen(!isOpen);
        if (!isOpen && showSearch) {
            setSearchTerm("");
            setTimeout(() => inputRef.current?.focus(), 100);
        }
    };

    const handleSelect = (val: string) => {
        onChange(val);
        setIsOpen(false);
        setSearchTerm("");
    };

    return (
        <div className={cn("relative w-full", className)} ref={containerRef}>
            <div
                onClick={handleToggle}
                className={cn(
                    "w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl p-3.5 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer flex items-center justify-between transition-all",
                    isOpen && "ring-4 ring-emerald-500/10",
                    disabled && "opacity-50 cursor-not-allowed"
                )}
            >
                <span className={cn(!selectedOption && "text-slate-400 font-medium")}>
                    {selectedOption ? selectedOption.label : placeholder}
                </span>
                <span className={cn("material-icons-round text-lg transition-transform text-slate-400", isOpen && "rotate-180")}>
                    expand_more
                </span>
            </div>

            {isOpen && (
                <div className="absolute z-50 w-full mt-2 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl shadow-2xl shadow-slate-200/50 dark:shadow-none overflow-hidden animate-in fade-in zoom-in duration-200 origin-top">
                    {showSearch && (
                        <div className="p-2 border-b border-slate-50 dark:border-slate-800">
                            <div className="relative flex items-center">
                                <span className="material-icons-round absolute left-3 text-slate-400 text-sm">search</span>
                                <input
                                    ref={inputRef}
                                    type="text"
                                    className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-lg py-2 pl-9 pr-4 text-[11px] font-bold text-slate-800 dark:text-slate-200 outline-none placeholder:text-slate-400"
                                    placeholder="Cari..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </div>
                        </div>
                    )}
                    <div className="max-h-60 overflow-y-auto custom-scrollbar">
                        {filteredOptions.length > 0 ? (
                            filteredOptions.map((opt) => (
                                <div
                                    key={opt.value}
                                    onClick={() => handleSelect(opt.value)}
                                    className={cn(
                                        "px-4 py-2.5 text-[11px] font-bold cursor-pointer transition-colors flex items-center justify-between",
                                        value === opt.value
                                            ? "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400"
                                            : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                                    )}
                                >
                                    {opt.label}
                                    {value === opt.value && <span className="material-icons-round text-sm">check</span>}
                                </div>
                            ))
                        ) : (
                            <div className="px-4 py-8 text-center text-slate-400 text-[10px] font-bold uppercase tracking-widest italic">
                                Tiada padanan dijumpai
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
