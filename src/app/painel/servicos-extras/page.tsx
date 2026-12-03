"use client";
import { useCallback, useEffect, useState } from "react";
import { useLoja } from "../LojaContext";
import { useMsg } from "../Aviso";
import { btnPreto, campo, card, Selo, Titulo } from "../ui";

const SERVICOS = [
  { id: "Banner principal da loja", desc: "Banner do topo do catálogo, nas versões computador e celular, com as suas camisas e a identidade da sua loja." },
  { id: "Pacote de banners (3 artes)", desc: "Três banners para rodar no catálogo: lançamentos, promoção e frete grátis." },
  { id: "Banner de promoção", desc: "Arte sob medida para uma campanha específica (Black Friday, Dia dos Pais, Copa...)." },
  { id: "Artes para Instagram", desc: "Posts e stories na identidade da sua loja para divulgar o catálogo." },
] as const;
type Pedido = { id: string; servico: string; briefing: string | null; status: string; criado_em: string };
const ROT: Record<string, [string, "azul" | "amarelo" | "verde" | "cinza"]> = {
  solicitado: ["Solicitado", "azul"], em_andamento: ["Em produção", "amarelo"], entregue: ["Entregue", "verde"], cancelado: ["Cancelado", "cinza"],
};

export default function ServicosExtras() {
  const { loja, db } = useLoja();
  const [msg, setMsg] = useMsg();
  const [lista, setLista] = useState<Pedido[]>([]);
  const [servico, setServico] = useState<string | null>(null);
  const [briefing, setBriefing] = useState("");
  const [contato, setContato] = useState(loja.whatsapp ?? "");
  const [enviando, setEnviando] = useState(false);

  const carrega = useCallback(async () => {
    const { data } = await db.from("servicos_extras").select("id,servico,briefing,status,criado_em").eq("loja_id", loja.id).order("criado_em", { ascending: false });
    setLista((data as Pedido[]) ?? []);
  }, [db, loja.id]);
  useEffect(() => { carrega(); }, [carrega]);

  async function pede(e: React.FormEvent) {
    e.preventDefault();
    if (!servico) return;
    setEnviando(true);
    const { error } = await db.from("servicos_extras").insert({ loja_id: loja.id, servico, briefing: briefing.trim() || null, contato: contato.trim() || null });
    setEnviando(false);
    if (error) return setMsg("Não consegui enviar o pedido. Tente de novo.");
    setMsg("Pedido enviado! Nossa equipe vai falar com você no WhatsApp para alinhar valor e prazo.");
    setServico(null); setBriefing("");
    carrega();
  }

  return (
    <div className="max-w-3xl space-y-5">
      <Titulo sub="Banners e artes personalizados, feitos pela nossa equipe de design.">Serviços Extras</Titulo>
      <div className="grid gap-3 sm:grid-cols-2">
        {SERVICOS.map((s) => (
          <button key={s.id} onClick={() => setServico(s.id)} className={`${card} text-left transition hover:border-zinc-300 ${servico === s.id ? "!border-[#0a5cff] shadow-md" : ""}`}>
            <p className="font-bold">{s.id}</p>
            <p className="mt-1 text-sm text-zinc-500">{s.desc}</p>
            <p className="mt-3 text-xs font-semibold text-[#0a5cff]">Valor e prazo combinados no pedido →</p>
          </button>
        ))}
      </div>

      {servico && (
        <form onSubmit={pede} className={`${card} space-y-3 text-sm`}>
          <h2 className="font-semibold">Pedir: {servico}</h2>
          <label className="block font-semibold">Conte o que você quer (cores, estilo, times, frase, referências)
            <textarea className={`${campo} mt-1 font-normal`} rows={4} maxLength={1500} value={briefing} onChange={(e) => setBriefing(e.target.value)} />
          </label>
          <label className="block font-semibold">WhatsApp para falarmos com você
            <input className={`${campo} mt-1 font-normal`} value={contato} onChange={(e) => setContato(e.target.value)} />
          </label>
          <div className="flex gap-2"><button disabled={enviando} className={btnPreto}>{enviando ? "Enviando..." : "Enviar pedido"}</button><button type="button" onClick={() => setServico(null)} className="px-3 text-zinc-500">Cancelar</button></div>
        </form>
      )}

      {lista.length > 0 && (
        <section className={`${card} text-sm`}>
          <h2 className="mb-2 font-semibold">Seus pedidos</h2>
          <ul className="divide-y divide-zinc-100">
            {lista.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                <span><b>{p.servico}</b><span className="block text-xs text-zinc-400">{new Date(p.criado_em).toLocaleDateString("pt-BR")}</span></span>
                <Selo cor={ROT[p.status]?.[1] ?? "cinza"}>{ROT[p.status]?.[0] ?? p.status}</Selo>
              </li>
            ))}
          </ul>
        </section>
      )}
      {msg && <span className="sr-only">{msg}</span>}
    </div>
  );
}
