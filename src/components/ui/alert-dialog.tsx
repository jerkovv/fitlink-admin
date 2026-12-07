import * as React from 'react'
import * as AlertDialogPrimitive from '@radix-ui/react-alert-dialog'

import { cn } from '@/lib/utils'

const AlertDialog = AlertDialogPrimitive.Root

function AlertDialogContent({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Content>) {
  return (
    <AlertDialogPrimitive.Portal>
      <AlertDialogPrimitive.Overlay data-slot="ad-overlay" className="fixed inset-0 z-[60] bg-black/50" />
      <AlertDialogPrimitive.Content
        data-slot="ad-content"
        className={cn(
          // Telefon: list odozdo preko cele sirine; od sm centriran prozor kao ranije.
          'fixed inset-x-0 bottom-0 z-[60] max-h-[90dvh] w-full overflow-y-auto rounded-t-2xl border border-b-0 border-border bg-background p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] shadow-xl focus:outline-none',
          'sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[calc(100%-2rem)] sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:border-b sm:p-6',
          className,
        )}
        {...props}
      />
    </AlertDialogPrimitive.Portal>
  )
}

function AlertDialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Title>) {
  return (
    <AlertDialogPrimitive.Title
      className={cn('font-display text-lg font-semibold text-foreground', className)}
      {...props}
    />
  )
}

function AlertDialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Description>) {
  return (
    <AlertDialogPrimitive.Description
      className={cn('mt-2 text-sm text-muted-foreground', className)}
      {...props}
    />
  )
}

function AlertDialogFooter({ className, ...props }: React.ComponentProps<'div'>) {
  // Na telefonu dugmad jedno ispod drugog, glavna radnja gore (bliza palcu je donja: Otkazi).
  return (
    <div
      className={cn(
        'mt-6 flex flex-col-reverse gap-2 [&>button]:w-full sm:flex-row sm:justify-end sm:[&>button]:w-auto',
        className,
      )}
      {...props}
    />
  )
}

export { AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter }
