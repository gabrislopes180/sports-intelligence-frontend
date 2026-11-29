"use client"

import { useRawRecords } from "@/entities/records"
import { capabilities } from "@/shared/api"
import { Button } from "@/shared/ui/button"
import { notify } from "@/shared/ui/notice"

/** Baixa um JSON com todas as coleções, como gravadas (sem correções aplicadas). */
export function BackupButton() {
  const { data: store } = useRawRecords()
  return (
    <Button
      disabled={!capabilities.downloads || !store}
      onClick={async () => {
        if (!capabilities.downloads || !store) return
        const data = JSON.stringify(
          {
            exported_at: new Date().toISOString(),
            schema: 1,
            collections: store,
          },
          null,
          2
        )
        try {
          await capabilities.downloads.save({
            filename: `sports-intelligence-backup-${new Date().toISOString().slice(0, 10)}.json`,
            data,
          })
          notify("Backup salvo.")
        } catch {
          notify("Backup não salvo.", "err")
        }
      }}
    >
      Baixar backup completo
    </Button>
  )
}
