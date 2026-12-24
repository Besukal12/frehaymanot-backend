import type { Express } from "express";
import cloudinary from "../../config/cloudinary.js";
import { uploadToCloudinary } from "../../middleware/uploadToCloudinary.js";

export type AnnouncementImageData = {
  imageUrl: string;
  imageStorageKey: string;
};

export async function uploadAnnouncementImages(
  files: Express.Multer.File[],
): Promise<AnnouncementImageData[]> {
  const uploaded: AnnouncementImageData[] = [];

  try {
    for (const file of files) {
      const result = await uploadToCloudinary(file.buffer, file.mimetype, {
        filename: file.originalname,
      });
      uploaded.push({
        imageUrl: result.secure_url,
        imageStorageKey: result.public_id,
      });
    }
  } catch (error) {
    await deleteAnnouncementImages(
      uploaded.map((image) => image.imageStorageKey),
    );
    throw error;
  }

  return uploaded;
}

export async function deleteAnnouncementImages(
  storageKeys: string[],
): Promise<void> {
  for (const storageKey of storageKeys) {
    const result = await cloudinary.uploader.destroy(storageKey, {
      resource_type: "image",
    });
    if (result.result !== "ok" && result.result !== "not found") {
      throw new Error(`Cloudinary did not delete image ${storageKey}.`);
    }
  }
}
