/** Pix "copia e cola" estático (BR Code do Banco Central) com valor fixo. Não precisa de banco nem de API: é só um texto com a chave, o valor e o recebedor. */
const campo = (id: string, v: string) => id + String(v.length).padStart(2, "0") + v;

const semAcento = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "");

function crc16(texto: string) {
  let crc = 0xffff;
  for (let i = 0; i < texto.length; i++) {
    crc ^= texto.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function pixCopiaECola(a: { chave: string; valor: number; nome: string; cidade: string; txid?: string }) {
  const nome = semAcento(a.nome).slice(0, 25);
  const cidade = semAcento(a.cidade).slice(0, 15);
  const txid = (a.txid ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***";
  const corpo =
    campo("00", "01") +
    campo("01", "11") +
    campo("26", campo("00", "br.gov.bcb.pix") + campo("01", a.chave)) +
    campo("52", "0000") +
    campo("53", "986") +
    campo("54", a.valor.toFixed(2)) +
    campo("58", "BR") +
    campo("59", nome) +
    campo("60", cidade) +
    campo("62", campo("05", txid)) +
    "6304";
  return corpo + crc16(corpo);
}
