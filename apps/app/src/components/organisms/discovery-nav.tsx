'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'

import { DiscoveryFilterPanel } from '@/components/organisms/discovery-filter-panel'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { useMainContext } from '@/context/MainContext'

export function DiscoveryNav() {
  const {
    panelCollapsed,
    setPanelCollapsed,
    mobileFilterOpen,
    setMobileFilterOpen,
  } = useMainContext()

  return (
    <>
      <aside
        className={[
          'absolute top-16 bottom-4 left-4 z-20 hidden w-[300px] rounded-2xl  p-2 shadow-[0_16px_60px_rgba(37,28,20,0.18)] backdrop-blur-md transition-all duration-300 md:block',
          panelCollapsed ? 'translate-x-[-276px]' : 'translate-x-0',
        ].join(' ')}
      >
        <button
          type="button"
          onClick={() => setPanelCollapsed(!panelCollapsed)}
          className="absolute -right-3 top-3 inline-flex h-7 w-7 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-800 shadow-sm transition hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
          aria-label={panelCollapsed ? '필터 패널 펼치기' : '필터 패널 접기'}
        >
          {panelCollapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>

        <ScrollArea
          className={
            panelCollapsed
              ? 'pointer-events-none opacity-0'
              : 'h-full opacity-100 transition'
          }
        >
          <DiscoveryFilterPanel variant="sidebar" />
        </ScrollArea>
      </aside>

      <Sheet
        open={mobileFilterOpen}
        onOpenChange={(open) => {
          if (!open) setMobileFilterOpen(false)
        }}
      >
        <SheetContent side="bottom" className="rounded-t-xl">
          <SheetHeader className="p-0">
            <SheetTitle className="text-sm text-stone-800">필터</SheetTitle>
          </SheetHeader>
          <div className="grid gap-3 pt-2">
            <DiscoveryFilterPanel variant="sidebar" />
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
