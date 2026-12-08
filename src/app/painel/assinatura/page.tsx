"use client";
import Link from "next/link";
import { useState } from "react";
import { useMsg } from "../Aviso";
import { useLoja } from "../LojaContext";
import { btn, card, Selo, Titulo } from "../ui";
import { PIX_CHAVE, PIX_CHAVE_FORMATADA, PIX_FAVORECIDO, PRECO_ANUAL, PRECO_MENSAL } from "../../_landing/config";
import { brl } from "@/lib/format";

const hoje = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());
const fmt = (d: string) => d.split("-").reverse().join("/");

export default function Assinatura() {
  const { loja } = useLoja();
  const [, setMsg] = useMsg();
  const [plano, setPlano] = useState<"mensal" | "anual">(loja.plano === "anual" ? "anual" : "mensal");
  const h = hoje();
  const pendente = !loja.ativa;
  const novo = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("novo") === "1";
  const venc = loja.pago_ate;
  const emDia = !!venc && venc >= h;
  const dias = venc ? Math.round((new Date(`${venc}T12:00:00Z`).getTime() - new Date(`${h}T12:00:00Z`).getTime()) / 86400000) : null;
  const valor = plano === "anual" ? PRECO_ANUAL : PRECO_MENSAL;
  const copia = (t: string, m: string) => navigator.clipboard?.writeText(t).then(() => setMsg(m));

  return (
    <div className="max-w-3xl space-y-5">
      <Titulo sub={pendente ? "Falta só o pagamento para liberar a sua loja." : "Pague por Pix e a gente renova o seu plano. Simples assim."}>{pendente ? "Pagamento pendente" : "Minha assinatura"}</Titulo>

      {pendente && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-bold">{novo ? "Conta criada! Agora é só pagar para liberar o acesso." : loja.pago_ate ? "Sua loja está desativada. Pague para reativar." : "Sua loja ainda não foi liberada."}</p>
          <p className="mt-1">Faça o Pix abaixo e envie o comprovante pelo Suporte. Assim que confirmarmos, o painel e a sua loja são liberados.</p>
        </div>
      )}

      <div className={`${card} space-y-2`}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold text-zinc-800">Situação:</span>
          {!venc ? <Selo cor="cinza">Sem pagamento registrado</Selo> : emDia ? <Selo cor={dias! <= 5 ? "amarelo" : "verde"}>{dias === 0 ? "Vence hoje" : dias! <= 5 ? `Vence em ${dias} dia(s)` : "Em dia"}</Selo> : <Selo cor="vermelho">Vencida</Selo>}
        </div>
        {venc && <p className="text-sm text-zinc-600">{emDia ? "Seu plano vale até" : "Seu plano venceu em"} <b>{fmt(venc)}</b> (plano {loja.plano}).</p>}
      </div>

      <div className={`${card} space-y-4`}>
        <div className="flex gap-2">
          {(["mensal", "anual"] as const).map((p) => (
            <button key={p} onClick={() => setPlano(p)} className={`flex-1 rounded-xl border-2 px-4 py-3 text-left transition ${plano === p ? "border-zinc-900 bg-zinc-50" : "border-zinc-200"}`}>
              <span className="block text-sm font-extrabold capitalize text-zinc-900">Plano {p}</span>
              <span className="block text-lg font-extrabold text-zinc-900">{brl(p === "anual" ? PRECO_ANUAL : PRECO_MENSAL)}<span className="text-xs font-semibold text-zinc-500"> / {p === "anual" ? "ano" : "mês"}</span></span>
              {p === "anual" && <span className="block text-xs font-semibold text-emerald-700">Equivale a {brl(PRECO_ANUAL / 12)} por mês</span>}
            </button>
          ))}
        </div>

        <div className="rounded-xl bg-zinc-50 p-4 text-sm">
          <p className="font-bold text-zinc-900">Pague {brl(valor)} por Pix</p>
          <p className="mt-2 text-zinc-600">Chave Pix (CNPJ): <b className="font-mono text-zinc-900">{PIX_CHAVE_FORMATADA}</b></p>
          <p className="text-zinc-600">Favorecido: <b className="text-zinc-900">{PIX_FAVORECIDO}</b></p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => copia(PIX_CHAVE, "Chave Pix copiada!")} className={btn}>Copiar chave Pix</button>
            <button onClick={() => copia(String(valor.toFixed(2)), "Valor copiado!")} className={btn}>Copiar valor</button>
          </div>
        </div>

        <ol className="list-decimal space-y-1.5 pl-5 text-sm text-zinc-700">
          <li>Faça o Pix com a chave acima, no valor do plano escolhido.</li>
          <li>Abra um chamado em <Link href="/painel/suporte" className="font-bold underline">Suporte</Link> com o motivo “Pagamento e plano” e anexe o comprovante. Informe o nome da sua loja (<b>{loja.nome}</b>).</li>
          <li>Assim que o pagamento for conferido, o seu vencimento é atualizado aqui no painel.</li>
        </ol>
        <Link href="/painel/suporte" className="p-btn-primario inline-block rounded-xl px-4 py-2.5 text-sm font-semibold">Enviar comprovante</Link>
      </div>
    </div>
  );
}
