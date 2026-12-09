import { BlobServiceClient } from "@azure/storage-blob";
import fs from "node:fs/promises";
import path from "node:path";

const DEFAULT_CONTAINER = process.env.AZURE_STORAGE_CONTAINER || "nirmaan-artifacts";
const LOCAL_FALLBACK_DIR = path.join(process.cwd(), ".local-blobs");

export interface StoredBlobResult {
  blobKey: string;
  blobUrl: string;
  provider: "azure-blob" | "local-fallback";
}

function getBlobServiceClient(): BlobServiceClient | null {
  const conn = process.env.AZURE_STORAGE_CONNECTION_STRING;
  if (!conn) return null;
  try {
    return BlobServiceClient.fromConnectionString(conn);
  } catch {
    return null;
  }
}

export async function uploadArtifactBlob(
  blobKey: string,
  buffer: Buffer,
  contentType: string
): Promise<StoredBlobResult> {
  const client = getBlobServiceClient();
  if (client) {
    try {
      const container = client.getContainerClient(DEFAULT_CONTAINER);
      await container.createIfNotExists();
      const blockBlob = container.getBlockBlobClient(blobKey);
      await blockBlob.uploadData(buffer, {
        blobHTTPHeaders: { blobContentType: contentType },
      });
      return {
        blobKey,
        blobUrl: blockBlob.url,
        provider: "azure-blob",
      };
    } catch (err) {
      console.warn("Azure Blob/Azurite unavailable, falling back to local blob store:", err);
    }
  }

  // Fallback local blob directory (preserves zero-cost local run if Azurite isn't up)
  const fullPath = path.join(LOCAL_FALLBACK_DIR, blobKey);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, buffer);
  return {
    blobKey,
    blobUrl: `/api/blobs/${encodeURIComponent(blobKey)}`,
    provider: "local-fallback",
  };
}

export async function downloadArtifactBlob(blobKey: string): Promise<Buffer | null> {
  const client = getBlobServiceClient();
  if (client) {
    try {
      const container = client.getContainerClient(DEFAULT_CONTAINER);
      const blockBlob = container.getBlockBlobClient(blobKey);
      if (await blockBlob.exists()) {
        return await blockBlob.downloadToBuffer();
      }
    } catch {
      // fall through to local store
    }
  }

  try {
    const fullPath = path.join(LOCAL_FALLBACK_DIR, blobKey);
    return await fs.readFile(fullPath);
  } catch {
    return null;
  }
}

export async function checkBlobStorageHealth(): Promise<"azure-blob" | "local-fallback"> {
  const client = getBlobServiceClient();
  if (!client) return "local-fallback";
  try {
    const container = client.getContainerClient(DEFAULT_CONTAINER);
    await container.createIfNotExists();
    return "azure-blob";
  } catch {
    return "local-fallback";
  }
}
