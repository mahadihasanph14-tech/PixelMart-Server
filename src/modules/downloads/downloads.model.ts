import { ObjectId } from "mongodb";

export interface DownloadHistory {
  _id?: ObjectId;
  buyerId: string;
  productId: string;
  productName: string;
  fileName: string;
  downloadedAt: Date;
}

export const DOWNLOAD_HISTORY_COLLECTION = "downloadHistory";