"use client"

import { buttonVariants } from "@/shared/ui/button"
import { cn } from "@/shared/lib/utils"

/** Botão com aparência de botão secundário que abre o seletor de arquivos. */
export function FileButton({
  label,
  onFiles,
  accept = "image/*",
  multiple = true,
  hidden,
  inputRef,
}: {
  label: string
  onFiles: (files: File[]) => void
  accept?: string
  multiple?: boolean
  hidden?: boolean
  inputRef?: React.Ref<HTMLInputElement>
}) {
  return (
    <label
      hidden={hidden}
      className={cn(
        buttonVariants({ variant: "outline" }),
        "relative cursor-pointer overflow-hidden text-[15px]",
        hidden && "hidden"
      )}
    >
      {label}
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="absolute inset-0 cursor-pointer opacity-0"
        onChange={(e) => {
          onFiles([...(e.target.files ?? [])])
          e.target.value = ""
        }}
      />
    </label>
  )
}
