"use client";
import { useCallback, useEffect, useState } from "react";
import { useMsg } from "../Aviso";
import { useLoja } from "../LojaContext";
import { btnPreto, campo, card, Selo, Titulo } from "../ui";

type Dns = { tipo: string; nome: string; valor: string };
type Estado = { dominio: string | null; ok?: boolean; verificado?: boolean; configurado?: boolean; verificacao?: { type: string; domain: string; value: string }[]; dns?: Dns[]; erro?: string };

export default function Dominio() {
  const { db } = useLoja();
  const [, setMsg] = useMsg();
  const [e, setE] = useState<Estado | null>(null);
  const [entrada, setEntrada] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const bearer = useCallback(async () => `Bearer ${(await db.auth.getSession()).data.session!.access_token}`, [db]);

  const carrega = useCallback(async () => {
    const r = await fetch("/api/dominio", { headers: { Authorization: await bearer() } });
    setE(await r.json().catch(() => ({ dominio: null })));
  }, [bearer]);

  useEffect(() => {
    const t = setTimeout(carrega, 0);
    return () => clearTimeout(t);
  }, [carrega]);
  // Enquanto o DNS propaga, confere sozinho a cada 20 segundos.
  useEffect(() => {
    if (!e?.dominio || e.ok) return;
    const t = setInterval(carrega, 20000);
    return () => clearInterval(t);
  }, [e?.dominio, e?.ok, carrega]);

  async function liga(ev: React.FormEvent) {
    ev.preventDefault();
    setOcupado(true);
    const r = await fetch("/api/dominio", { method: "POST", headers: { "Content-Type": "application/json", Authorization: await bearer() }, body: JSON.stringify({ dominio: entrada }) });
    const d = await r.json().catch(() => ({}));
    setOcupado(false);
    if (!r.ok) return setMsg(d.erro ?? "Não consegui ligar o domínio.");
    setE(d);
    setEntrada("");
    setMsg(d.ok ? "Domínio ligado! Sua loja já abre nele." : "Domínio adicionado. Agora falta só apontar o DNS, veja as instruções abaixo.");
  }
  async function remove() {
    if (!confirm("Desligar o domínio próprio? A loja continua abrindo no endereço da Catalogol.")) return;
    setOcupado(true);
    await fetch("/api/dominio", { method: "DELETE", headers: { Authorization: await bearer() } });
    setOcupado(false);
    setE({ dominio: null });
    setMsg("Domínio desligado.");
  }

  if (!e) return null;
  const copia = (t: string) => navigator.clipboard?.writeText(t).then(() => setMsg("Copiado!"));
  const cel = "px-3 py-2 font-mono text-xs";

  return (
    <div className="max-w-3xl space-y-5">
      <Titulo sub="Use o endereço da sua marca (ex.: www.minhaloja.com.br) no lugar de nomedaloja.catalogol.com.">Domínio próprio</Titulo>

      {!e.dominio ? (
        <form onSubmit={liga} className={`${card} space-y-4 text-sm`}>
          <div>
            <h2 className="font-semibold">Conectar seu domínio</h2>
            <p className="mt-1 text-zinc-500">Você precisa já ter o domínio registrado (Registro.br, GoDaddy, Hostinger, Cloudflare...). Digite abaixo como quer que a loja abra.</p>
          </div>
          <label className="block">Seu domínio
            <input className={`${campo} mt-1`} value={entrada} onChange={(x) => setEntrada(x.target.value)} placeholder="www.minhaloja.com.br" autoCapitalize="none" autoCorrect="off" />
          </label>
          <button disabled={ocupado || !entrada.trim()} className={btnPreto}>{ocupado ? "Conectando..." : "Conectar domínio"}</button>
        </form>
      ) : (
        <section className={`${card} space-y-4 text-sm`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-zinc-500">Seu domínio</p>
              <p className="text-lg font-extrabold">{e.dominio}</p>
            </div>
            <Selo cor={e.ok ? "verde" : "amarelo"}>{e.ok ? "Funcionando" : "Aguardando DNS"}</Selo>
          </div>

          {e.ok ? (
            <p className="text-emerald-700">Tudo certo! Sua loja abre em <a className="font-semibold underline" href={`https://${e.dominio}`} target="_blank" rel="noopener noreferrer">https://{e.dominio}</a> com certificado de segurança (cadeado) automático.</p>
          ) : (
            <>
              <p className="text-zinc-600">No site onde você registrou o domínio, abra a área de <b>DNS</b> e crie {e.dns && e.dns.length > 1 ? "estes registros" : "este registro"}. Se já existir um registro com o mesmo nome, troque o valor.</p>
              <div className="overflow-x-auto rounded-xl border border-zinc-200">
                <table className="w-full text-left">
                  <thead className="bg-zinc-50 text-xs text-zinc-500"><tr><th className="px-3 py-2">Tipo</th><th className="px-3 py-2">Nome / Host</th><th className="px-3 py-2">Valor / Aponta para</th><th /></tr></thead>
                  <tbody>
                    {e.dns?.map((d) => (
                      <tr key={d.tipo + d.nome} className="border-t border-zinc-100">
                        <td className={cel}>{d.tipo}</td><td className={cel}>{d.nome}</td><td className={cel}>{d.valor}</td>
                        <td className="px-3 py-2 text-right"><button type="button" onClick={() => copia(d.valor)} className="text-xs font-semibold text-[#0a5cff] hover:underline">Copiar</button></td>
                      </tr>
                    ))}
                    {e.verificacao?.map((v) => (
                      <tr key={v.value} className="border-t border-zinc-100 bg-amber-50/50">
                        <td className={cel}>{v.type}</td><td className={cel}>{v.domain}</td><td className={`${cel} break-all`}>{v.value}</td>
                        <td className="px-3 py-2 text-right"><button type="button" onClick={() => copia(v.value)} className="text-xs font-semibold text-[#0a5cff] hover:underline">Copiar</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {e.verificacao && e.verificacao.length > 0 && <p className="text-xs text-zinc-500">A linha em amarelo é a confirmação de que o domínio é seu (só aparece quando ele já estava em outro serviço).</p>}
              <p className="text-xs text-zinc-500">Depois de salvar no DNS, pode levar de alguns minutos até algumas horas. Esta tela confere sozinha a cada 20 segundos.</p>
              {e.erro && <p className="text-xs text-red-600">{e.erro}</p>}
              <button type="button" onClick={() => { setMsg("Conferindo o DNS..."); carrega().then(() => setMsg("")); }} className="rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold shadow-sm hover:bg-zinc-50">Conferir agora</button>
            </>
          )}
          <div className="border-t border-zinc-100 pt-3">
            <button type="button" disabled={ocupado} onClick={remove} className="text-xs font-semibold text-red-600 hover:underline disabled:opacity-50">Desligar domínio próprio</button>
          </div>
        </section>
      )}
    </div>
  );
}
