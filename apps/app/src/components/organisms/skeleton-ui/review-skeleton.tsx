'use client'

import { Card, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'

export function ReviewCardSkeleton() {
  return (
    <Card className="bg-card/55">
      <CardContent className="p-5">
        <div className="flex items-start gap-3">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <Skeleton className="h-4 w-1/3" />
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-3.5 w-20" />
                  <Skeleton className="h-3.5 w-16" />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Skeleton className="h-7 w-16 rounded-full" />
                <Skeleton className="h-7 w-20 rounded-full" />
              </div>
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Skeleton className="h-10 rounded-2xl" />
              <Skeleton className="h-10 rounded-2xl" />
              <Skeleton className="h-10 rounded-2xl" />
              <Skeleton className="h-10 rounded-2xl" />
            </div>

            <Separator className="my-4 opacity-60" />

            <div className="space-y-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-2/3" />
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="aspect-square rounded-2xl" />
              ))}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export function ReviewTabSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Card className="bg-card/55">
        <CardContent className="p-5">
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-4 rounded-full" />
            <Skeleton className="h-5 w-28" />
            <Skeleton className="ml-auto h-6 w-20 rounded-full" />
          </div>
          <div className="mt-3 rounded-2xl border border-border bg-background/25 p-4">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-2 h-4 w-full" />
            <Skeleton className="mt-2 h-4 w-4/5" />
          </div>
          <div className="mt-4 flex flex-wrap items-end gap-8">
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-20" />
              <Skeleton className="h-8 w-24" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-5 w-28" />
            </div>
          </div>
          <Separator className="my-4 opacity-60" />
          <div className="grid gap-3 md:grid-cols-[300px_1fr]">
            <div className="grid gap-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-12 rounded-2xl" />
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card/55">
        <CardContent className="p-5">
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-4 rounded-full" />
            <Skeleton className="h-5 w-24" />
            <Skeleton className="ml-auto h-8 w-20 rounded-full" />
          </div>
          <Skeleton className="mt-3 h-4 w-3/4" />
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-14 rounded-2xl" />
            ))}
          </div>
          <div className="mt-4 rounded-2xl border border-border bg-background/25 p-3">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="mt-3 h-10 w-full rounded-2xl" />
            <Skeleton className="mt-3 h-24 w-full rounded-2xl" />
            <div className="mt-3 flex items-center justify-end gap-2">
              <Skeleton className="h-9 w-20 rounded-xl" />
              <Skeleton className="h-9 w-24 rounded-xl" />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card/55">
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-8 w-20 rounded-full" />
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <ReviewCardSkeleton key={index} />
        ))}
      </div>

      <div className="flex items-center justify-center gap-2 pt-2">
        <Skeleton className="h-9 w-20 rounded-xl" />
        <Skeleton className="h-9 w-52 rounded-xl" />
        <Skeleton className="h-9 w-20 rounded-xl" />
      </div>
    </div>
  )
}
