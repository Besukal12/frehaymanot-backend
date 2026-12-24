import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";
import { ServiceUnavailableError } from "../core/CustomError.js";

const LIBRARY_OBJECT_PREFIX = "digital-library/";
export const LIBRARY_DOWNLOAD_URL_TTL_SECONDS = 300;

let client: S3Client | undefined;
let configuredAccountId: string | undefined;
let configuredAccessKeyId: string | undefined;
let configuredSecretAccessKey: string | undefined;

function getR2() {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET_NAME;

  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    throw new ServiceUnavailableError("R2 file storage is not configured.");
  }

  if (
    !client ||
    configuredAccountId !== accountId ||
    configuredAccessKeyId !== accessKeyId ||
    configuredSecretAccessKey !== secretAccessKey
  ) {
    client = new S3Client({
      region: "auto",
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      forcePathStyle: true,
      credentials: { accessKeyId, secretAccessKey },
    });
    configuredAccountId = accountId;
    configuredAccessKeyId = accessKeyId;
    configuredSecretAccessKey = secretAccessKey;
  }

  return { client, bucket };
}

export async function uploadLibraryPdf(buffer: Buffer): Promise<string> {
  const { client: r2Client, bucket } = getR2();
  const key = `${LIBRARY_OBJECT_PREFIX}${randomUUID()}.pdf`;

  await r2Client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: buffer,
      ContentType: "application/pdf",
      CacheControl: "private, no-store",
    }),
  );

  return key;
}

export async function createLibraryPdfDownloadUrl(
  key: string,
): Promise<string> {
  const { client: r2Client, bucket } = getR2();

  return getSignedUrl(
    r2Client,
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      ResponseContentType: "application/pdf",
      ResponseContentDisposition: 'inline; filename="book.pdf"',
      ResponseCacheControl: "private, no-store",
    }),
    { expiresIn: LIBRARY_DOWNLOAD_URL_TTL_SECONDS },
  );
}

export async function deleteLibraryPdf(key: string): Promise<void> {
  const { client: r2Client, bucket } = getR2();
  await r2Client.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: key,
    }),
  );
}

export function isR2LibraryPdfKey(key: string): boolean {
  return key.startsWith(LIBRARY_OBJECT_PREFIX);
}
