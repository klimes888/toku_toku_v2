"use client";

import { useState, useEffect, ReactNode } from "react";
import { Table as TableType } from "@tanstack/react-table";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Icons } from "@/components/icons";
import { useDebounce } from "@/hooks/use-debounce";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type FilterUpdateFn = (type: string, values: string[]) => void;

export type FilterOption = {
  label: string;
  value: string;
};

interface DataTableToolbarProps<TData> {
  /**
   * The table instance from TanStack Table.
   * Can be null if the table is still loading.
   */
  table: TableType<TData> | null;

  /**
   * Column to use for text search filtering.
   * Default is "title".
   */
  searchColumn?: string;

  /**
   * Placeholder for the search input.
   */
  searchPlaceholder?: string;

  /**
   * Optional additional filters to render below the main toolbar.
   * These will be rendered in a flex layout that's responsive.
   */
  filterComponents?: ReactNode;

  /**
   * Whether to use URL-based state management for filters.
   * If true, filters will be synced with URL parameters.
   */
  useUrlState?: boolean;

  /**
   * Array of filter options to display as tabs.
   * Each option should have a label and value.
   */
  filterOptions?: FilterOption[];

  /**
   * Filter type name to use for the filter in URL parameters.
   * Default is "categories".
   */
  filterParamName?: string;
}

export function DataTableToolbar<TData>({
  table,
  searchColumn = "title",
  searchPlaceholder = "Filter...",
  filterComponents,
  useUrlState = false,
  filterOptions = [],
  filterParamName = "categories",
}: DataTableToolbarProps<TData>) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Local state for the search input value - initialized from URL if useUrlState is true
  const [searchValue, setSearchValue] = useState<string>(() => {
    if (useUrlState) {
      return searchParams.get(searchColumn) || "";
    }
    return (table?.getColumn(searchColumn)?.getFilterValue() as string) ?? "";
  });

  // Create a debounced version of the search value that only updates after 300ms of no changes
  const debouncedSearchValue = useDebounce<string>(searchValue, 300);

  // Effect to update the table filter when the debounced value changes
  useEffect(() => {
    if (table) {
      table.getColumn(searchColumn)?.setFilterValue(debouncedSearchValue);
    }

    // If useUrlState is true, also update the URL parameters
    if (useUrlState) {
      const params = new URLSearchParams(searchParams.toString());

      if (debouncedSearchValue) {
        params.set(searchColumn, debouncedSearchValue);
      } else {
        params.delete(searchColumn);
      }

      router.push(`${pathname}?${params.toString()}`);
    }
  }, [
    debouncedSearchValue,
    table,
    searchColumn,
    useUrlState,
    searchParams,
    pathname,
    router,
  ]);

  // Helper function to update URL params for any filter
  const updateFilters: FilterUpdateFn = (type: string, values: string[]) => {
    if (!useUrlState) return;

    const params = new URLSearchParams(searchParams.toString());

    // Remove all existing values for this filter type
    params.delete(type);

    // Add new values
    values.forEach((value) => {
      params.append(type, value);
    });

    // Update URL
    router.push(`${pathname}?${params.toString()}`);
  };

  // Get currently selected filter from URL params
  const selectedFilters = useUrlState ? searchParams.getAll(filterParamName) : [];

  // Handle filter tab selection for multi-select
  const handleFilterSelect = (filterValue: string | null) => {
    if (!useUrlState) return;

    // If "All" (null) is selected, clear all filters for this param
    if (filterValue === null) {
      updateFilters(filterParamName, []);
      return;
    }

    const currentValues = searchParams.getAll(filterParamName);
    const newValues = currentValues.includes(filterValue)
      ? currentValues.filter((v) => v !== filterValue) // Deselect
      : [...currentValues, filterValue]; // Select

    updateFilters(filterParamName, newValues);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-4 justify-between">
        <div className="flex flex-1 items-center space-x-2">
          <Input
            placeholder={searchPlaceholder}
            value={searchValue}
            onChange={(event) => setSearchValue(event.target.value)}
            className="h-8 w-[150px] lg:w-[250px]"
          />
        </div>
        {table && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="ml-auto">
                <Icons.columns className="mr-2 h-4 w-4" />
                Columns
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {table
                .getAllColumns()
                .filter((column) => column.getCanHide())
                .map((column) => {
                  return (
                    <DropdownMenuCheckboxItem
                      key={column.id}
                      className="capitalize"
                      checked={column.getIsVisible()}
                      onCheckedChange={(value) =>
                        column.toggleVisibility(!!value)
                      }
                    >
                      {column.id}
                    </DropdownMenuCheckboxItem>
                  );
                })}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {/* Filter tabs */}
      {filterOptions.length > 0 && (
        <div className="border-b space-x-2">
          <div className="flex overflow-x-auto">
            {/* "All" tab */}
            <button
                type="button"
              onClick={() => handleFilterSelect(null)}
              className={cn(
                "px-3 py-1.5 text-sm font-medium rounded-md border",
                selectedFilters.length === 0
                  ? "bg-primary text-primary-foreground border-primary"
                  : "border-border text-muted-foreground hover:bg-muted/50"
              )}
            >
              All
            </button>

            {/* Individual filter tabs */}
            {filterOptions.map((option) => (
              <button
                type="button"
                key={option.value}
                onClick={() => handleFilterSelect(option.value)}
                className={cn(
                  "px-3 py-1.5 text-sm font-medium rounded-md border",
                  selectedFilters.includes(option.value)
                    ? "bg-primary text-primary-foreground border-primary"
                    : "border-border text-muted-foreground hover:bg-muted/50"
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Additional filter components (excluding categories which are now tabs) */}
      {filterComponents && (
        <div className="flex flex-col sm:flex-row gap-6 items-end">
          {filterComponents}
        </div>
      )}
    </div>
  );
}
