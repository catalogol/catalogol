import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

function cliente(): S3Client {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) {
    throw new Error("Faltam as variáveis do R2 (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY).");
  }
  return new S3Client({
    region: "auto",
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
  });
}

const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };

/** Sobe uma foto pro R2 e devolve o endereço público. */
export async function sobeFoto(chave: string, dados: Buffer, tipo: string): Promise<string> {
  const bucket = process.env.R2_BUCKET;
  const publico = process.env.R2_PUBLIC_URL;
  if (!bucket || !publico) throw new Error("Faltam R2_BUCKET e R2_PUBLIC_URL.");
  const ext = EXT[tipo.split(";")[0]] ?? "jpg";
  const key = `${chave}.${ext}`;
  await cliente().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: dados,
      ContentType: tipo,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );
  return `${publico.replace(/\/$/, "")}/${key}`;
}
