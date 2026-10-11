/** What the app keeps about a project on the device (saved, recently viewed) to list it offline. */
export interface ProjectSnapshot {
  slug: string;
  name: string;
  /** Full image URL */
  image: string | null;
  locality: string | null;
  price: string | null;
}
