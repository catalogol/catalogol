/** Selo redondo padronizado para escudos de clubes e bandeiras de seleções (mesmo tamanho e enquadramento sempre). */
export default function Selo({ nome, img, cor, tamanho = 76 }: { nome: string; img: string | null; cor: string; tamanho?: number }) {
  const iniciais = nome.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9 ]/g, " ").split(/\s+/).filter((p) => p.length > 0 && !/^(de|da|do|fc|ac|cf|sc)$/i.test(p)).slice(0, 3).map((p, _, a) => (a.length === 1 ? p.slice(0, 3) : p[0])).join("").toUpperCase();
  return (
    <span
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-white shadow-[0_2px_10px_rgba(0,0,0,0.12)] ring-1 ring-black/5"
      style={{ width: tamanho, height: tamanho }}
    >
      {img ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={img} alt={nome} loading="lazy" className="h-full w-full object-contain p-[18%]" />
      ) : (
        <span className="text-sm font-extrabold tracking-tight" style={{ color: cor }}>{iniciais || "?"}</span>
      )}
    </span>
  );
}
