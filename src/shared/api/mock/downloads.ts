import type { Downloads } from "@/shared/api/capabilities"

/** Download direto pelo navegador (link temporário). */
export function createBrowserDownloads(): Downloads {
  return {
    async save({ filename, data }) {
      const blob =
        data instanceof Blob
          ? data
          : new Blob([data], { type: "application/json" })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = filename
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      return true
    },
  }
}
