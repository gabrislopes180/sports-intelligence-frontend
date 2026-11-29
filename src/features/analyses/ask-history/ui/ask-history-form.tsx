"use client"

import { useState } from "react"
import { create } from "zustand"

import { useRecords } from "@/entities/records"
import { capabilities, errorCode } from "@/shared/api"
import { Button } from "@/shared/ui/button"
import { Input } from "@/shared/ui/input"
import { Meta, Row, Sheet } from "@/shared/ui/layout"
import { Markdown } from "@/shared/ui/markdown"
import { notify } from "@/shared/ui/notice"

import { askPrompt, retrieve } from "../lib/retrieve"

/** Última resposta (mantida ao trocar de aba). */
const useAnswer = create<{ answer: string }>(() => ({ answer: "" }))

/** "Pergunte ao histórico": a resposta usa só os registros guardados e cita os IDs. */
export function AskHistoryForm() {
  const { data: store } = useRecords()
  const answer = useAnswer((s) => s.answer)
  const [question, setQuestion] = useState("")
  const [streaming, setStreaming] = useState<string | null>(null)
  const setAnswer = (a: string) => useAnswer.setState({ answer: a })

  return (
    <Sheet
      render="form"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!store) return
        const q = question.trim()
        const { context, n } = retrieve(store, q)
        if (!n)
          return setAnswer(
            "Não há registros guardados que correspondam a essa pergunta."
          )
        if (!capabilities.sample)
          return setAnswer(
            `Encontrei ${n} registro(s) relacionados. Use a busca acima para abri-los (a resposta automática não está disponível nesta visualização).`
          )
        setStreaming("Consultando os registros…")
        try {
          const { text } = await capabilities.sample(askPrompt(q, context), {
            modelTier: "default",
            onText: ({ text }: { text: string }) => setStreaming(text),
          })
          setAnswer(text)
        } catch (err) {
          const c = errorCode(err)
          const msg =
            c === "not_granted"
              ? "Você não autorizou o uso do Claude nesta página. Use a busca acima."
              : `Não foi possível responder agora (${c ?? "erro"}).`
          setAnswer(msg)
          notify(msg, "err")
        }
        setStreaming(null)
      }}
    >
      <label
        htmlFor="a-question"
        className="text-[.8rem] text-muted-foreground"
      >
        Pergunte ao histórico
      </label>
      <Row>
        <Input
          id="a-question"
          placeholder="Qual foi nossa análise anterior sobre o JSN?"
          required
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <Button type="submit">Perguntar</Button>
      </Row>
      <Meta>
        A resposta usa só os registros guardados que combinam com a pergunta, e
        cita os IDs.
      </Meta>
      {streaming !== null || answer ? (
        <Markdown className="border-t pt-2" source={streaming ?? answer} />
      ) : null}
    </Sheet>
  )
}
