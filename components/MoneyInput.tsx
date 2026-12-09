"use client";
import { useEffect, useState, type InputHTMLAttributes } from "react";
import { moneyInput, parseMoney } from "@/lib/format";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type" | "inputMode"> & {
  value: number;
  onChange: (v: number) => void;
};

/**
 * Campo de valor em reais. Guarda o texto digitado (com vírgula ou ponto) e só
 * repassa o número; assim "12," não vira "12" no meio da digitação.
 */
export function MoneyInput({ value, onChange, ...rest }: Props) {
  const [text, setText] = useState(() => moneyInput(value));
  // Se o valor mudar por fora (ex.: novo rascunho), atualiza o texto.
  useEffect(() => {
    setText((t) => (parseMoney(t) === (value || 0) ? t : moneyInput(value)));
  }, [value]);
  return (
    <input {...rest} type="text" inputMode="decimal" autoComplete="off" value={text}
      onChange={(e) => { setText(e.target.value); onChange(parseMoney(e.target.value)); }} />
  );
}
