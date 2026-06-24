'use client'

import * as React from 'react'
import * as SliderPrimitive from '@radix-ui/react-slider'

import { cn } from '@/lib/utils'

function Slider({
  className,
  ...props
}: React.ComponentProps<typeof SliderPrimitive.Root>) {
  const thumbCount =
    Array.isArray(props.value) && props.value.length > 0
      ? props.value.length
      : 1

  return (
    <SliderPrimitive.Root
      data-slot="slider"
      className={cn(
        'relative flex w-full touch-none select-none items-center',
        className,
      )}
      {...props}
    >
      <SliderPrimitive.Track
        data-slot="slider-track"
        className="bg-muted relative h-1 w-full grow overflow-hidden rounded-full"
      >
        <SliderPrimitive.Range
          data-slot="slider-range"
          className="bg-primary absolute h-full transition-[left,right,width] duration-200 ease-out"
        />
      </SliderPrimitive.Track>
      {Array.from({ length: thumbCount }).map((_, index) => (
        <SliderPrimitive.Thumb
          key={index}
          data-slot="slider-thumb"
          className="border-primary bg-primary-foreground ring-primary/20 block size-4 rounded-full border shadow-sm ring-4 transition-[transform,colors] duration-200 ease-out will-change-transform focus-visible:outline-none focus-visible:ring-ring/50 focus-visible:ring-[3px]"
        />
      ))}
    </SliderPrimitive.Root>
  )
}

export { Slider }
