/**
 * Acesso protegido ao localStorage: pode faltar (janela privada, dados bloqueados)
 * ou lançar exceção (cota). Nunca quebra a tela; devolve o padrão.
 */
export function readLocal(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null
  } catch {
    return null
  }
}

export function writeLocal(key: string, value: string): boolean {
  try {
    globalThis.localStorage?.setItem(key, value)
    return true
  } catch {
    return false
  }
}

export function removeLocal(key: string) {
  try {
    globalThis.localStorage?.removeItem(key)
  } catch {
    // indisponível: nada a remover
  }
}
