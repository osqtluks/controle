"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import type { Ambiente } from "../tipos";
import { FormAmbiente } from "./controles";

export function EditarAmbienteBotao({ ambiente }: { ambiente: Ambiente }) {
  const [aberto, setAberto] = useState(false);
  if (!aberto)
    return (
      <button type="button" onClick={() => setAberto(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm hover:bg-hover">
        <Pencil size={14} /> Editar
      </button>
    );
  return (
    <div className="w-full max-w-xl rounded-xl border border-accent/40 bg-card p-4">
      <FormAmbiente ambiente={ambiente} fechar={() => setAberto(false)} />
    </div>
  );
}
