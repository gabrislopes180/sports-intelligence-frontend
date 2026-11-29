"use client"

import { useState } from "react"

import {
  MODEL_OPTIONS,
  modelChoice,
  saveModelChoice,
} from "@/entities/research-session"
import { Meta } from "@/shared/ui/layout"
import { NativeSelect, NativeSelectOption } from "@/shared/ui/native-select"
import { notify } from "@/shared/ui/notice"

/** Modelo usado nas próximas pesquisas (preferência deste aparelho). */
export function ModelSelect() {
  const [value, setValue] = useState(modelChoice)
  return (
    <>
      <label htmlFor="s-model" className="text-[.8rem] text-muted-foreground">
        Modelo usado nas próximas pesquisas
      </label>
      <NativeSelect
        id="s-model"
        value={value}
        onChange={(e) => {
          setValue(e.target.value)
          if (saveModelChoice(e.target.value))
            notify("Preferência salva neste aparelho.")
          else
            notify(
              "Não foi possível salvar a preferência neste navegador.",
              "err"
            )
        }}
      >
        {MODEL_OPTIONS.map((o) => (
          <NativeSelectOption key={o.value} value={o.value}>
            {o.label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <Meta>
        A troca vale só para as próximas pesquisas neste aparelho. O padrão
        continua sendo o modelo atual.
      </Meta>
    </>
  )
}
