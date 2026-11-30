"use client";

import { useState } from "react";
import { avaliarVpd, dli, diluicao, ecParaPpm, ppmParaEc, vpd, VPD_IDEAL } from "@ct/core";
import { Input } from "@/components/ui/form";
import { cn } from "@/lib/cn";

const n = (s: string) => Number(s.replace(",", "."));
const ok = (s: string) => s.trim() !== "" && Number.isFinite(n(s));

function Caixa({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2 rounded-xl border border-line bg-card p-3">
      <div className="text-sm font-medium">{titulo}</div>
      {children}
    </div>
  );
}

function Num({ rotulo, v, set }: { rotulo: string; v: string; set: (s: string) => void }) {
  return (
    <label className="space-y-0.5">
      <span className="text-[11px] text-muted">{rotulo}</span>
      <Input inputMode="decimal" value={v} onChange={(e) => set(e.target.value)} className="py-1.5" />
    </label>
  );
}

export function Calculadoras() {
  const [t, setT] = useState("25");
  const [u, setU] = useState("60");
  const [p, setP] = useState("600");
  const [h, setH] = useState("18");
  const [ec, setEc] = useState("1,6");
  const [ppm, setPpm] = useState("");
  const [esc, setEsc] = useState<500 | 700>(500);
  const [ml, setMl] = useState("2");
  const [l, setL] = useState("10");
  const v = ok(t) && ok(u) ? vpd(n(t), n(u)) : null;

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Caixa titulo="🌡️ VPD">
        <div className="grid grid-cols-2 gap-2">
          <Num rotulo="Temperatura (°C)" v={t} set={setT} />
          <Num rotulo="Umidade (%)" v={u} set={setU} />
        </div>
        {v !== null && (
          <div>
            <div className="text-xl font-bold tabular-nums">{v.toLocaleString("pt-BR")} kPa</div>
            <ul className="text-[11px]">
              {(["muda", "vegetativo", "floracao"] as const).map((f) => (
                <li key={f} className={cn(avaliarVpd(v, f) === "ideal" ? "text-emerald-300" : "text-faint")}>
                  {avaliarVpd(v, f) === "ideal" ? "✔" : "·"} {f === "muda" ? "Muda" : f === "vegetativo" ? "Vegetativo" : "Floração"}: {VPD_IDEAL[f].join("–").replace(/\./g, ",")} kPa
                </li>
              ))}
            </ul>
          </div>
        )}
      </Caixa>
      <Caixa titulo="☀️ DLI (luz no dia)">
        <div className="grid grid-cols-2 gap-2">
          <Num rotulo="PPFD (µmol/m²/s)" v={p} set={setP} />
          <Num rotulo="Horas de luz" v={h} set={setH} />
        </div>
        {ok(p) && ok(h) && <div className="text-xl font-bold tabular-nums">{dli(n(p), n(h)).toLocaleString("pt-BR")} mol/m²/dia</div>}
        <p className="text-[11px] text-faint">Veg ~20–40 · Flora ~35–55</p>
      </Caixa>
      <Caixa titulo="⚡ EC ↔ PPM">
        <div className="flex gap-1 text-xs">
          {([500, 700] as const).map((e) => (
            <button key={e} type="button" onClick={() => setEsc(e)} className={cn("rounded-md px-2 py-0.5", esc === e ? "bg-hover font-medium" : "text-muted")}>
              escala {e}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Num
            rotulo="EC (mS/cm)"
            v={ec}
            set={(s) => {
              setEc(s);
              setPpm(ok(s) ? String(ecParaPpm(n(s), esc)) : "");
            }}
          />
          <Num
            rotulo="PPM"
            v={ppm || (ok(ec) ? String(ecParaPpm(n(ec), esc)) : "")}
            set={(s) => {
              setPpm(s);
              setEc(ok(s) ? String(ppmParaEc(n(s), esc)).replace(".", ",") : "");
            }}
          />
        </div>
      </Caixa>
      <Caixa titulo="🧪 Diluição">
        <div className="grid grid-cols-2 gap-2">
          <Num rotulo="Dose (ml por litro)" v={ml} set={setMl} />
          <Num rotulo="Litros de água" v={l} set={setL} />
        </div>
        {ok(ml) && ok(l) && <div className="text-xl font-bold tabular-nums">{diluicao(n(ml), n(l)).toLocaleString("pt-BR")} ml</div>}
      </Caixa>
    </div>
  );
}
