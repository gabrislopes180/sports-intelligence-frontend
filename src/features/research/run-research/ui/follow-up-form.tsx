"use client"

import { useQueryClient } from "@tanstack/react-query"
import { useState } from "react"

import type { Research } from "@/entities/records"
import { deltaPrompt } from "@/entities/research-session"
import { day } from "@/shared/lib/format"
import { Button } from "@/shared/ui/button"
import { FileButton } from "@/shared/ui/file-button"
import { Input } from "@/shared/ui/input"
import { Row } from "@/shared/ui/layout"

import { continueResearch } from "../model/actions"

/** Continuar a conversa na mesma sessão: nova pergunta, prints ou só o que mudou. */
export function FollowUpForm({ research: r }: { research: Research }) {
  const qc = useQueryClient()
  const [msg, setMsg] = useState("")
  const [files, setFiles] = useState<File[]>([])

  return (
    <form
      className="grid gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        const text = msg.trim()
        if (!r.session_id || !text) return
        continueResearch(qc, r, text, files)
        setMsg("")
        setFiles([])
      }}
    >
      <Input
        placeholder="Continuar: linhas, odds ou uma pergunta"
        required
        value={msg}
        onChange={(e) => setMsg(e.target.value)}
      />
      <Row wrap>
        <FileButton
          label={files.length ? `Prints (${files.length})` : "Prints"}
          onFiles={setFiles}
        />
        <Button type="submit">Enviar na mesma sessão</Button>
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            r.session_id &&
            continueResearch(
              qc,
              r,
              deltaPrompt(day(r.finished_at ?? r.created_at, true)),
              []
            )
          }
        >
          Atualizar só o que mudou
        </Button>
      </Row>
    </form>
  )
}
