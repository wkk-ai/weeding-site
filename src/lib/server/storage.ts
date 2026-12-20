import "server-only";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const BUCKET = process.env.STORAGE_BUCKET ?? "wedding-photos";
const MAX_BYTES = 8 * 1024 * 1024;
const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

let s3: S3Client | null = null;

function client() {
  if (!s3) {
    s3 = new S3Client({
      region: process.env.AWS_REGION,
      endpoint: process.env.AWS_ENDPOINT_URL_S3,
      forcePathStyle: true,
      requestChecksumCalculation: "WHEN_REQUIRED",
    });
  }
  return s3;
}

/**
 * Guarda uma foto no bucket público e devolve o endereço dela.
 * O nome do arquivo vem do servidor (pasta do usuário + id aleatório), nunca do nome enviado.
 */
export async function savePhoto(userId: string, file: File) {
  const ext = TYPES[file.type];
  if (!ext) throw new Error("Use uma foto JPG, PNG, WEBP ou GIF.");
  if (file.size > MAX_BYTES) throw new Error("A foto passa de 8 MB. Escolham uma menor.");
  const key = `${userId}/${crypto.randomUUID()}.${ext}`;
  await client().send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: new Uint8Array(await file.arrayBuffer()),
      ContentType: file.type,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );
  return `${process.env.AWS_ENDPOINT_URL_S3}/${BUCKET}/${key}`;
}
